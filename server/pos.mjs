import {web,db,demand,tx,audit,catchUp} from './db.mjs'
import {apply,summary} from '../app/model.js'
import {historicalEvent} from '../app/historical.js'
import {currentRounds,roundFields,roundQty,numberOf} from '../app/rounds.js'
import {prepare} from '../app/staff.js'
import {revision} from '../app/revisions.js'
import {makeSale,tipBalance} from '../app/payments.js'
import {shortage,base,units,breakdown,needs} from '../app/cost.js'
import {normalizePack} from '../app/measures.js'
import {methods,purchase} from '../app/finance.js'
import {duplicate} from '../app/spendingMath.js'
import {configuredLine,sameLine,popularity,availability} from '../app/sales.js'
import {tableAction,placesFor,tableName} from '../app/tables.js'
import {dispatch} from '../app/service.js'
import {promoEvent,authorizeDiscount} from '../app/promos.js'
const admin=['revise','staff','open','close','order','sale','item','expense','void','material','example','shop','purchase','supplier']
const rights={admin:[...admin,'table','kitchen','promo','historical'],cajero:['order','sale','table','kitchen'],mesero:['order','table','kitchen']}
let state=catchUp()
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999
const clean=x=>String(x||'').trim().slice(0,180)
function saleView(x){
 const {used,actor,...sale}=x
 return {...sale,lines:x.lines.map(({cost,partialCost,missingNames,...l})=>l)}
}
function project(user){
 const selected={rev:state.rev,shops:[state.shops[user.shop]]}
 if(user.role==='admin')return selected
 return {rev:state.rev,shops:selected.shops.map(s=>{
 const ids=new Set(Object.values(s.paid).flat())
 const log=s.log.filter(x=>x.type==='sale'&&ids.has(x.id)).map(saleView)
 return {name:s.name,kind:s.kind,address:s.address,orders:s.orders,bills:s.bills,paid:s.paid,shift:s.shift,count:s.count,log,tables:s.tables,service:s.service,lastTable:s.lastTable,
 tickets:s.tickets,promos:s.promos,available:availability(s),ranking:Object.entries(popularity(s)).sort((a,b)=>b[1]-a[1]).map(([id])=>Number(id)),
 servers:s.team.filter(w=>w.active).map(({id,name,active})=>({id,name,active})),team:[],onDuty:{},hr:[],ms:[],items:s.items.map(({i,name,price,variant,code,stock,c,group,hidden,addons,photo})=>({i,name,price,variant,code,stock,c,group,hidden,addons,photo}))}
 })}
}
export function read(user){catchUp(state);return project(user)}
function checkMeasures(a,s,mat){
 const unit=mat?a.unit:'ud',old=mat?s.ms[a.id]:null
 demand(Object.hasOwn(units,unit)&&(!old||base(old.unit)===base(unit)),'Medida incompatible con el inventario.')
 demand(a.amount==null&&!mat||Number.isFinite(a.amount)&&a.amount>0&&(mat||Number.isInteger(a.amount)),'Revisa el rendimiento del lote.')
 demand(a.stock==null||Number.isFinite(a.stock)&&a.stock>=0&&(mat||Number.isInteger(a.stock)),'Revisa la cantidad en inventario.')
 demand(a.loss==null||Number.isFinite(a.loss)&&a.loss>=0&&a.loss<100,'El desperdicio debe ser de 0 % a menos de 100 %.')
 demand(a.extra==null||Number.isFinite(a.extra)&&a.extra>=0,'Revisa los costos adicionales.')
 demand(a.buy==null||Number.isFinite(a.buy)&&a.buy>=0,'Revisa el costo de compra.')
 if(a.parts!=null){
  demand(Array.isArray(a.parts)&&a.parts.length&&a.amount>0,'Indica los ingredientes y el rendimiento de la receta.')
  demand(mat||!a.loss,'Indica el porcentaje de desperdicio en cada ingrediente o material.')
 }else if(mat)demand(a.buy!=null,'Escribe cuánto te costó el ingrediente o material.')
 if(a.pack){
  demand(!a.parts,'Las presentaciones solo se aplican a compras directas.')
  a.pack=normalizePack(a.pack,unit)
 }
 for(const part of a.parts||[]){
  const m=s.ms[part.id]
  demand(m&&Number.isInteger(part.id)&&(!mat||part.id<a.id)&&Object.hasOwn(units,part.unit)&&base(m.unit)===base(part.unit)&&Number.isFinite(part.qty)&&part.qty>0,'Revisa los ingredientes y sus medidas.')
 }
 if(a.parts){
  const info=breakdown({...a,unit},s.ms)
  demand(Number.isFinite(info.cost)&&info.cost>=0,'Revisa el costo de la receta.')
  if(!mat){
   const usage=needs([{i:0,qty:1}],[a],s.ms)
   demand(Object.values(usage).every(n=>n>0&&Number.isFinite(n)),'Revisa las cantidades por porción.')
  }
 }
 const open=Object.values(s.orders).flat()
 if(open.length){
  const updated={...s,items:s.items.slice(),ms:s.ms.slice()}
  if(mat)updated.ms[a.id]=a
  else updated.items[a.i]=a
  const missing=shortage(open,updated)
  demand(!missing||missing===shortage(open,s),'Con este cambio no alcanzaría el inventario para los pedidos abiertos. Revisa '+missing+'.')
 }
}
function build(s,e,user,time){
 const {type,place}=e
 const placeOK=p=>placesFor(s).includes(p)
 if(type==='kitchen')return dispatch(s,e)
 if(type==='promo')return promoEvent(s,e)
 if(type==='historical')return historicalEvent(s,e)
 if(type==='table')return tableAction(s,e,user.role==='admin')
 if(type==='revise')return revision(s,e,summary(s).expected,time)
 if(type==='staff'){
 const entry=prepare(s,e,time)
 demand(entry.method!==methods[0]||entry.value<=summary(s).expected,'Efectivo insuficiente.')
 return entry
 }
 if(type==='open'){
 const staff=e.staff||[]
 demand(money(e.value)&&!s.shift&&Array.isArray(staff)&&new Set(staff).size===staff.length&&staff.every(i=>Number.isInteger(i)&&s.team[i-1]?.active),'Revisa el dinero inicial de caja y quiénes trabajarán en el turno.')
 return {type,value:e.value,staff,holiday:!!e.holiday,note:clean(e.note)}
 }
 if(type==='close'){
 demand(!Object.values(s.orders).some(lines=>lines.length),'Termina los pedidos abiertos antes de cerrar caja.')
 demand(money(e.value)&&s.shift&&!Object.keys(s.onDuty).length,'Revisa el efectivo, las jornadas y los pedidos.')
 const report=summary(s)
 return {type,value:e.value,note:clean(e.note),report,diff:e.value-report.expected}
 }
 if(type==='order'){
 demand(placeOK(place)&&Array.isArray(e.lines),'Revisa los productos y cantidades del pedido.')
 demand(!s.orders[place]?.some(l=>l.basis),'Termina la división por valor antes de modificar el pedido.')
 const groups=currentRounds(s,place)
 const lines=e.lines.map(l=>{
 const fields=roundFields(groups,l,time)
 const p=s.items[l.i]
 demand(Number.isInteger(l.i)&&p&&!p.hidden&&p.price>0&&Number.isInteger(l.qty)&&l.qty>0&&l.qty<=99999,'Revisa cantidades y productos.')
 const flavor=clean(l.flavor)
 const old=s.orders[place]?.find(a=>numberOf(a)===fields.roundNo&&sameLine(a,{...l,flavor}))
 if(old&&l.qty<=old.qty)return {...old,...fields,qty:l.qty}
 const line=configuredLine(s,l.i,l.qty,flavor,l.extras,l.note)
 demand(line.price===l.price,'El precio cambió. Actualiza la página.')
 return {...line,...fields}
 })
 const missing=shortage([...Object.entries(s.orders).filter(([k])=>k!==place).flatMap(([,v])=>v),...lines],s)
 demand(!missing,'No hay suficiente inventario para los pedidos abiertos.')
 const reason=clean(e.reason)
 if(e.round){
  demand(Array.isArray(e.round)&&e.round.length===lines.length&&lines.every((l,i)=>Number.isInteger(e.round[i])&&e.round[i]>=0&&l.qty-e.round[i]===s.orders[place]?.[i]?.qty),'Revisa las cantidades de la ronda.')
  return {type,place,lines,round:e.round,reason}
 }
 return {type,place,lines,reason}
 }
 if(type==='sale'){
 demand(placeOK(place)&&s.orders[place]?.length&&Array.isArray(e.qty)&&e.qty.length===s.orders[place].length,'Actualiza el pedido.')
 demand(Array.isArray(e.payments),'Revisa cómo se va a pagar la cuenta.')
 if(e.rounds!=null){
  const qty=roundQty(s.orders[place],e.rounds)
  demand(e.share==null&&qty.every((n,i)=>n===e.qty[i]),'El cobro debe coincidir con las rondas elegidas.')
 }
 const sale=makeSale(s,place,e.qty,e.discount,e.payments.map(({method,value})=>({method,value})),e.received,clean(e.note),e)
 const info=s.service?.[place]
 const service=info?{since:info.since,guests:info.guests,worker:info.worker}:undefined
 return {...sale,...authorizeDiscount(s,sale,e,user.role==='admin',time),service,tableName:tableName(s,place)}
 }
 if(type==='void'){
 const x=s.log.find(v=>v.id===e.ref)
 demand(s.shift&&x?.type==='sale'&&!x.voided&&x.shift===s.shift&&clean(e.note),'Verifica que puedas anular esta venta y escribe el motivo.')
 demand(!x.tip||tipBalance(s,x.tipWorker)>=x.tip,'Ya se entregaron propinas de este saldo. Revisa Personal.')
 if(s.paid[x.place]?.includes(x.id)&&s.paid[x.place].some(id=>s.log.find(v=>v.id===id)?.beforeSplit)){
  demand(s.paid[x.place].at(-1)===x.id,'Anula primero el último pago de la cuenta dividida.')
  if(x.beforeSplit)demand(JSON.stringify(s.orders[x.place])===JSON.stringify(x.remaining),'El pedido cambió después de ese pago.')
 }
 return {type,ref:x.id,reference:x.num,lines:x.lines,used:x.used,method:x.method,payments:x.payments,value:x.value,tip:x.tip,note:clean(e.note)}
 }
 if(type==='purchase'||type==='expense'){
 demand(methods.includes(e.method)&&!duplicate(s.log,e.vendor,e.invoice),'Revisa el medio de pago y el número de factura.')
 const amounts=type==='purchase'?purchase(s,e.goods.map(g=>({key:g.mat&&g.id>=s.ms.length?'new':(g.mat?'m':'p')+g.id,name:g.name,qty:g.qty,unit:g.unit,value:g.value,pack:g.pack}))):{value:e.value}
 demand(amounts.value>0&&Number.isSafeInteger(amounts.value),'Revisa el valor que escribiste.')
 demand(e.method!==methods[0]||e.shift&&amounts.value<=summary(s).expected,'Efectivo insuficiente.')
 return {type,day:e.day,category:clean(e.category),method:e.method,vendor:clean(e.vendor),invoice:clean(e.invoice),note:clean(e.note),...amounts}
 }
 if(type==='shop'){
 const {id,name,kind,address}=e.data
 demand(id===0&&[0,1,2,3].includes(kind)&&clean(name),'Negocio inválido.')
 return {type,data:{id,name:clean(name),kind,address:clean(address)}}
 }
 if(type==='supplier'){demand(e.vendor.id===(s.suppliers?.length||0)&&clean(e.vendor.name),'Escribe el nombre del proveedor.');return {type,vendor:e.vendor}}
 if(type==='item'){
 const {i,addons=[],photo}=e.item
 demand(!e.item.unit||e.item.unit==='ud','Los productos sin receta se cuentan por unidad.')
 checkMeasures(e.item,s,false)
 demand(!e.item.station||['Barra','Cocina'].includes(e.item.station),'Elige dónde se prepara el producto.')
 demand(Array.isArray(addons)&&new Set(addons).size===addons.length&&addons.every(id=>Number.isInteger(id)&&id!==i&&s.items[id]),'Revisa los extras.')
 demand(!photo||typeof photo==='string'&&photo.length<=120000&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(photo),'Prueba con otra foto de menor tamaño.')
 demand(Number.isInteger(e.item.i)&&e.item.i>=0&&e.item.i<=s.items.length&&clean(e.item.name)&&money(e.item.price),'Revisa el nombre y el precio del producto.');return {type,item:e.item}}
 if(type==='material'){checkMeasures(e.m,s,true);demand(Number.isInteger(e.m.id)&&e.m.id>=0&&e.m.id<=s.ms.length&&clean(e.m.name),'Revisa el nombre y los datos del ingrediente o material.');return {type,m:e.m}}
 if(type==='example')return {type,ms:e.ms,item:e.item}
 throw Error('Acción no disponible')
}
export function save(user,{rev,event:e},device){
 demand(rights[user.role]?.includes(e?.type),'No tienes permiso para esta acción.',403)
 const time=Date.now()
 const result=tx(()=>{
 catchUp(state)
 demand(e.shop===0,'Negocio incorrecto.',403)
 demand(db.prepare('SELECT 1 FROM members WHERE account=? AND shop=? AND role=? AND active=1').get(user.id,user.shop,user.role),'Acceso modificado.',403)
 demand(Number.isSafeInteger(rev)&&rev>=0&&rev<=state.rev&&(state.rev===rev||!db.prepare(web?`SELECT 1 FROM events WHERE id>? AND CASE WHEN payload::jsonb->>'type'='shop' THEN (payload::jsonb->'data'->>'id')::integer ELSE coalesce((payload::jsonb->>'shop')::integer,0) END=? LIMIT 1`:`SELECT 1 FROM events WHERE id>? AND CASE WHEN json_extract(payload,'$.type')='shop' THEN json_extract(payload,'$.data.id') ELSE coalesce(json_extract(payload,'$.shop'),0) END=? LIMIT 1`).get(rev,user.shop)),'Otra caja guardó cambios. Actualiza.',409)
 e={...e,shop:user.shop}
 const s=state.shops[e.shop]
 demand(Number.isInteger(e.shop)&&s&&(e.shift===s.shift||(!e.shift&&['expense','purchase'].includes(e.type))),'Revisa el turno.')
 let entry,next
 try{
 entry={...build(s,e,user,time),actor:user.username,actorRole:user.role,actorId:user.id,device,time,shop:e.shop,shift:e.shift,id:state.rev+1}
 if(entry.type==='shop')entry.data.id=user.shop
 next=apply(structuredClone(state),structuredClone(entry))
 }catch(err){if(err.status)throw err;demand(false,err instanceof TypeError?'Datos incompletos.':err.message)}
 db.prepare('INSERT INTO events(id,payload) VALUES(?,?)').run(entry.id,JSON.stringify(entry))
 if(web&&entry.type==='close')db.prepare('INSERT INTO close_reports(event_id,shop,report) VALUES(?,?,?)').run(entry.id,user.shop,JSON.stringify(entry.report))
 audit(user.username,e.type,entry.id)
 return {next,entry}
 })
 state=result.next
 const e2=result.entry
 return {entry:user.role!=='admin'&&e2.type==='sale'?saleView(state.shops[e2.shop].log[0]):e2,state:project(user)}
}
