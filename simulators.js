import {hourly,overtime} from './labor.mjs';
const form=document.querySelector('#sim-form'),output=document.querySelector('#sim-output'),fmt=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'}),money=n=>fmt.format(n/100);
const v=k=>Number(form.elements[k].value),c=k=>Math.round(v(k)*100);
function salary(prefix=''){const gross=c(prefix+'gross'),ss=Math.round(c(prefix+'ssbase')*v(prefix+'ssrate')/100),irs=c(prefix+'irs'),other=c(prefix+'other'),meal=Math.round(v(prefix+'days')*v(prefix+'meal')*100),card=form.elements[prefix+'mode'].value==='card'?meal:0;return {gross,ss,irs,other,meal,card,bank:gross+meal-card-ss-irs-other,total:gross+meal-ss-irs-other};}
function line(label,value){const d=document.createElement('div');d.className='line';const a=document.createElement('span'),b=document.createElement('b');a.textContent=label;b.textContent=money(value);d.append(a,b);output.append(d);}
function title(label,value){const a=document.createElement('small'),b=document.createElement('strong');a.textContent=label;b.textContent=money(value);output.append(a,b);}
function note(t){const p=document.createElement('p');p.className='hint';p.textContent=t;output.append(p);}
form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;output.replaceChildren();switch(form.dataset.tool){
case 'salario-liquido':{const x=salary();title('Transferência estimada',x.bank);line('Cartão de refeição',x.card);line('Segurança Social',x.ss);line('Retenção IRS indicada',x.irs);line('Outros descontos',x.other);line('Líquido total',x.total);note('Estimativa com a base contributiva e retenção IRS fornecidas. Não calcula automaticamente a retenção nem a incidência do subsídio.');break;}
case 'aumento-salarial':{const a=c('old'),b=c('new'),d=b-a;title('Aumento bruto mensal',d);line('Diferença anual bruta',d*v('payments'));note('Variação percentual: '+(a?((b-a)/a*100).toFixed(2)+'%':'não aplicável a base zero')+'. Não estima impostos.');break;}
case 'horas-extra':{const h=hourly(c('monthly'),v('weekly')),x=overtime(c('monthly'),v('weekly'),Array.from({length:6},(_,i)=>v('h'+i)));title('Total bruto estimado',x);line('Valor hora normal (aprox.)',Math.round(h));note('Regime geral; distribui as horas pelos escalões anuais e dias corretos.');break;}
case 'subsidios':{const a=Math.round(c('holiday')*v('hf')/100),b=Math.round(c('christmas')*v('cf')/100);title('Total bruto estimado',a+b);line('Férias',a);line('Natal',b);note('Bases e percentagens devidas fornecidas pelo utilizador.');break;}
case 'duodecimos':{const a=c('holiday'),b=c('christmas'),p=v('pct')/100,dist=Math.round((a+b)*p);title('Duodécimo mensal médio',Math.round(dist/12));line('Total distribuído no ano',dist);line('Restante a pagar separadamente',a+b-dist);note('Valores brutos; podem existir ajustes de cêntimos no último pagamento.');break;}
case 'rescisao':{const a=c('salary'),b=c('vacation'),d=c('holiday'),n=c('christmas'),o=c('other'),k=c('compensation');title('Total bruto estimado',a+b+d+n+o+k);line('Vencimento por pagar',a);line('Férias não gozadas',b);line('Subsídio de férias',d);line('Subsídio de Natal',n);line('Outros créditos',o);line('Compensação confirmada',k);note('Soma de créditos indicados; não determina a existência ou o valor legal da indemnização, aviso prévio, férias ou impostos.');break;}
}});form.addEventListener('reset',()=>{output.textContent='Preenche os dados para obteres a estimativa.';});
if(form.dataset.tool==='salario-liquido'){
 const gross=form.elements.gross,base=form.elements.ssbase,custom=form.elements.customSsBase;
 function syncBase(){base.readOnly=!custom.checked;if(!custom.checked)base.value=gross.value;}
 gross.addEventListener('input',syncBase);custom.addEventListener('change',syncBase);
 form.addEventListener('reset',()=>queueMicrotask(syncBase));
 form.addEventListener('input',()=>{output.textContent='Calcula novamente para atualizar a estimativa.';});
 form.addEventListener('submit',e=>{syncBase();if(!form.reportValidity()){e.preventDefault();e.stopImmediatePropagation();}},true);
 syncBase();
}
