'use strict';
const form=document.querySelector('#receipt');
const euro=new Intl.NumberFormat('pt-PT',{style:'currency',currency:'EUR'});
const ids=['net','gross','deduct','paid','diff'];
function calculate(v){
 const gross=v.base+v.meal+v.extra+v.other;
 const deduct=v.ss+v.irs+v.deductions;
 const net=gross-deduct;
 return {gross,deduct,net,paid:v.paid,diff:net-v.paid};
}
form.addEventListener('submit',e=>{
 e.preventDefault();
 if(!form.reportValidity())return;
 const values=Object.fromEntries([...new FormData(form)].map(([key,value])=>[key,Math.round(Number(value)*100)]));
 if(Object.values(values).some(v=>!Number.isSafeInteger(v)||v<0))return;
 const result=calculate(values);
 for(const id of ids)document.getElementById(id).textContent=euro.format(result[id]/100);
 const status=document.getElementById('status');
 status.className='notice '+(result.diff===0?'ok':'warn');
 status.textContent=result.diff===0?'Os totais coincidem.':'Foi encontrada uma diferença de '+euro.format(Math.abs(result.diff)/100)+'. Confirma os valores introduzidos e esclarece a diferença com o responsável pelo processamento salarial.';
});
form.addEventListener('reset',()=>{
 for(const id of ids)document.getElementById(id).textContent='—';
 const status=document.getElementById('status');
 status.className='notice';
 status.textContent='Preenche os valores para obteres o resultado.';
});
