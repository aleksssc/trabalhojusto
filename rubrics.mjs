export const categories=[
['base','Salário base','abono'],['meal','Subsídio de alimentação','abono'],['holiday','Subsídio de férias','abono'],['christmas','Subsídio de Natal','abono'],['holiday12','Duodécimo de férias','abono'],['christmas12','Duodécimo de Natal','abono'],['extra','Horas extraordinárias','abono'],['night','Trabalho noturno','abono'],['shift','Subsídio de turno','abono'],['exemptSchedule','Isenção de horário','abono'],['bonus','Prémios','abono'],['commission','Comissões','abono'],['seniority','Diuturnidades','abono'],['expenses','Ajudas de custo','abono'],['other','Outros abonos','abono'],['ss','Segurança Social','desconto'],['irs','IRS','desconto'],['absence','Faltas / ausências','desconto'],['sick','Baixa médica','desconto'],['garnishment','Penhora','desconto'],['deductions','Outros descontos','desconto'],['unknown','Por classificar','unknown']];
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const patterns=[
['holiday12',/duodec.*ferias|ferias.*duodec/],['christmas12',/duodec.*natal|natal.*duodec/],['holiday',/sub(?:sidio)?\.?\s*(?:de\s*)?ferias/],['christmas',/sub(?:sidio)?\.?\s*(?:de\s*)?natal/],['meal',/alimenta|refeic|refei[cç]ao/],['base',/(?:salario|vencimento|remuneracao|ordenado)\s*(?:de\s*)?base/],['extra',/horas?\s*extra|trabalho suplementar/],['night',/noturn/],['shift',/turno/],['exemptSchedule',/isencao.*horario/],['bonus',/premio|gratifica/],['commission',/comiss/],['seniority',/diuturn/],['expenses',/ajudas? de custo/],['ss',/seguranca social|\btsu\b/],['irs',/\birs\b/],['absence',/faltas?|ausencia/],['sick',/baixa medica|doenca/],['garnishment',/penhora/],['deductions',/sindicato|adiantamento|quota sindical/]];
export function parseReceipt(text){
 const rows=[],fields={},warnings=[],totals={},seen=new Set(),skipped=[];let cardHint=null,mealCard=0,mealPlain=0;
 const money=/(?:^|[\s€])(-?(?:\d{1,3}(?:[. \u00a0]\d{3})+|\d+)[,.]\d{2})(?=\s|€|$)/g;
 const toNumber=s=>Number(s.replace(/[ \u00a0]/g,'').replace(/\.(?=.*[,])/g,'').replace(',','.'));
 const period=norm(text).match(/(?:periodo|mes de processamento|referente a|mes\/ano)\s*[:\-]?\s*(0?[1-9]|1[0-2])\s*[\/.-]\s*(20\d{2})\b/);
 if(period)fields.period=period[2]+'-'+period[1].padStart(2,'0');
 else {const months=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];const p=norm(text).match(new RegExp('\\b('+months.join('|')+')\\s+(?:de\\s+)?(20\\d{2})\\b'));if(p)fields.period=p[2]+'-'+String(months.indexOf(p[1])+1).padStart(2,'0');}
 if(!fields.period){const dates=[...norm(text).matchAll(/\b[rd]\d{2,5}\s+(0?[1-9]|1[0-2])[-/](20\d{2})\b/g)];const unique=[...new Set(dates.map(d=>d[2]+'-'+d[1].padStart(2,'0')))];if(unique.length===1)fields.period=unique[0];}
 for(let original of text.split(/\r?\n/)){
  // Some PDFs print original and duplicate side by side or overlay the same text.
  const tokens=original.trim().split(/\s+/);if(tokens.length%2===0&&tokens.slice(0,tokens.length/2).join(' ')===tokens.slice(tokens.length/2).join(' '))original=tokens.slice(0,tokens.length/2).join(' ');
  const starts=[...original.matchAll(/\b[RD]\d{2,5}\s+\d{1,2}[-/]20\d{2}\b/gi)];if(starts.length>1&&norm(starts[0][0])===norm(starts[1][0]))original=original.slice(0,starts[1].index).trim();
  const line=norm(original).trim();if(!line)continue;const codedRow=/^\s*[rd]\d{2,5}\s+\d{1,2}[-/]20\d{2}\b/.test(line);if(!codedRow&&seen.has(line))continue;if(!codedRow)seen.add(line);
  if(/\b(?:categoria|n[.º° ]*benef|n[.º° ]*contrib|dias uteis|dias mes|venc\.?\s*\/\s*hora|valor hora|niss|iban|nif|morada)\b/.test(line))continue;
  if(!/[a-z]/.test(line))continue;
  const matches=[...line.matchAll(money)];if(!matches.length)continue;
  const amount=toNumber(matches.at(-1)[1]);if(!Number.isFinite(amount))continue;
  const v=Math.abs(amount),label=original.trim().slice(0,200);
  if(/^total\s/.test(line)&&!/[a-z]/.test(line.slice(5))&&matches.length===2){totals.gross=Math.abs(toNumber(matches[0][1]));totals.deduct=v;continue;}
  if(/^total pago\b/.test(line)){fields.paid=v;fields.basis='total';continue;}
  if(/total.*(?:descont|deduc)/.test(line)){totals.deduct=v;continue;}
  if(/total.*(?:abono|remunerac|iliquid)/.test(line)){totals.gross=v;continue;}
  if(/(?:liquido|liquida|valor a pagar|total a receber|total a pagar|transferencia bancaria)/.test(line)&&!/base|iliquid/.test(line)){fields.paid=v;if(/transferencia/.test(line))fields.basis='bank';continue;}
  if(/(?:entidade patronal|empregador|acumulado|base de incidencia|base tributavel|taxa de irs|nif|iban|saldo anterior)/.test(line))continue;
  const card=/cartao|vale refei/.test(line),meal=/alimenta|refei/.test(line);
  if(card&&(/descont|deduc|carga|carregamento/.test(line)||!meal)){cardHint=v;warnings.push('Movimento de cartão detetado: confirma se corresponde a uma carga e não a um desconto adicional.');continue;}
  const coded=/^\s*[rd]\d{2,5}\s+\d{1,2}[-/]20\d{2}\b/.test(line);const cat=patterns.find(([,p])=>p.test(line))?.[0]??(/\bvencimento\b/.test(line)&&coded?'base':/\b(?:kms?|quilometros)\b/.test(line)&&coded?'expenses':'unknown');
  if(cat==='unknown'&&!coded){skipped.push(label);continue;}
  if(cat==='unknown'){skipped.push(label);continue;}
  const info=categories.find(c=>c[0]===cat);
  let kind=info[2];
  if(amount<0&&kind==='abono')kind='desconto';
  if(cat==='meal'){if(card)mealCard+=v;else mealPlain+=v;}
  // Keep the entire source label and amount; do not guess quantity/unit from columns.
  rows.push({label:cat==='unknown'?label:cat==='ss'&&codedRow?info[1]+' ('+(rows.some(r=>r.category==='ss')?'rubrica adicional':'1.ª rubrica')+')':info[1],category:cat,kind,amount:v,source:label,tax:'unknown'});
 }
 if(mealCard&&mealPlain&&Math.abs(mealCard-mealPlain)<.005)warnings.push('Alimentação em cartão e outra rubrica com o mesmo montante: verifica possível duplicação.');
 const meal=mealCard+mealPlain;
 const card=cardHint??mealCard;
 if(card>0&&card<=meal){fields.card=card;fields.mealMode=card===meal?'card':'split';}
 else if(meal>0)warnings.push('Confirma a modalidade de pagamento da alimentação.');
 if(card>meal)warnings.push('Carga de cartão superior à alimentação reconhecida: revê as rubricas.');
 if(fields.paid!==undefined&&!fields.basis)warnings.push('Confirma se o líquido indicado inclui o cartão.');
 if(rows.some(r=>r.kind==='unknown'))warnings.push('Existem linhas por classificar. Confirma se são rubricas ou informação auxiliar.');
 if(skipped.length)warnings.push(skipped.length+' linhas não classificadas ficaram fora do cálculo. Consulta-as na revisão de linhas e adiciona apenas as rubricas relevantes.');
 return {fields,rows,warnings,totals,skipped};
}
export function calculateRows(rows,options){
 const sum=(kind)=>rows.filter(r=>r.kind===kind).reduce((s,r)=>s+r.cents,0);
 const gross=sum('abono'),deduct=sum('desconto'),meal=rows.filter(r=>r.category==='meal'&&r.kind==='abono').reduce((s,r)=>s+r.cents,0);
 const cardAmount=options.mealMode==='card'?meal:options.mealMode==='split'?options.card:0;
 const totalNet=gross-deduct,net=totalNet-cardAmount,comparable=options.basis==='total'?totalNet:net;
 return {gross,deduct,meal,cardAmount,totalNet,net,comparable,paid:options.paid,diff:options.paid===null?null:comparable-options.paid,unknown:rows.filter(r=>r.kind==='unknown').length};
}
