import {parseReceipt,calculateRows,categories} from './rubrics.mjs';
import {audit} from './fiscal.mjs';
import {laborAudit} from './labor.mjs';
const form=document.querySelector('#receipt'),fileInput=document.querySelector('#document'),drop=document.querySelector('#drop'),statusImport=document.querySelector('#import-status'),list=document.querySelector('#rubrics');
const euro=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}),ids=['net','gross','deduct','paid','diff','cardAmount','totalNet','comparable'];
const field=k=>form.elements.namedItem(k), cents=v=>Math.round(Number(v)*100);
let busy=false, importedTotals={};
function element(tag,props={}){return Object.assign(document.createElement(tag),props);}
function select(options,value){const s=element('select');for(const [v,t] of options)s.append(element('option',{value:v,textContent:t}));s.value=value;return s;}
function label(t,input){const l=element('label',{textContent:t});l.append(input);return l;}
function number(value,step='.01'){return element('input',{type:'number',min:'0',max:'10000000',step,value:value??''});}
function addRow(data={}){
 const row=element('details',{className:'rubric'});const summary=element('summary',{className:'rubric-summary'});const body=element('div',{className:'rubric-body'});
 const cat=select(categories.map(c=>[c[0],c[1]]),data.category??'unknown');
 const desc=element('input',{type:'text',value:data.label??'',placeholder:'Descrição',maxLength:200});
 const kind=select([['abono','Abono'],['desconto','Desconto'],['unknown','Por classificar']],data.kind??'unknown');
 const amount=number(data.amount),qty=number(data.qty,'any'),unit=number(data.unit,'any');
 const tax=select([['unknown','Por confirmar'],['taxable','Sujeita'],['exempt','Isenta'],['partial','Parcial']],data.tax??'unknown');
 for(const [el,cls] of [[cat,'category'],[desc,'description'],[kind,'kind'],[amount,'amount'],[qty,'qty'],[unit,'unit'],[tax,'tax']])el.className=cls;
 amount.required=true;
 const remove=element('button',{type:'button',className:'secondary remove-row',textContent:'Remover'});
 remove.addEventListener('click',()=>{row.remove();syncCard();clearResult();});
 cat.addEventListener('change',()=>{const info=categories.find(c=>c[0]===cat.value);kind.value=info[2];desc.value=info[1];syncCard();});
 for(const el of [qty,unit])el.addEventListener('input',()=>{if(qty.value!==''&&unit.value!==''&&qty.validity.valid&&unit.validity.valid)amount.value=(Math.round(Number(qty.value)*Number(unit.value)*100)/100).toFixed(2);syncCard();});
 body.append(label('Rubrica',cat),label('Descrição',desc),label('Tipo',kind),label('Total (€)',amount),label('Quantidade',qty),label('Valor unitário (€)',unit),label('Incidência fiscal (manual)',tax),remove);
 if(data.source)body.append(element('small',{className:'source-line',textContent:'Original: '+data.source}));
 const refresh=()=>{summary.replaceChildren(element('span',{className:'rubric-name',textContent:desc.value||'Nova rubrica'}),element('span',{className:'rubric-value',textContent:amount.value===''?'Por preencher':euro.format(Number(amount.value))}),element('span',{className:'rubric-tag '+kind.value,textContent:kind.options[kind.selectedIndex].textContent}));};row.addEventListener('input',refresh);row.addEventListener('change',refresh);refresh();row.append(summary,body);row.open=data.amount===undefined;list.append(row);
}
function getRows(){return [...list.children].map(r=>({category:r.querySelector('.category').value,kind:r.querySelector('.kind').value,cents:cents(r.querySelector('.amount').value),tax:r.querySelector('.tax').value}));}
function syncCard(){const mode=field('mealMode').value,card=field('card'),meal=getRows().filter(r=>r.category==='meal'&&r.kind==='abono').reduce((s,r)=>s+r.cents,0)/100;card.readOnly=mode!=='split';card.max=String(meal);if(mode==='cash')card.value='0';if(mode==='card')card.value=String(meal);}
function clearResult(){for(const id of ids)document.getElementById(id).textContent='—';const s=document.getElementById('status');s.className='notice';s.textContent='Confirma as rubricas e verifica as contas.';document.querySelector('#report').replaceChildren();}
function syncMode(){const advanced=field('analysisMode').value==='advanced',panel=document.querySelector('#advanced');panel.hidden=!advanced;for(const input of panel.querySelectorAll('input,select'))input.disabled=!advanced;}
function defaults(){list.replaceChildren();addRow({category:'base',kind:'abono',label:'Salário base'});}
document.querySelector('#add-row').addEventListener('click',()=>{addRow();clearResult();});
form.addEventListener('input',()=>{syncCard();clearResult();});
form.addEventListener('change',()=>{syncMode();syncCard();clearResult();});
form.addEventListener('submit',e=>{
 e.preventDefault();syncCard();if(!form.reportValidity())return;
 const rows=getRows();if(!rows.length){document.querySelector('#status').textContent='Adiciona pelo menos uma rubrica.';return;}
 const options={mealMode:field('mealMode').value,card:cents(field('card').value),basis:field('basis').value,paid:field('paid').value===''?null:cents(field('paid').value)};
 const result=calculateRows(rows,options);
 for(const id of ids)document.getElementById(id).textContent=result[id]===null?'—':euro.format(result[id]/100);
 const s=document.getElementById('status');s.className='notice '+(result.unknown||result.diff!==0&&result.diff!==null?'warn':'ok');
 s.textContent=result.unknown?'Existem rubricas por classificar, excluídas do cálculo.':result.diff===null?'Líquido calculado. Sem valor indicado para comparar.':result.diff===0?'Os totais introduzidos coincidem.':'Diferença de '+euro.format(Math.abs(result.diff)/100)+'. Confirma os dados.';
 const report=document.querySelector('#report');report.replaceChildren(element('h3',{textContent:'Pontos a confirmar'}));
 const notes=[];
 if(result.unknown)notes.push(result.unknown+' rubrica(s) por classificar.');
 if(importedTotals.gross!==undefined&&cents(importedTotals.gross)!==result.gross)notes.push('Total de abonos diferente do total extraído do documento.');
 if(importedTotals.deduct!==undefined&&cents(importedTotals.deduct)!==result.deduct)notes.push('Total de descontos diferente do total extraído; confirma se inclui movimento do cartão.');
 if(field('analysisMode').value==='advanced'){
 if(rows.some(r=>r.tax==='unknown'))notes.push('Incidência fiscal não confirmada em algumas rubricas.');
 const optional=k=>field(k).value===''?null:cents(field(k).value);
 const fiscal=audit({rows,ssBase:optional('ssBase'),ssRate:field('ssRate').value===''?NaN:Number(field('ssRate').value),profile:field('irsProfile').value,dependents:Number(field('dependents').value),paymentMonth:field('paymentMonth').value,regular:optional('irsRegular'),holiday:optional('irsHoliday'),christmas:optional('irsChristmas'),confirmed:field('confirmFiscal').checked&&!rows.some(r=>['holiday12','christmas12','extra'].includes(r.category))&&field('dependents').value!==''});
 for(const [key,title] of [['ss','Segurança Social'],['irs','IRS']]){
  const item=fiscal[key];
  if(item.expected===null){notes.push(title+': não verificado — faltam dados ou o regime não está abrangido.');continue;}
  const tolerance=key==='ss'?Math.max(1,rows.filter(r=>r.category==='ss').length):0;
  notes.push(title+': esperado '+euro.format(item.expected/100)+' · recibo '+euro.format(item.actual/100)+' · '+(Math.abs(item.difference)<=tolerance?'coincide (dentro da tolerância)':'diferença de '+euro.format(item.difference/100)+' a esclarecer')+'.');
 }
 if(fiscal.irs.expected!==null)notes.push('IRS por remuneração — mensal: '+euro.format(fiscal.irs.parts[0]/100)+'; férias: '+euro.format(fiscal.irs.parts[1]/100)+'; Natal: '+euro.format(fiscal.irs.parts[2]/100)+'.');
 notes.push('A verificação fiscal depende das bases e do regime confirmados; não constitui certificação legal.');
 const num=k=>field(k).value===''?NaN:Number(field(k).value);
 const checked=k=>field(k).checked;
 const labor=laborAudit(rows,{checkExtra:checked('checkExtra'),monthly:optional('laborMonthly')??NaN,weekly:num('laborWeekly'),hours:Array.from({length:6},(_,i)=>num('extra'+i)),checkHoliday:checked('checkHoliday'),holidayBase:optional('holidayBase'),holidayFraction:num('holidayPct')/100,checkChristmas:checked('checkChristmas'),christmasBase:optional('christmasBase'),christmasFraction:num('christmasPct')/100});
 for(const [key,title,check] of [['overtime','Horas extraordinárias','checkExtra'],['holiday','Subsídio de férias','checkHoliday'],['christmas','Subsídio de Natal','checkChristmas']]){
  if(!checked(check))continue;
  const item=labor[key];notes.push(title+': '+(item.expected===null?'dados insuficientes.':'estimativa '+euro.format(item.expected/100)+'; recibo '+euro.format(item.actual/100)+'; '+(Math.abs(item.difference)<=1?'coincide.':'diferença de '+euro.format(item.difference/100)+' a esclarecer.')));
 }
 }else notes.push('Análise rápida: apenas coerência aritmética.');
 for(const n of notes)report.append(element('p',{className:'hint',textContent:n}));
});
form.addEventListener('reset',()=>{clearResult();importedTotals={};document.querySelector('#skipped').textContent='';document.querySelector('#skipped-panel').hidden=true;document.querySelector('#raw').textContent='';document.querySelector('#raw-panel').hidden=true;fileInput.value='';statusImport.textContent='Seleciona um recibo para começar.';defaults();setTimeout(()=>{syncMode();syncCard();},0);});
defaults();
async function readFile(file){
 if(busy||!file)return;
 if(file.size>15*1024*1024||!(/\.(pdf|png|jpe?g)$/i.test(file.name))){statusImport.textContent='Seleciona um PDF, JPG ou PNG até 15 MB.';return;}
 busy=true;fileInput.disabled=true;form.reset();fileInput.disabled=true;document.querySelector('#raw-panel').hidden=true;
 statusImport.textContent='A preparar leitura local…';
 let worker,pdf,bitmap;
 try{
  
  const ocr=async canvas=>{
   if(!worker){const {createWorker}=await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js');worker=await createWorker('por',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',langPath:'https://tessdata.projectnaptha.com/4.0.0',cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')statusImport.textContent='A reconhecer texto… '+Math.round(m.progress*100)+'%';}});
   } return (await worker.recognize(canvas)).data.text;
  };
  let text='';
  if(/\.pdf$/i.test(file.name)){
   const lib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs');
   lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
   pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true}).promise;
   if(pdf.numPages>8)throw new Error('O limite é de 8 páginas.');
   for(let i=1;i<=pdf.numPages;i++){
    statusImport.textContent='A ler página '+i+' de '+pdf.numPages+'…';
    const page=await pdf.getPage(i), data=await page.getTextContent();
    const rows=[];
    for(const item of data.items){if(!item.str)continue;const y=item.transform[5];let row=rows.find(r=>Math.abs(r.y-y)<3);if(!row){row={y,items:[]};rows.push(row);}row.items.push(item);}
    let pageText=rows.sort((a,b)=>b.y-a.y).map(r=>r.items.sort((a,b)=>a.transform[4]-b.transform[4]).map(x=>x.str).join(' ')).join('\n');
    if(pageText.trim().length<80){const viewport=page.getViewport({scale:2});const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);if(c.width*c.height>16000000)throw new Error('Página demasiado grande para OCR.');await page.render({canvasContext:c.getContext('2d'),viewport}).promise;pageText=await ocr(c);c.width=c.height=0;}
    text+=pageText+'\n';page.cleanup();
   }
  }else{
   bitmap=await createImageBitmap(file);const ratio=Math.min(1,2500/Math.max(bitmap.width,bitmap.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bitmap.width*ratio));c.height=Math.max(1,Math.round(bitmap.height*ratio));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);text=await ocr(c);c.width=c.height=0;
  }
  const {fields,warnings,rows,totals,skipped}=parseReceipt(text);document.querySelector('#skipped').textContent=skipped.join('\n');document.querySelector('#skipped-panel').hidden=!skipped.length; importedTotals=totals;list.replaceChildren();for(const row of rows)addRow(row);if(!rows.length)defaults();
  for(const [k,v] of Object.entries(fields)){if(field(k))field(k).value=v;}
  syncCard();clearResult();
  document.querySelector('#raw').textContent=text;document.querySelector('#raw-panel').hidden=false;
  const count=rows.length;
  statusImport.textContent=(count?'Foram reconhecidos '+count+' rubricas possíveis. Confirma TODOS os valores antes de verificar.':'Não foram reconhecidos valores com confiança suficiente. Preenche manualmente.')+' '+warnings.join(' ');
 }catch(e){statusImport.textContent='Não foi possível ler o documento. '+(e.message||'')+' Podes preencher os valores manualmente.';}
 finally{try{if(worker)await worker.terminate();}catch{}try{if(pdf)await pdf.destroy();}catch{}if(bitmap)bitmap.close();busy=false;fileInput.disabled=false;}
}
fileInput.addEventListener('change',()=>readFile(fileInput.files[0]));
for(const event of ['dragenter','dragover'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.add('drag');});
for(const event of ['dragleave','drop'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.remove('drag');});
drop.addEventListener('drop',e=>readFile(e.dataTransfer.files[0]));
syncMode();syncCard();
