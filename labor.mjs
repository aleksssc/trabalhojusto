// Código do Trabalho, artigos 263, 264, 268 e 271. Valores em cêntimos.
// O utilizador confirma as bases e a distribuição das horas por escalão.
export function hourly(monthly,weekly){return monthly>=0&&weekly>0&&Number.isFinite(monthly)&&Number.isFinite(weekly)?monthly*12/(52*weekly):null;}
export function overtime(monthly,weekly,hours){
 const h=hourly(monthly,weekly);
 if(h===null||hours.length!==6||hours.some(v=>!Number.isFinite(v)||v<0))return null;
 return Math.round(h*hours.reduce((s,v,i)=>s+v*[1.25,1.375,1.5,1.5,1.75,2][i],0));
}
export function compare(expected,actual){return {expected,actual,difference:expected===null?null:actual-expected};}
export function allowance(base,fraction){return Number.isSafeInteger(base)&&base>=0&&Number.isFinite(fraction)&&fraction>=0&&fraction<=1?Math.round(base*fraction):null;}
export function laborAudit(rows,options){
 const actual=keys=>rows.filter(r=>r.kind==='abono'&&keys.includes(r.category)).reduce((s,r)=>s+r.cents,0);
 return {
 overtime:compare(options.checkExtra?overtime(options.monthly,options.weekly,options.hours):null,actual(['extra'])),
 holiday:compare(options.checkHoliday?allowance(options.holidayBase,options.holidayFraction):null,actual(['holiday','holiday12'])),
 christmas:compare(options.checkChristmas?allowance(options.christmasBase,options.christmasFraction):null,actual(['christmas','christmas12']))
 };
}
