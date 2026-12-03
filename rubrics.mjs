export const categories=[
['base','Salário base','abono'],['meal','Subsídio de alimentação','abono'],['holiday','Subsídio de férias','abono'],['christmas','Subsídio de Natal','abono'],['holiday12','Duodécimo de férias','abono'],['christmas12','Duodécimo de Natal','abono'],['extra','Horas extraordinárias','abono'],['night','Trabalho noturno','abono'],['shift','Subsídio de turno','abono'],['exemptSchedule','Isenção de horário','abono'],['bonus','Prémios','abono'],['commission','Comissões','abono'],['seniority','Diuturnidades','abono'],['expenses','Ajudas de custo','abono'],['other','Outros abonos','abono'],['ss','Segurança Social','desconto'],['irs','IRS','desconto'],['absence','Faltas / ausências','desconto'],['sick','Baixa médica','desconto'],['garnishment','Penhora','desconto'],['deductions','Outros descontos','desconto'],['unknown','Por classificar','unknown']];
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const patterns=[
['holiday12',/duodec.*ferias|ferias.*duodec/],['christmas12',/duodec.*natal|natal.*duodec/],['holiday',/sub(?:sidio)?\.?\s*(?:de\s*)?ferias/],['christmas',/sub(?:sidio)?\.?\s*(?:de\s*)?natal/],['meal',/alimenta|refeic|refei[cç]ao/],['base',/(?:salario|vencimento|remuneracao|ordenado)\s*(?:de\s*)?base/],['extra',/horas?\s*extra|trabalho suplementar/],['night',/noturn/],['shift',/turno/],['exemptSchedule',/isencao.*horario/],['bonus',/premio|gratifica/],['commission',/comiss/],['seniority',/diuturn/],['expenses',/ajudas? de custo/],['ss',/seguranca social|\btsu\b/],['irs',/\birs\b/],['absence',/faltas?|ausencia/],['sick',/baixa medica|doenca/],['garnishment',/penhora/],['deductions',/sindicato|adiantamento|quota sindical/]];
export function parseReceipt(text){
 const rows=[],fields={},warnings=[],totals={},seen=new Set();let cardHint=null,mealCard=0,mealPlain=0;
 const money=/(?:^|[\s€])(-?(?:\d{1,3}(?:[. \u00a0]\d{3})+|\d+)[,.]\d{2})(?=\s|€|$)/g;
 const toNumber=s=>Number(s.replace(/[ \u00a0]/g,'').replace(/\.(?=.*[,])/g,'').replace(',','.'));
 const period=norm(text).match(/(?:periodo|mes de processamento|referente a|mes\/ano)\s*[:\-]?\s*(0?[1-9]|1[0-2])\s*[\/.-]\s*(20\d{2})\b/);
 if(period)fields.period=period[2]+'-'+period[1].padStart(2,'0');
 else {const months=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];const p=norm(text).match(new RegExp('\\b('+months.join('|')+')\\s+(?:de\\s+)?(20\\d{2})\\b'));if(p)fields.period=p[2]+'-'+String(months.indexOf(p[1])+1).padStart(2,'0');}
 for(const original of text.split(/\r?\n/)){
  const line=norm(original).trim();if(!line||seen.has(line))continue;seen.add(line);
  const matches=[...line.matchAll(money)];if(!matches.length)continue;
  const amount=toNumber(matches.at(-1)[1]);if(!Number.isFinite(amount))continue;
  const v=Math.abs(amount),label=original.trim().slice(0,200);
  if(/total.*(?:descont|deduc)/.test(line)){totals.deduct=v;continue;}
  if(/total.*(?:abono|remunerac|iliquid)/.test(line)){totals.gross=v;continue;}
  if(/(?:liquido|liquida|valor a pagar|total a receber|total a pagar|transferencia bancaria)/.test(line)&&!/base|iliquid/.test(line)){fields.paid=v;if(/transferencia/.test(line))fields.basis='bank';continue;}
  if(/(?:entidade patronal|empregador|acumulado|base de incidencia|base tributavel|taxa de irs|nif|iban|saldo anterior)/.test(line))continue;
  const card=/cartao|vale refei/.test(line),meal=/alimenta|refei/.test(line);
  if(card&&(/descont|deduc|carga|carregamento/.test(line)||!meal)){cardHint=v;warnings.push('Movimento de cartão detetado: confirma se corresponde a uma carga e não a um desconto adicional.');continue;}
  const cat=patterns.find(([,p])=>p.test(line))?.[0]??'unknown';
  const info=categories.find(c=>c[0]===cat);
  let kind=info[2];
  if(amount<0&&kind==='abono')kind='desconto';
  if(cat==='meal'){if(card)mealCard+=v;else mealPlain+=v;}
  // Keep the entire source label and amount; do not guess quantity/unit from columns.
  rows.push({label:cat==='unknown'?label:info[1],category:cat,kind,amount:v,source:label,tax:'unknown'});
 }
 if(mealCard&&mealPlain&&Math.abs(mealCard-mealPlain)<.005)warnings.push('Alimentação em cartão e outra rubrica com o mesmo montante: verifica possível duplicação.');
 const meal=mealCard+mealPlain;
 const card=cardHint??mealCard;
 if(card>0&&card<=meal){fields.card=card;fields.mealMode=card===meal?'card':'split';}
 else if(meal>0)warnings.push('Confirma a modalidade de pagamento da alimentação.');
 if(card>meal)warnings.push('Carga de cartão superior à alimentação reconhecida: revê as rubricas.');
 if(fields.paid!==undefined&&!fields.basis)warnings.push('Confirma se o líquido indicado inclui o cartão.');
 if(rows.some(r=>r.kind==='unknown'))warnings.push('Existem linhas por classificar. Confirma se são rubricas ou informação auxiliar.');
 return {fields,rows,warnings,totals};
}
export function calculateRows(rows,options){
 const sum=(kind)=>rows.filter(r=>r.kind===kind).reduce((s,r)=>s+r.cents,0);
 const gross=sum('abono'),deduct=sum('desconto'),meal=rows.filter(r=>r.category==='meal'&&r.kind==='abono').reduce((s,r)=>s+r.cents,0);
 const cardAmount=options.mealMode==='card'?meal:options.mealMode==='split'?options.card:0;
 const totalNet=gross-deduct,net=totalNet-cardAmount,comparable=options.basis==='total'?totalNet:net;
 return {gross,deduct,meal,cardAmount,totalNet,net,comparable,paid:options.paid,diff:options.paid===null?null:comparable-options.paid,unknown:rows.filter(r=>r.kind==='unknown').length};
}
