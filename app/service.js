import {tableName,placesFor,channels} from './tables.js'
import {day} from './finance.js'

export const stages=['Pendiente','Preparando','Listo','Entregado']
export const stations=['Cocina','Barra','Bebidas','Granizados']
export const station=p=>p.station||([1,6].includes(p.c)||/bebida|cóctel|cerveza|licor|granizado/i.test(p.group||'')?'Barra':'Cocina')
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
const key=l=>JSON.stringify([l.i,l.flavor||'',l.extras||[],l.note||'',l.basis||l.price,...(l.roundNo>1?[l.roundNo]:[])])
const brief=l=>l.name+(l.flavor?' · '+l.flavor:'')
export function orderChanges(before,after){
 const lines=new Map()
 for(const [field,list] of [['before',before],['after',after]]){
  for(const l of list){
   const k=key(l)
   if(!lines.has(k))lines.set(k,{name:brief(l),round:l.roundNo||1,price:l.price,before:0,after:0})
   lines.get(k)[field]+=l.qty
  }
 }
 return [...lines.values()].filter(x=>x.before!==x.after)
}
function quantities(lines){
 const map=new Map()
 for(const l of lines)if(!l.part)map.set(key(l),(map.get(key(l))||0)+l.qty)
 return map
}
const open=(s,p)=>(s.tickets||[]).filter(t=>t.place===p&&t.open)
export function unsent(s,p){
 const sent=new Map()
 for(const t of open(s,p))sent.set(t.key,(sent.get(t.key)||0)+t.open)
 return (s.orders[p]||[]).map(l=>{
  const k=key(l),covered=Math.min(l.qty,sent.get(k)||0)
  sent.set(k,(sent.get(k)||0)-covered)
  return {...l,qty:l.qty-covered}
 }).filter(l=>l.qty)
}
export function removals(s,p,lines){
 const left=quantities(lines),cuts=[]
 for(const t of open(s,p)){
  const keep=Math.min(t.open,left.get(t.key)||0)
  left.set(t.key,(left.get(t.key)||0)-keep)
  if(t.open>keep)cuts.push({id:t.id,qty:t.open-keep})
 }
 return cuts
}
export function dispatch(s,e){
 if(e.action==='send'){
  check(placesFor(s).includes(e.place),'Mesa inválida.')
  const meta=s.orderMeta?.[e.place]
  const lines=unsent(s,e.place).map(l=>({key:key(l),label:brief(l),qty:l.qty,station:station(s.items[l.i]),roundNo:l.roundNo||1,...(l.flavor?{flavor:l.flavor}:{}),...(l.note?{note:l.note}:{}),...(meta?.orderId?{orderId:meta.orderId,orderNumber:meta.number}:{})}))
  check(lines.length,'No hay unidades nuevas para enviar.')
  return {type:'kitchen',action:'send',place:e.place,lines}
 }
 const ticket=s.tickets?.find(t=>t.id===e.ticket)
 if(e.action==='accept'){
  check(ticket&&ticket.qty&&ticket.stage===0&&ticket.pendingAccept,'Este pedido ya fue aceptado o cambió de estado.')
  return {type:'kitchen',action:'accept',ticket:ticket.id,place:ticket.place}
 }
 check(e.action==='next'&&ticket&&ticket.qty&&ticket.stage<3&&ticket.stage===e.stage,'Actualiza el estado del pedido.')
 return {type:'kitchen',action:'next',ticket:ticket.id,place:ticket.place,stage:ticket.stage+1}
}
function allocate(s,p,lines,fn){
 const left=quantities(lines)
 for(const t of open(s,p)){
  const count=Math.min(t.open,left.get(t.key)||0)
  if(count){left.set(t.key,left.get(t.key)-count);t.open-=count;fn(t,count)}
 }
}
function changes(before,after){
 const a=quantities(before),b=quantities(after)
 return [...new Set([...a.keys(),...b.keys()])].flatMap(k=>{
  const diff=(b.get(k)||0)-(a.get(k)||0)
  return diff?[(diff>0?'+':'')+diff+' × '+brief([...before,...after].find(l=>key(l)===k))]:[]
 }).join(', ')
}
// Replay the operational trail independently of the accounting ledger.
export function applyService(s,e){
 const {type,place:p,id,time,actor,action}=e
 if(!['kitchen','order','table','sale','void','staff','item','promo'].includes(type))return
 if(type==='staff'&&!(e.kind==='consume'&&p))return
 const log=(label,target=p)=>{
  s.trail??=[]
  s.trail.unshift({id,time,actor,place:target,name:target?tableName(s,target):'Catálogo',label,reason:e.reason||e.discountReason})
 }
 if(type==='item'){
  const old=s.items[e.item.i]
  if(old&&old.price!==e.item.price)log(e.item.name+' · Precio $'+old.price+' → $'+e.item.price)
  return
 }
 if(type==='promo'){
  log(e.remove?'Promoción desactivada · '+s.promos?.find(x=>x.id===e.remove)?.name:'Promoción activada · '+e.rule.name)
  return
 }
 if(type==='kitchen'){
  if(action==='send'){
   s.tickets??=[]
   e.lines.forEach((l,i)=>s.tickets.push({...l,id:id+'-'+i,batch:id,open:l.qty,stage:0,place:p,time,actor,accepted:true,pendingAccept:false,channel:s.orderMeta?.[p]?.channel||'pos'}))
   log('Envío · '+e.lines.map(l=>l.qty+' × '+l.label).join(', '))
  }else if(action==='accept'){
   const t=s.tickets.find(x=>x.id===e.ticket)
   t.accepted=true;t.pendingAccept=false;t.acceptedAt=time;t.acceptedBy=actor;t.updated=time
   log('Aceptado · '+t.qty+' × '+t.label)
  }else{
   const t=s.tickets.find(x=>x.id===e.ticket)
   t.stage=e.stage;t.updated=time;t.by=actor;t.accepted=true;t.pendingAccept=false
   log(stages[t.stage]+' · '+t.qty+' × '+t.label)
  }
 }else if(type==='order'){
  for(const c of removals(s,p,e.lines)){
   const t=s.tickets.find(x=>x.id===c.id)
   t.open-=c.qty;t.qty-=c.qty;t.cancelled=(t.cancelled||0)+c.qty;t.updated=time;t.reason=e.reason
  }
  if(Array.isArray(e.autoTickets)&&e.autoTickets.length){
   s.tickets??=[]
   e.autoTickets.forEach((l,i)=>s.tickets.push({
    ...l,
    key:l.key||key(l),
    id:id+'-'+i,
    batch:id,
    open:l.qty,
    stage:0,
    place:p,
    time,
    actor,
    channel:e.channel||'qr',
    accepted:!e.qrRequireAccept,
    pendingAccept:!!e.qrRequireAccept,
    orderId:s.orderMeta?.[p]?.orderId||e.orderId,
    orderNumber:s.orderMeta?.[p]?.number||e.orderNumber
   }))
   log('Pedido QR · Ronda '+(e.roundNo||1)+' · '+e.autoTickets.map(l=>l.qty+' × '+l.label).join(', '))
  }else{
   log(changes(s.orders[p]||[],e.lines)||'Pedido actualizado')
  }
 }else if(type==='table'){
  if(action==='transfer'){
   const movedKeys=new Map(e.moved?.map((l,i)=>[key(e.selected[i]),key(l)]))
   allocate(s,p,e.selected,(t,n)=>{
    const newKey=movedKeys.get(t.key)||t.key
    if(n===t.qty){t.place=e.to;t.open=n;t.key=newKey}
    else{
     t.qty-=n
     s.tickets.push({...t,key:newKey,id:t.id+'-'+id,place:e.to,qty:n,open:n,cancelled:0})
    }
   })
   const what=e.selected.map(l=>l.qty+' × '+brief(l)).join(', ')
   log('Traslado a '+tableName(s,e.to)+' · '+what)
   log('Traslado desde '+tableName(s,p)+' · '+what,e.to)
  }else log(({service:'Servicio actualizado',create:'Mesa creada',edit:'Configuración',remove:'Mesa retirada'})[action]+(e.config?.name?' · '+e.config.name:'')+(e.info?' · '+e.info.guests+' personas · '+(s.team.find(w=>w.id===e.info.worker)?.name||'Sin asignar'):''))
 }else if(type==='sale'||type==='staff'){
  const info=s.service?.[p]
  if(type==='sale'&&info&&!e.service)e.service={since:info.since,guests:info.guests,worker:info.worker}
  allocate(s,p,e.lines,(t,n)=>{(t.sold??={})[id]=n})
  log(type==='staff'?'Consumo del personal':'Cobro $'+e.value+(e.discount?' · Descuento $'+e.discount:''))
 }else if(type==='void'){
  const sale=s.log.find(v=>v.id===e.ref)
  if(!sale)return
  for(const t of s.tickets||[]){
   const qty=t.sold?.[e.ref]
   if(!qty)continue
   if(s.paid[sale.place]?.includes(sale.id))t.open+=qty
   else if(t.stage<3){
    t.qty-=qty;t.cancelled=(t.cancelled||0)+qty;t.updated=time;t.reason=e.note
   }
  }
  log('Anulación #'+sale.num+' · '+e.note,sale.place)
 }
}
export function serviceStats(s,from,to){
 const bills=new Map()
 for(const x of s.log){
  if(x.type!=='sale'||x.voided||channels.includes(x.place))continue
  const id=x.bill||x.num||x.id
  if(!bills.has(id))bills.set(id,{id,sales:0,tips:0,last:x})
  const b=bills.get(id)
  b.sales+=x.value;b.tips+=x.tip||0
  if(x.id>b.last.id)b.last=x
 }
 const active=new Set(Object.values(s.bills))
 const closed=[...bills.values()].filter(b=>!active.has(b.id)&&day(b.last.time)>=from&&day(b.last.time)<=to)
 const sum=(rows,fn)=>rows.reduce((n,x)=>n+fn(x),0)
 const known=closed.filter(b=>b.last.service?.guests>0),timed=closed.filter(b=>b.last.service?.since)
 const guests=sum(known,b=>b.last.service.guests),sales=sum(closed,b=>b.sales)
 return {count:closed.length,guests,sales,tips:sum(closed,b=>b.tips),perBill:closed.length?sales/closed.length:null,
  perGuest:guests?sum(known,b=>b.sales)/guests:null,known:known.length,timed:timed.length,
  minutes:timed.length?Math.round(sum(timed,b=>b.last.time-b.last.service.since)/60000/timed.length):null}
}
