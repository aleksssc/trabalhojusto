// 2026 mainland, tables I–III, ordinary employment only.
// Official sources: DR Despacho 233-A/2026 and 12523-A/2026; contributory code art. 53.
const common=[[920,0,0],[1042,.125,r=>.125*2.6*(1273.85-r)],[1108,.157,r=>.157*1.35*(1554.83-r)],[1154,.157,94.71],[1212,.212,158.18],[1819,.241,193.33],[2119,.311,320.66],[2499,.349,401.19],[3305,.3836,487.66],[5547,.3969,531.62],[20221,.4495,823.40],[Infinity,.4717,1272.31]];
const single=[[991,0,0],[1042,.125,r=>.125*2.6*(1372.15-r)],[1108,.125,r=>.125*1.35*(1677.85-r)],[1119,.125,96.17],[1432,.1272,98.64],[1962,.157,141.32],[2240,.1938,213.53],[2773,.2277,289.47],[3389,.257,370.72],[5965,.2881,476.12],[20265,.3843,1049.96],[Infinity,.4717,2821.13]];
export function withholding(base,profile,dependents,paymentMonth){
 if(!/^2026-(0[1-9]|1[0-2])$/.test(paymentMonth)||!['I','II','III'].includes(profile)||!Number.isInteger(dependents)||dependents<0||(profile==='II'&&dependents===0)||!Number.isSafeInteger(base)||base<0)return null;
 const r=base/100, table=profile==='III'?single:common;
 const [limit,rate,abatement]=table.find(row=>r<=row[0]);
 const deduction=typeof abatement==='function'?abatement(r):abatement;
 const per=profile==='III'?42.86:profile==='II'?34.29:21.43;
 const marginal=Math.max(0,rate-(dependents>=3?.01:0));
 const raw=Math.max(0,r*marginal-deduction-per*dependents);
 const factor=paymentMonth==='2026-11'&&Number.isFinite(limit)?.5:1;
 return Math.floor(raw*factor+1e-8)*100;
}
export function audit({rows,ssBase,ssRate,profile,dependents,paymentMonth,regular,holiday,christmas,confirmed}){
 const actual=category=>rows.filter(r=>r.category===category&&r.kind==='desconto').reduce((s,r)=>s+r.cents,0);
 const ss=Number.isSafeInteger(ssBase)&&ssBase>=0&&Number.isFinite(ssRate)&&ssRate>=0&&ssRate<=100?Math.round(ssBase*ssRate/100):null;
 const parts=confirmed?[regular,holiday,christmas].map(v=>withholding(v,profile,dependents,paymentMonth)):[null];
 const irs=parts.every(v=>v!==null)?parts.reduce((s,v)=>s+v,0):null;
 return {ss:{expected:ss,actual:actual('ss'),difference:ss===null?null:actual('ss')-ss},irs:{expected:irs,actual:actual('irs'),difference:irs===null?null:actual('irs')-irs,parts}};
}
