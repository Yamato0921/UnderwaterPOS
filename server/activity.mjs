import {initial,apply,total} from '../app/model.js'
import {orderChanges,removals,stages} from '../app/service.js'
import {tableName,states} from '../app/tables.js'
import {price} from '../app/cost.js'
import {measureLabel} from '../app/measures.js'
import {labels} from '../app/staff.js'
import {methodText} from '../app/payments.js'
import {db} from './db.mjs'

// Only retain a coarse, user-agent-reported description. Never record session tokens.
export function deviceLabel(agent=''){
 const os=/Android/i.test(agent)?'Android':/iPhone|iPad/i.test(agent)?'iOS':/Windows/i.test(agent)?'Windows':/Mac OS/i.test(agent)?'macOS':/Linux/i.test(agent)?'Linux':''
 const browser=/Edg\//.test(agent)?'Edge':/Firefox\//.test(agent)?'Firefox':/Chrome\//.test(agent)?'Chromium':/Safari\//.test(agent)?'Safari':''
 return [os,browser].filter(Boolean).join(' · ')||'Sin identificar'
}
const join=(...parts)=>parts.filter(Boolean).join(' · ')
const lines=items=>(items||[]).map(l=>join('Ronda '+(l.roundNo||1),(l.basis?'Parte':l.qty+' ×')+' '+l.name,l.flavor,price(l.price*l.qty)))
const staffName=(s,id)=>s.team.find(w=>w.id===id)?.name
const categories={table:'Mesas',order:'Pedidos',kitchen:'Cocina y barra',sale:'Ventas',void:'Ventas',open:'Caja',close:'Caja',cashMove:'Caja',item:'Catálogo',material:'Inventario',example:'Catálogo',promo:'Catálogo',historical:'Finanzas',supplier:'Compras',purchase:'Compras',expense:'Gastos',revise:'Finanzas',staff:'Personal',shop:'Negocios'}

// Read the state immediately before each operation so subsequent edits cannot
// change a past table name, assigned worker, quantity or preparation stage.
export function describe(s,e){
 const {id,type,time,actor,actorRole,device}=e
 const ref=['void','revise'].includes(type)?s.log.find(x=>x.id===e.ref):null
 const p=e.place||ref?.place
 const worker=e.info?e.info.worker:(ref?.service||e.service||s.service?.[p])?.worker
 const shop=type==='shop'?e.data.id:e.shop||0
 const row={id:'M'+id,time,actor:actor||'Sin identificar',role:actorRole,device,shop,
  shift:type==='open'?id:s.shift||0,category:categories[type]||'Otros',type,
  place:p,table:e.tableName||ref?.tableName||tableName(s,p),worker:staffName(s,worker),
  reason:e.reason||e.discountReason||undefined,details:[]}
 const detail=(...args)=>row.details.push(...args.filter(Boolean))
 switch(type){
  case 'order':{
   const before=s.orders[p]||[]
   const changes=orderChanges(before,e.lines)
   const removed=changes.filter(l=>l.before>l.after)
   row.action=!before.length&&e.lines.length?(e.channel==='qr'?'Abrió pedido QR':'Abrió pedido'):!e.lines.length?'Vació pedido':
    removed.length?removed.length===changes.length?'Retiró productos':'Modificó productos':(e.channel==='qr'?'Agregó ronda QR':'Agregó productos')
   if(e.channel==='qr')detail('Canal · Código QR',e.customerName&&'Cliente · '+e.customerName)
   row.removed=removed.reduce((n,l)=>n+l.before-l.after,0)
   row.removedValue=removed.reduce((n,l)=>n+(l.before-l.after)*l.price,0)
   row.changes=changes
   for(const l of changes)detail(join('Ronda '+l.round,l.name,l.before+' → '+l.after+' ud',price(l.price)+' c/u'))
   for(const c of removals(s,p,e.lines)){
    const ticket=s.tickets.find(t=>t.id===c.id)
    detail(join('Retiro de pedido en preparación',ticket.station,stages[ticket.stage],c.qty+' × '+ticket.label))
   }
   detail('Saldo '+price(total(before))+' → '+price(total(e.lines)))
   break
  }
  case 'table':
   row.action=({create:'Creó mesa',edit:'Editó mesa',remove:'Retiró mesa',transfer:'Trasladó productos',service:'Actualizó servicio'})[e.action]
   if(e.info){
    const old=s.service?.[p]
    row.action=join(!old&&e.info.status===1?'Abrió mesa':'Servicio',states[e.info.status])
    detail('Responsable · '+(staffName(s,old?.worker)||'Sin asignar')+' → '+(row.worker||'Sin asignar'),e.info.guests+' personas',e.info.note)
   }
   if(e.config?.name)detail(join(e.config.name,e.config.zone))
   if(e.to){row.to=e.to;row.destination=tableName(s,e.to);detail('Destino · '+row.destination,...lines(e.selected))}
   break
  case 'kitchen':{
   const tickets=e.action==='send'?e.lines:[s.tickets?.find(t=>t.id===e.ticket)]
   row.action=e.action==='send'?'Envió el pedido a preparar':e.action==='accept'?'Aceptó pedido en preparación':stages[e.stage]
   for(const t of tickets.filter(Boolean))detail(join(t.station,t.qty+' × '+t.label))
   break
  }
  case 'cashMove':
   row.action=e.kind==='deposit'?'Entrada de efectivo a caja':'Retiro de efectivo de caja'
   detail(price(e.value),e.note)
   break
  case 'sale':
   row.action=e.value===0?'Registró cortesía':e.remaining?.length?'Cobró parcialmente':'Cobró y cerró la cuenta'
   detail(join('Recibo #'+(s.count+1),price(e.value),methodText(e)),e.discount&&'Descuento '+price(e.discount),e.tip&&'Propina '+price(e.tip),...lines(e.lines),e.note)
   break
  case 'void':
   row.action='Anuló venta';row.reason=e.note
   detail(join('Recibo #'+(ref?.num||e.reference),price(e.value)),...lines(e.lines));break
  case 'open':
   row.action='Abrió caja';detail('Base '+price(e.value),...(e.staff||[]).map(i=>staffName(s,i)),e.note);break
  case 'close':
   row.action='Cerró caja';detail('Efectivo contado '+price(e.value),'Diferencia '+price(e.diff??0),e.note);break
  case 'staff':
   row.action=labels[e.kind]||e.kind
   detail(join(e.profile?.name||e.name||staffName(s,e.worker),e.day,e.status),e.value!=null&&price(e.value),e.method,...lines(e.lines),e.note);break
  case 'purchase':case 'expense':
   row.action=type==='purchase'?'Registró compra':'Registró gasto'
   detail(join(price(e.value),e.method,e.vendor,e.category,e.invoice),...(e.goods||[]).map(g=>join(g.name,g.qty+' × '+measureLabel(g),price(g.value))),e.note);break
  case 'revise':
   row.action=(e.action==='cancel'?'Anuló ':'Corrigió ')+(ref?.type==='purchase'?'compra':'gasto')
   detail(join('Movimiento #'+e.ref,ref?.vendor,ref?.category),ref&&price(ref.value)+' → '+price(e.patch?.value??0));break
  case 'historical':
   row.action=e.undo?'Revirtió costos históricos':'Completó costos históricos'
   detail(...e.changes.map(c=>join('#'+c.ref,c.name,price(c.unit)+' c/u')));break
  case 'material':case 'item':{
   const m=e.item||e.m,old=e.item?s.items[m.i]:s.ms[m.id]
   row.action=(old?'Editó ':'Creó ')+(e.item?'producto':'ingrediente o material')
   detail(join(m.name,m.variant),old&&old.name!==m.name&&'Antes · '+old.name)
   for(const [key,label] of Object.entries({price:'Precio',stock:'Cantidad en inventario',buy:'Costo de compra',amount:'Cantidad del lote',unit:'Unidad',extra:'Otros costos',loss:'Pérdida o desperdicio (%)',hidden:'Oculto',station:'Preparación'})){
    if((old?.[key]??null)!==(m[key]??null))detail(label+' · '+(old?.[key]??'—')+' → '+(m[key]??'—'))
   }
   if(JSON.stringify(old?.parts)!==JSON.stringify(m.parts))detail('Cambio de receta',...(m.parts||[]).map(l=>join(s.ms[l.id]?.name,l.qty+' '+l.unit)))
   break
  }
  case 'promo':row.action=e.remove?'Desactivó promoción':'Activó promoción';detail(e.rule?.name||s.promos?.find(x=>x.id===e.remove)?.name);break
  case 'supplier':row.action='Creó proveedor';detail(e.vendor.name);break
  case 'example':row.action='Cargó ejemplo de receta';detail(e.item.name);break
  case 'shop':row.action='Configuró negocio';detail(e.data.name);break
 }
 row.action||=type
 return row
}

const operations={'create-user':'Creó usuario','edit-user':'Editó usuario',login:'Inició sesión',logout:'Cerró sesión','login-failed':'Intento de acceso fallido',import:'Importó movimientos'}
function accountRow(a){
 let info={}
 try{info=JSON.parse(a.subject)||{}}catch{}
 return {id:'A'+a.id,time:a.at,actor:a.actor,category:'Accesos',type:a.operation,action:info.action||operations[a.operation],
  role:info.actorRole,device:info.device,shop:info.shop??null,shift:null,
  details:[join(info.username,info.role,info.enabled===false?'Deshabilitado':info.enabled===true?'Habilitado':'',info.changedPassword?'Cambio de contraseña':'',a.operation==='import'&&a.subject)].filter(Boolean)}
}

const root=initial(),history=[]
export function activity(shop){
 for(const {id,payload} of db.prepare('SELECT id,payload FROM events WHERE id>? ORDER BY id').iterate(root.rev)){
  const event={...JSON.parse(payload),id}
  const row=describe(root.shops[event.shop||0],event)
  apply(root,event)
  history.push(row)
 }
 const accounts=db.prepare("SELECT * FROM audit WHERE operation IN ('team','create-user','edit-user','login','logout','login-failed','import')").all().map(accountRow)
 if(shop!=null){
  const rows=[...history,...accounts].filter(x=>x.shop===shop).map(x=>({...x,shop:0}))
  return {shops:[root.shops[shop].name],rows:rows.sort((a,b)=>b.time-a.time)}
 }
 return {shops:root.shops.map(s=>s.name),rows:[...history,...accounts].sort((a,b)=>b.time-a.time||Number(b.id.slice(1))-Number(a.id.slice(1)))}
}
