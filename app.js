import {parseReceipt,calculate} from './receipt.mjs';
const form=document.querySelector('#receipt'), fileInput=document.querySelector('#document'), drop=document.querySelector('#drop'), statusImport=document.querySelector('#import-status');
const euro=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
const ids=['net','gross','deduct','paid','diff','cardAmount','totalNet','comparable'];
const field=k=>form.elements.namedItem(k);
let busy=false;
function syncCard(){
 const mode=field('mealMode').value, card=field('card');
 card.readOnly=mode!=='split';
 if(mode==='cash')card.value='0';
 if(mode==='card')card.value=field('meal').value||'0';
 card.max=field('meal').value||'0';
}
function clearResult(){for(const id of ids)document.getElementById(id).textContent='—';const s=document.getElementById('status');s.className='notice';s.textContent='Confirma os valores e verifica as contas.';}
form.addEventListener('input',()=>{syncCard();clearResult();});
form.addEventListener('submit',e=>{
 e.preventDefault();syncCard();if(!form.reportValidity())return;
 const values=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,['mealMode','basis'].includes(k)?v:Math.round(Number(v)*100)]));
 if(Object.values(values).some(v=>typeof v==='number'&&(!Number.isSafeInteger(v)||v<0)))return;
 if(values.card>values.meal){field('card').reportValidity();return;}
 const result=calculate(values);
 for(const id of ids)document.getElementById(id).textContent=euro.format(result[id]/100);
 const s=document.getElementById('status');s.className='notice '+(result.diff===0?'ok':'warn');
 s.textContent=result.diff===0?'Os totais coincidem.':'Diferença de '+euro.format(Math.abs(result.diff)/100)+'. Confirma os dados e esclarece a diferença com o responsável pelo processamento salarial.';
});
form.addEventListener('reset',()=>{clearResult();document.querySelector('#raw').textContent='';document.querySelector('#raw-panel').hidden=true;fileInput.value='';statusImport.textContent='Seleciona um recibo para começar.';setTimeout(syncCard,0);});
async function readFile(file){
 if(busy||!file)return;
 if(file.size>15*1024*1024||!(/\.(pdf|png|jpe?g)$/i.test(file.name))){statusImport.textContent='Seleciona um PDF, JPG ou PNG até 15 MB.';return;}
 busy=true;fileInput.disabled=true;form.reset();fileInput.disabled=true;document.querySelector('#raw-panel').hidden=true;
 statusImport.textContent='A preparar leitura local…';
 let worker,pdf,bitmap;
 try{
  const {createWorker}=await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js');
  const ocr=async canvas=>{
   if(!worker)worker=await createWorker('por',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',langPath:'https://tessdata.projectnaptha.com/4.0.0',cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')statusImport.textContent='A reconhecer texto… '+Math.round(m.progress*100)+'%';}});
   return (await worker.recognize(canvas)).data.text;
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
  const {fields,warnings}=parseReceipt(text);
  for(const [k,v] of Object.entries(fields)){if(field(k))field(k).value=v;}
  syncCard();clearResult();
  document.querySelector('#raw').textContent=text;document.querySelector('#raw-panel').hidden=false;
  const count=Object.keys(fields).filter(k=>typeof fields[k]==='number').length;
  statusImport.textContent=(count?'Foram reconhecidos '+count+' campos. Confirma TODOS os valores antes de verificar.':'Não foram reconhecidos valores com confiança suficiente. Preenche manualmente.')+' '+warnings.join(' ');
 }catch(e){statusImport.textContent='Não foi possível ler o documento. '+(e.message||'')+' Podes preencher os valores manualmente.';}
 finally{try{if(worker)await worker.terminate();}catch{}try{if(pdf)await pdf.destroy();}catch{}if(bitmap)bitmap.close();busy=false;fileInput.disabled=false;}
}
fileInput.addEventListener('change',()=>readFile(fileInput.files[0]));
for(const event of ['dragenter','dragover'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.add('drag');});
for(const event of ['dragleave','drop'])drop.addEventListener(event,e=>{e.preventDefault();drop.classList.remove('drag');});
drop.addEventListener('drop',e=>readFile(e.dataTransfer.files[0]));
syncCard();
