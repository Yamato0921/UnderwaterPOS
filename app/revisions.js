import {day,stamp,methods,drawer,purchase} from './finance.js'
import {normalizePack} from './measures.js'
import {duplicate,outgoing} from './spendingMath.js'
import {shortage,round,base,costing,unitCost,stockLines} from './cost.js'

const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const clean=(s,n)=>String(s||'').trim().slice(0,n)
const key=g=>(g.mat?'m':'p')+g.id
const list=(s,g)=>g.mat?s.ms:s.items
const fields=['stock','unit','amount','buy','extra','loss','parts','pack']
const stockData=p=>JSON.stringify(fields.map(k=>p[k]))
export function installPurchase(s,goods){
 for(const g of goods){
 const catalog=list(s,g)
 g.before=catalog[g.id]?structuredClone(catalog[g.id]):null
 catalog[g.id]={...g.after}
 }
}
export function restored(s,x){
 const base={...s,items:s.items.slice(),ms:s.ms.slice()}
 for(const g of x.goods||[]){
 const p=list(s,g)[g.id]
 check(p&&stockData(p)===stockData(g.after),'El inventario de '+g.name+' cambió después de la compra. Solo puedes corregir datos que no modifiquen sus cantidades ni costos.')
 const previous={...p}
 if(g.before){
 for(const k of fields)if(k in g.before)previous[k]=g.before[k];else delete previous[k]
 }else Object.assign(previous,{stock:0,buy:0,extra:0})
 list(base,g)[g.id]=previous
 }
 return base
}
export function snapshot(x){
 const {value,category='',vendor='',invoice='',note='',method='Efectivo de caja'}=x
 return {day:stamp(x),value,category,vendor,invoice,note,method,lines:(x.goods||[]).map(g=>({name:g.name,qty:g.qty,unit:g.unit,value:g.value,...(g.pack?{pack:g.pack}:{})}))}
}
// Rebuild only the affected inventory chains. A prior invoice correction may
// have introduced a new article later than the date of the original purchase.
const origin=(g,id)=>g.origin??id
const unchanged=(g,r)=>r&&r.key===key(g)&&r.unit===g.unit&&+r.qty===g.qty&&+r.value===g.value&&
 g.pack?.kind===r.pack?.kind&&g.pack?.size===(r.pack?+r.pack.size:undefined)&&g.pack?.unit===r.pack?.unit
function inventoryFields(p,source){
 const merged={...p}
 for(const k of fields)if(k in source)merged[k]=source[k];else delete merged[k]
 return merged
}
function average(p,g,s){
 if(!p)return null
 return g.mat?unitCost(p,s.ms):costing(p,s.ms)
}
function consumed(g,event){
 const qty=g.mat?event.used?.[g.id]||0:stockLines((event.lines||[]).filter(l=>!l.part)).reduce((n,l)=>n+(l.i===g.id?l.qty:0),0)
 return event.type==='void'?-qty:qty
}
export function stockPlan(s,x,rows,revisionId=0){
 for(const r of rows)check(r.key==='new'||/^[mp](0|[1-9]\d*)$/.test(r.key),'Selecciona un artículo válido.')
 const existing=rows.filter(r=>r.key!=='new').map(r=>r.key)
 check(new Set(existing).size===existing.length,'Agrupa las cantidades del mismo artículo en una línea.')
 const baseState={...s,items:s.items.slice(),ms:s.ms.slice()}
 const old=new Map(x.goods.map(g=>[key(g),g]))
 const changed=x.goods.filter(g=>!rows.some(r=>unchanged(g,r)))
 if(!changed.length&&rows.length===x.goods.length)return null
 const later=[],impact=[]
 const moves=[...s.log.filter(v=>v.type==='sale'||v.type==='void'),...s.hr.filter(v=>v.kind==='consume')]
 const purchases=s.log.filter(v=>v.type==='purchase'&&!v.voided&&v.id!==x.id)
 for(const g of changed){
 const p=list(s,g)[g.id]
 check(p,'No se encontró '+g.name+'.')
 const prior=g.before||{...g.after,stock:0,buy:0,extra:0}
 list(baseState,g)[g.id]=inventoryFields(p,prior)
 }
 const parts=rows.filter(r=>!old.has(r.key)||!unchanged(old.get(r.key),r))
 const added=parts.length?purchase(baseState,parts).goods:[]
 const replacements=new Map()
 for(const g of added){
 const original=old.get(key(g))
 g.before=list(baseState,g)[g.id]||null
 if(original||revisionId)g.origin=original?origin(original,x.id):revisionId
 replacements.set(key(g),g)
 list(baseState,g)[g.id]=g.after
 }
 const affected=[...changed,...added.filter(g=>!old.has(key(g)))]
 for(const g of affected){
 const current=list(s,g)[g.id]
 const original=old.get(key(g))
 let final=list(baseState,g)[g.id],count=0
 if(original){
 let start=origin(g,x.id),previous=g.after
 const chain=purchases.flatMap(v=>v.goods.filter(l=>key(l)===key(g)&&origin(l,v.id)>start).map(l=>({line:l,id:origin(l,v.id)}))).sort((a,b)=>a.id-b.id)
 for(const step of [...chain,{id:Infinity}]){
 const observed=step.line?step.line.before:current
 const used=round(moves.reduce((n,m)=>m.id>start&&m.id<step.id?n+consumed(g,m):n,0))
 const expected={...previous,stock:round(previous.stock-used)}
 check(observed&&stockData(observed)===stockData(expected),'Revisa '+g.name+'. Hay cambios manuales de cantidad, unidad o costo que no se pueden reconstruir automáticamente.')
 const qty=round((final.stock||0)-used)
 const unit=g.mat?base(g.unit):'ud'
 check(qty>=0,g.name+' quedaría con un faltante de '+(-qty)+' '+unit+(step.line?' antes de la siguiente compra':'')+'. Revisa la cantidad. No puedes retirar lo que ya se usó.')
 final=inventoryFields(observed,final)
 if(final.stock!=null||qty)final.stock=qty
 list(baseState,g)[g.id]=final
 if(!step.line)break
 const line=step.line
 const rebuilt=purchase(baseState,[{key:key(line),unit:line.unit,qty:line.qty,value:line.value,pack:line.pack}]).goods[0]
 later.push({line,before:final,after:rebuilt.after,avg:rebuilt.avg})
 previous=line.after
 final=rebuilt.after
 start=step.id
 count++
 }
 }
 list(baseState,g)[g.id]={...final}
 impact.push({name:g.name,unit:g.mat?base(g.unit):'ud',from:current?.stock??0,to:final.stock??0,oldCost:average(current,g,s),newCost:average(final,g,baseState),count})
 }
 // Even an article formerly sold without stock tracking cannot silently
 // lose units committed to an open order during a reversal.
 const reserved={...baseState,items:baseState.items.slice(),ms:baseState.ms.slice()}
 for(const g of affected){
 const catalog=list(reserved,g),p=catalog[g.id]
 if(p.stock==null)catalog[g.id]={...p,stock:0}
 }
 const missing=shortage(Object.values(s.orders).flat(),reserved)
 check(!missing,'Hay pedidos abiertos que necesitan '+missing+'.')
 const goods=[...x.goods.filter(g=>!changed.includes(g)),...replacements.values()]
 return {items:baseState.items,ms:baseState.ms,goods,later,impact,value:goods.reduce((n,g)=>n+g.value,0)}
}
export function revision(s,a,expected,time=Date.now()){
 const x=s.log.find(v=>v.id===a.ref)
 check(x&&outgoing(x)&&!x.payroll,'Movimiento no disponible. Los pagos de personal se gestionan en Personal.')
 const reason=clean(a.reason,240)
 check(reason,'Escribe el motivo del cambio.')
 check((x.changes?.length||0)===a.version,'El registro cambió. Vuelve a abrirlo.')
 const cancel=a.action==='cancel'
 check(cancel||a.action==='correct','Acción inválida.')
 const data={type:'revise',ref:x.id,reason,action:a.action}
 const buying=x.type==='purchase'
 const rows=a.rows||[]
 if(!cancel){
 const {method,day:d}=a
 check(methods.includes(method),'Selecciona cómo pagaste.')
 check(/^\d{4}-\d\d-\d\d$/.test(d)&&d<=day(time)&&new Date(d+'T12:00Z').toISOString().slice(0,10)===d,'Revisa la fecha.')
 check(!x.shift||d===stamp(x),'La fecha de un movimiento de turno está vinculada a la caja.')
 check(method!==methods[0]||x.shift||drawer(x),'No se puede cargar efectivo a un movimiento sin turno.')
 const vendor=clean(a.vendor,70),invoice=clean(a.invoice,60)
 check(!duplicate(s.log.filter(v=>v.id!==x.id),vendor,invoice),'Ya existe esa factura para el mismo proveedor.')
 const category=buying?'Inventario':clean(a.category,70)
 check(category,'Selecciona una categoría.')
 data.patch={vendor,invoice,method,category,day:d,note:clean(a.note,140),value:a.value}
 if(!buying)check(Number.isSafeInteger(a.value)&&a.value>0&&a.value<=999999999,'Revisa el valor.')
 else check(Array.isArray(rows)&&rows.length>0&&rows.length<=30,'Revisa los artículos.')
 }
 if(buying){
 const normalized=cancel?[]:rows.map(({key,unit,qty,value,name,pack})=>({key,unit,qty:+qty,value:+value,name:clean(name,64),...(pack?{pack:normalizePack(pack,unit)}:{})}))
 const plan=stockPlan(s,x,normalized)
 if(plan){
 data.inventory=2
 data.rows=normalized
 }
 if(!cancel)data.patch.value=plan?plan.value:x.value
 }
 if(!cancel){
 const next={...x,...data.patch}
 check(data.inventory||JSON.stringify(snapshot(x))!==JSON.stringify(snapshot(next)),'Cambia algún dato antes de guardar.')
 if(s.shift&&s.shift===x.shift&&drawer(next))check(next.value<=expected+(drawer(x)?x.value:0),'Efectivo insuficiente en caja.')
 }
 return data
}
export function applyRevision(s,e){
 const x=s.log.find(row=>row.id===e.ref)
 const before=snapshot(x)
 if(e.inventory===2){
 const plan=stockPlan(s,x,e.rows,e.id)
 s.items=plan.items;s.ms=plan.ms
 for(const {line,before,after,avg} of plan.later)Object.assign(line,{before,after,avg})
 if(e.patch)x.goods=plan.goods
 before.inventory=plan.impact
 }else if(e.inventory){
 const base=restored(s,x)
 s.items=base.items;s.ms=base.ms
 if(e.patch?.goods)installPurchase(s,e.patch.goods)
 }
 if(e.action==='cancel'){x.voided=true;x.reason=e.reason}
 else Object.assign(x,e.patch)
 x.changes??=[]
 x.changes.push({id:e.id,time:e.time,reason:e.reason,action:e.action,before})
}
