export const promoKinds={percent:'Porcentaje',pair:'2 × 1',combo:'Combo',loyal:'Cliente frecuente'}
export function promoEvent(s,e){
 if(e.remove){
  if(!s.promos?.some(p=>p.id===e.remove))throw Error('La promoción ya no existe.')
  return {type:'promo',remove:e.remove}
 }
 const {kind,item,other,value,start,end}=e
 const name=String(e.name||'').trim().slice(0,55)
 const product=i=>Number.isInteger(i)&&s.items[i]?.price>0&&!s.items[i].hidden
 const validTime=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
 if(!name||!Object.hasOwn(promoKinds,kind))throw Error('Revisa el nombre y el tipo.')
 if((start||end)&&(!validTime(start)||!validTime(end)||start===end))throw Error('Revisa el horario.')
 if(!(item===null&&['percent','loyal'].includes(kind))&&!product(item))throw Error('Selecciona un producto disponible.')
 if(kind==='combo'&&(!product(other)||other===item))throw Error('Elige dos productos distintos.')
 if(kind!=='pair'&&(!Number.isInteger(value)||value<1||value>=(kind==='combo'?s.items[item].price+s.items[other].price:100)))throw Error('Revisa el precio o el porcentaje.')
 return {type:'promo',rule:{kind,item,other:kind==='combo'?other:null,name,value:kind==='pair'?0:value,start:start||'',end:end||''}}
}
export function discountFor(rule,lines,now=Date.now()){
 if(!rule)return 0
 const {kind,item,other,value,start,end}=rule
 const hour=new Date(now-18000000).toISOString().slice(11,16)
 if(start&&!(start<end?hour>=start&&hour<end:hour>=start||hour<end))return 0
 const eligible=lines.filter(l=>item===null||l.i===item)
 if(kind==='percent'||kind==='loyal')return Math.round(eligible.reduce((n,l)=>n+l.price*l.qty,0)*value/100)
 const base=i=>lines.filter(l=>l.i===i&&!l.basis).map(l=>({qty:l.qty,price:l.basePrice??l.price})).sort((a,b)=>a.price-b.price)
 const count=a=>a.reduce((n,l)=>n+l.qty,0)
 function cheapest(a,n){
  let sum=0
  for(const l of a){const take=Math.min(n,l.qty);sum+=take*l.price;n-=take}
  return sum
 }
 const a=base(item)
 if(kind==='pair')return cheapest(a,Math.floor(count(a)/2))
 const b=base(other),pairs=Math.min(count(a),count(b))
 return Math.max(0,cheapest(a,pairs)+cheapest(b,pairs)-pairs*value)
}
export function authorizeDiscount(s,sale,e,admin,time){
 const reason=String(e.discountReason||'').trim().slice(0,120)
 if(e.promoId){
  const rule=s.promos?.find(p=>p.id===e.promoId)
  if(!rule||!sale.discount||discountFor(rule,sale.lines,time)!==sale.discount)throw Error('La promoción cambió o está fuera de horario.')
  if(rule.kind==='loyal'&&!reason)throw Error('Indica la referencia del cliente frecuente.')
  return {promoId:rule.id,promoName:rule.name,discountReason:rule.name+(reason?' · '+reason:'')}
 }
 if(!sale.discount)return {}
 if(admin){
  if(!reason)throw Error('Los descuentos manuales y cortesías requieren motivo.')
  return {discountReason:reason}
 }
 if(e.allowCashierDiscount&&sale.value>0){
  const gross=sale.value+sale.discount
  const pct=gross>0?sale.discount*100/gross:100
  const maxPct=Number(s.settings?.maxCashierDiscountPct??10)
  if(!reason)throw Error('Indica el motivo del descuento.')
  if(pct>maxPct+0.0001)throw Error('El descuento supera el máximo autorizado para caja ('+maxPct+' %).')
  return {discountReason:reason}
 }
 throw Error('Los descuentos manuales y cortesías requieren administración y motivo.')
}
