import {divide} from './payments.js'

export const channels=['Mostrador','Para llevar']
export const states=['Disponible','Ocupada','En preparación','Cuenta solicitada','Pago parcial','Atención requerida','Reservada']
export const tableName=(s,p)=>s.tables?.[p]?.name||p
export const zoneName=(s,p)=>channels.includes(p)?'Pedidos':s.tables?.[p]?.zone||'Salón'
export const workers=s=>(s.servers||s.team).filter(w=>w.active)
export function placesFor(s){
 const ids=Array.from({length:s.lastTable||16},(_,i)=>'Mesa '+(i+1))
 return [...channels,...ids.filter(p=>s.orders[p]?.length||s.kind<2&&!s.tables?.[p]?.hidden)
 .sort((a,b)=>(s.tables?.[a]?.rank||+a.slice(5))-(s.tables?.[b]?.rank||+b.slice(5)))]
}
export function statusOf(s,p){
 const state=s.service?.[p]?.status
 if([3,5].includes(state))return state
 if(s.paid[p]?.length)return 4
 if(s.tickets?.some(t=>t.open&&t.place===p&&t.stage<3))return 2
 return state||(s.orders[p]?.length?1:0)
}
const clean=v=>String(v||'').trim().slice(0,40)
const check=(ok,text)=>{if(!ok)throw Error(text)}
export function tableAction(s,a,admin){
 const {action,place:p,to}=a,places=placesFor(s)
 const available=places.includes(p)
 const occupied=!!s.orders[p]?.length
 const data={type:'table',action,place:p}
 if(action==='create'||action==='edit'||action==='remove'){
  check(admin&&s.kind<2&&(action==='create'||available&&!channels.includes(p)),'Solo administración puede configurar las mesas.')
  if(action==='create')data.place='Mesa '+((s.lastTable||16)+1)
  if(action==='remove'){
   check(!statusOf(s,p)&&!occupied,'Libera la mesa antes de retirarla.')
   return {...data,config:{hidden:true}}
  }
  const name=clean(a.name),zone=clean(a.zone)||'Salón'
  check(name&&!places.some(k=>k!==data.place&&tableName(s,k).toLowerCase()===name.toLowerCase()),'Usa un nombre de mesa único.')
  check(Number.isInteger(a.rank)&&a.rank>0&&a.rank<=99999,'Revisa la posición.')
  return {...data,config:{name,zone,rank:a.rank}}
 }
 check(available,'Mesa no disponible.')
 if(action==='service'){
  check([0,1,2,3,5,6].includes(a.status)&&(!occupied&&!s.paid[p]?.length||![0,6].includes(a.status)),'Termina el pedido antes de liberar o reservar.')
  check(!a.worker||workers(s).some(w=>w.id===a.worker),'Elige un mesero activo.')
  check(Number.isInteger(a.guests)&&a.guests>=0&&a.guests<=999,'Revisa la cantidad de personas.')
  return {...data,info:{status:a.status,worker:a.worker||0,guests:a.guests,note:clean(a.note)}}
 }
 check(action==='transfer'&&occupied&&places.includes(to)&&to!==p&&statusOf(s,to)!==6,'Revisa el destino del traslado.')
 check(!s.paid[p]?.length&&!s.paid[to]?.length,'Termina las cuentas con pagos parciales antes de trasladar.')
 check(Array.isArray(a.qty)&&a.qty.length===s.orders[p].length,'Actualiza el pedido.')
 const {selected,remaining}=divide(s.orders[p],a.qty)
 check(selected.length,'Elige qué productos trasladar.')
 const target=s.orders[to]||[]
 if(target.length){
  const last=Math.max(...target.map(l=>l.roundNo||1))
  const ids=[...new Set(selected.map(l=>l.roundNo||1))].sort((a,b)=>a-b)
  const moved=selected.map(l=>({...l,roundNo:last+1+ids.indexOf(l.roundNo||1),roundAt:l.roundAt||s.service?.[p]?.since}))
  return {...data,to,selected,remaining,moved}
 }
 return {...data,to,selected,remaining}
}
export function applyTable(s,e){
 const p=e.place
 s.service??={}
 if(e.config){
  s.tables??={}
  s.tables[p]=e.config
  if(e.action==='create')s.lastTable=(s.lastTable||16)+1
 }else if(e.info){
  if(!e.info.status)delete s.service[p]
  else s.service[p]={...e.info,since:e.info.status===6?null:s.service[p]?.since||e.time}
 }else{
  const {to,selected,remaining}=e
  const src=s.service[p],dest=s.service[to]
  s.orders[p]=remaining
  s.orders[to]=[...(s.orders[to]||[]),...(e.moved||selected)]
  s.service[to]={...(dest||src),since:dest?.since||src?.since||e.time,status:1,
   guests:(dest?.guests||0)+(remaining.length?0:src?.guests||0)}
  if(!remaining.length)delete s.service[p]
 }
}
export function trackOrder(s,p,time){
 s.service??={}
 if(!s.orders[p]?.length){delete s.service[p];return}
 const old=s.service[p]
 if(!old?.since)s.service[p]={...old,since:time,status:1}
}
