// Conservative, line-based parser: only labelled monetary amounts; never infer taxes.
export function parseReceipt(text){
 const fields={}, warnings=[], totals={}; const seen=new Set();
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const money=/(?:^|[\s€])(-?(?:\d{1,3}(?:[. \u00a0]\d{3})+|\d+)[,.]\d{2})(?=\s|€|$)/g;
 const add=(key,value)=>{fields[key]=Math.round(((fields[key]??0)+value)*100)/100;};
 for(const original of text.split(/\r?\n/)){
  const line=normalize(original).trim(); if(!line||seen.has(line))continue;seen.add(line);
  const matches=[...line.matchAll(money)]; if(!matches.length)continue;
  const amount=Number(matches.at(-1)[1].replace(/[ \u00a0]/g,'').replace(/\.(?=.*[,])/g,'').replace(',','.'));
  if(!Number.isFinite(amount))continue;
  const v=Math.abs(amount);
  if(/total.*(?:descont|dedu[cç])/.test(line)){totals.deduct=v;continue;}
  if(/total.*(?:abono|remunerac|il[ií]quid)/.test(line)){totals.gross=v;continue;}
  if(/(?:liquido|liquida|valor a pagar|total a receber|total a pagar|transferencia bancaria)/.test(line)&&!/base|il[ií]quid/.test(line)){fields.paid=v;if(/transferencia/.test(line))fields.basis='bank';continue;}
  if(/(?:cartao|vale).*refei|refei.*(?:cartao|vale)|alimenta.*cartao|cartao.*alimenta/.test(line)){
   if(/descont|dedu[cç]|carga|carregamento/.test(line)){warnings.push('Possível dedução/carga do cartão: confirma que não é contada duas vezes.');continue;}
   add('meal',v);add('card',v);continue;
  }
  if(/(?:subsidio|sub\.)\s*(?:de\s*)?(?:alimenta|refei)|abono.*alimenta/.test(line)){add('meal',v);continue;}
  if(/seguranca social|\btsu\b/.test(line)&&!/entidade patronal|empregador|empresa/.test(line)){add('ss',v);continue;}
  if(/\birs\b/.test(line)&&!/base|taxa|acumulado/.test(line)){add('irs',v);continue;}
  if(/hora[s]?\s*extra|trabalho suplementar/.test(line)){add('extra',v);continue;}
  if(/(?:salario|vencimento|remuneracao|ordenado)\s*(?:de\s*)?base/.test(line)){add('base',amount);continue;}
  if(/duodecimo|subsidio.*(?:ferias|natal)|premio|comissao|diuturnidade|ajuda[s]? de custo/.test(line)){add('other',amount);continue;}
 }
 if(fields.card>0)fields.mealMode=fields.card===fields.meal?'card':'split';
 if(totals.gross!==undefined){const missing=Math.round((totals.gross-['base','meal','extra','other'].reduce((s,k)=>s+(fields[k]??0),0))*100)/100;if(Math.abs(missing)>.01)warnings.push('O total de abonos do documento não coincide com os campos reconhecidos. Revê os abonos em falta ou duplicados.');}
 if(totals.deduct!==undefined){const missing=Math.round((totals.deduct-(fields.ss??0)-(fields.irs??0))*100)/100;if(Math.abs(missing)>.01)warnings.push('Existem descontos adicionais ou movimentos de cartão a confirmar.');}
 if(fields.meal>0&&!fields.mealMode)warnings.push('Confirma se o subsídio de alimentação é pago em cartão ou dinheiro.');
 if(fields.paid!==undefined&&!fields.basis)warnings.push('Confirma se o líquido indicado inclui o cartão de refeição.');
 return {fields,warnings};
}
export function calculate(v){
 const gross=v.base+v.meal+v.extra+v.other;
 const deduct=v.ss+v.irs+v.deductions;
 const cardAmount=v.mealMode==='cash'?0:v.mealMode==='card'?v.meal:v.card;
 const totalNet=gross-deduct,net=totalNet-cardAmount;
 const comparable=v.basis==='total'?totalNet:net;
 return {gross,deduct,net,cardAmount,totalNet,comparable,paid:v.paid,diff:comparable-v.paid};
}
