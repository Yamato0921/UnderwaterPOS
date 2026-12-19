import {round,units,base,unitCost,costing} from './cost.js'
import {measure,measureLabel} from './measures.js'
export const day=t=>new Date(t-18000000).toISOString().slice(0,10)
export const stamp=x=>x.reportDay||x.day||day(x.time)
export const methods=['Efectivo de caja','Nequi','Transferencia','Tarjeta','Efectivo externo']
export const drawer=e=>!e.method||e.method==='Efectivo'||e.method===methods[0]
export const types={labor:'Costo de personal',expense:'Gasto',purchase:'Compra',sale:'Venta',tipOut:'Entrega de propinas'}
// Keep the original event types for replay. Report payroll cash separately
// from work accrued, including legacy manual staff expenses.
export const buckets={sale:'Venta',purchase:'Compra de inventario',expense:'Gasto del negocio',pay:'Pagos al personal',advance:'Adelanto',labor:'Ganado por el personal',staffUse:'Consumo de personal',tipOut:types.tipOut}
// Las categorías guardadas siguen identificando los pagos de personal en registros anteriores.
export const categoryLabel=c=>c==='Personal sin ficha'?'Pago a personal sin registrar':c
export const manualWage=x=>x.type==='expense'&&!x.payroll&&['Personal sin ficha','Pago a trabajadores'].includes(x.category)
export function bucket(x){
 if(x.staffUse)return 'staffUse'
 if(x.type==='expense'&&x.payroll)return x.kind==='advance'?'advance':'pay'
 return manualWage(x)?'pay':x.type
}
export const movementName=x=>x.type==='cashMove'?(x.kind==='deposit'?'Entrada de caja':'Retiro de caja'):buckets[bucket(x)]
export const detail=x=>[categoryLabel(x.category),x.vendor,x.invoice,x.place,x.note,x.discountReason,x.goods?.map(l=>l.name+' × '+l.qty+' '+measureLabel(l)).join(', '),x.lines?.map(l=>l.name+' '+(l.flavor||'')+' × '+l.qty).join(', ')].filter(Boolean).join(' · ')
export const saleCost=x=>x.type==='sale'&&!x.voided&&x.lines.every(l=>l.cost!=null)?knownCost(x.lines):null
export const valid=x=>Object.hasOwn(types,x.type)&&!x.voided
export const unknownCost=x=>valid(x)&&(x.staffUse?x.staffCost==null:x.type==='sale'&&x.lines.some(l=>l.cost==null))
export const missingItems=x=>(x.lines||[]).filter(l=>l.cost==null).map(l=>(l.missingNames?.join(' + ')||l.name)+' × '+l.qty).join(', ')||x.vendor||'Sin detalle'
export const knownCost=lines=>round(lines.reduce((sum,l)=>sum+l.qty*(l.cost??l.partialCost??0),0))
export const consumptionCost=x=>x.staffCost??Math.round(knownCost(x.lines||[]))
export function totals(entries){
 const tips={collected:0,distributed:0,cashIn:0,cashOut:0}
 const r={staffCost:0,recovered:0,labor:0,pay:0,advance:0,manual:0,sales:0,purchase:0,expense:0,cost:0,missing:0,cash:0}
 for(const x of entries.filter(valid)){
 const k=bucket(x)
 if(k==='tipOut'){tips.distributed+=x.value;if(drawer(x))tips.cashOut+=x.value;continue}
 if(k==='sale'){
 tips.collected+=x.tip||0
 if(x.tipMethod==='Efectivo')tips.cashIn+=x.tip
 r.sales+=x.value
 if(unknownCost(x))r.missing++
 r.cost+=knownCost(x.lines)
 }
 else if(k==='staffUse'){
 if(x.staffCost==null)r.missing++
 r.staffCost+=consumptionCost(x)
 r.recovered+=x.recovered||0
 }
 else if(k==='labor')r.labor+=x.value
 else {
 r[k]+=x.value
 if(manualWage(x))r.manual+=x.value
 if(x.payroll)r.recovered+=x.deduction||0
 if(drawer(x))r.cash+=x.value
 }
 }
 r.settled=r.pay+r.advance
 r.tips=tips
 r.outflow=r.expense+r.purchase+r.settled
 r.net=r.sales-r.outflow
 r.personnel=r.labor+r.manual
 r.provisional=round(r.sales-r.cost-r.expense-r.personnel-r.staffCost+r.recovered)
 r.profit=r.missing?null:r.provisional
 return r
}
export function inventory(s){
 let value=0,missing=0,untracked=0
 for(let a of [...s.ms,...s.items]){
 if(a.parts||a.hidden&&a.stock==null)continue
 if(a.stock==null){untracked++;continue}
 const cost=a.i==null?unitCost(a,s.ms):costing(a,s.ms)
 if(cost==null&&a.stock)missing++
 else value+=a.stock*(cost||0)
 }
 return {value,missing,untracked}
}
export function purchase(s,rows){
 const goods=[],seen=new Set(),newNames=new Set(s.ms.map(m=>m.name.trim().toLowerCase()))
 let next=s.ms.length
 for(const l of rows){
 const fresh=l.key==='new',mat=fresh||l.key.startsWith('m'),id=fresh?next++:Number(l.key.slice(1)),a=fresh?{id,name:l.name.trim(),unit:l.unit,stock:0}:mat?s.ms[id]:s.items[id]
 if(!a||a.parts||!a.name)throw Error('Selecciona un artículo e indica su nombre.')
 if(fresh&&newNames.has(a.name.toLowerCase()))throw Error('Ese ingrediente o material ya existe. Selecciónalo en la lista.')
 if(fresh)newNames.add(a.name.toLowerCase())
 if(!fresh&&seen.has(l.key))throw Error('Agrupa las cantidades del mismo artículo en una línea.')
 seen.add(l.key)
 const qty=Number(l.qty),value=Number(l.value),unit=l.unit
 if(!(qty>0&&qty<=1e8&&value>0&&value<=999999999&&Number.isInteger(value)&&units[unit]&&base(unit)===(mat?base(a.unit):'ud'))||unit==='ud'&&!Number.isInteger(qty))throw Error('Revisa cantidades, medidas y valores.')
 const {received,amount,pack}=measure(l,a.loss||0),prev=a.stock||0,stock=round(prev+received)
 if(!received)throw Error('Cantidad que puedes usar demasiado pequeña.')
 const old=mat?unitCost(a,s.ms):costing(a,s.ms)
 if(prev&&old==null)throw Error('Falta el costo de lo que ya tenías en inventario de '+a.name+'. Regístralo en Productos.')
 const avg=(prev*(old||0)+value)/stock
 const after={...a,stock,unit,amount,buy:avg*received,extra:0,...(pack?{pack}:{})}
 goods.push({id,mat,qty,unit,value,received,avg,after,...(pack?{pack}:{}),name:[a.name,a.variant].filter(Boolean).join(' · ')})
 }
 return {goods,value:goods.reduce((v,l)=>v+l.value,0)}
}
