import {useEffect,useState} from 'react'
import {ChefHat,LayoutGrid,ChartColumn,History,Tag,Clock,Send,Check} from 'lucide-react'
import {stages,stations,unsent,serviceStats} from './service'
import {promoKinds} from './promos'
import {tableName,channels} from './tables'
import {day} from './finance'
import {price} from './cost'
import {title} from './sales'
import {total} from './model'
import Floor from './floor'

const date=time=>new Date(time).toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bogota'})
const minutes=(time,now)=>Math.max(0,Math.floor((now-time)/60000))
export function SendOrder({s,place,save,busy}){
 const count=unsent(s,place).reduce((n,l)=>n+l.qty,0)
 return <button className="sendOrder" disabled={!count||busy} onClick={()=>save({type:'kitchen',action:'send',place})}>{count?<><Send/>Enviar a preparar · {count}</>:<><Check/>Pedido enviado</>}</button>
}
export default function Operations(props){
 const {s,admin,save,busy,refresh}=props
 const [view,V]=useState(props.initialView||0),[now,N]=useState(Date.now)
 const active=(s.tickets||[]).filter(t=>t.qty&&t.stage<3)
 const stale=Object.entries(s.service||{}).filter(([p,t])=>t.since&&s.orders[p]?.length&&minutes(t.since,now)>=90)
 useEffect(()=>{
  const timer=setInterval(()=>N(Date.now()),15000)
  return ()=>clearInterval(timer)
 },[])
 useEffect(()=>{
  if(view>1)return
  const timer=setInterval(refresh,5000)
  return ()=>clearInterval(timer)
 },[view,refresh])
 const tabs=[[LayoutGrid,'Mesas'],[ChefHat,'Cocina y barra · '+active.length],[Tag,'Promociones'],[History,'Actividad'],[ChartColumn,'Servicio']]
 return <>
 <label className="opsSelect">Ver<select value={view} onChange={e=>V(+e.target.value)}>{tabs.map(([,label],i)=>i<2||admin?<option key={i} value={i}>{label}</option>:null)}</select></label><div className="salesTabs opsTabs">{tabs.map(([Icon,label],i)=>i<2||admin?<button key={i} aria-pressed={view===i} onClick={()=>V(i)}><Icon/>{label}</button>:null)}</div>
 {view===0&&<>{!!stale.length&&<div className="opsAlert">Revisar mesas abiertas hace 90 min o más · {stale.map(([p])=>tableName(s,p)).join(', ')}</div>}<Floor {...props}/></>}
 {view===1&&<Kitchen {...{s,save,busy,now,active}}/>}
 {admin&&view===2&&<Promos {...{s,save,busy}}/>}
 {admin&&view===3&&<Activity s={s}/>}
 {admin&&view===4&&<Stats s={s} now={now}/>}
 </>
}
function Kitchen({s,save,busy,now,active}){
 const [area,A]=useState('Todas')
 const matches=t=>area==='Todas'||t.station===area
 const recent=(s.tickets||[]).filter(t=>matches(t)&&(t.stage===3||t.cancelled)&&now-t.updated<3600000).reverse()
 return <>
 <div className="between floorBar"><div className="tools" aria-label="Estación">{['Todas',...stations].map(k=><button key={k} aria-pressed={area===k} onClick={()=>A(k)} className={area===k?'chosen':''}>{k}</button>)}</div><small>Actualización cada 5 segundos</small></div>
 {recent.filter(t=>t.cancelled).map(t=><div className="opsAlert" key={t.id}>Retirado · {tableName(s,t.place)} · {t.cancelled} × {t.label} · {t.reason}</div>)}
 <div className="kitchenBoard">{stages.slice(0,3).map((stage,i)=>{
  const list=active.filter(t=>matches(t)&&t.stage===i)
  return <section key={stage} className={'lane lane'+i}><div className="between"><h3>{stage}</h3><b>{list.length}</b></div>
   {list.map(t=><article className={'box kitchenCard'+(minutes(t.time,now)>=20?' delayedTicket':'')} key={t.id}>
    <div className="between"><b>{tableName(s,t.place)}</b><span>{t.station}</span></div>
    <strong>{t.qty} × {t.label}</strong>
    {t.note&&<p>Observación · {t.note}</p>}
    {t.pendingAccept&&<small>Pendiente de aceptación</small>}
    {minutes(t.time,now)>=20&&<small className="ticketDelay">Revisar demora</small>}
    <small>#{t.batch} · {t.actor} · {date(t.time)}</small>
    <div className="between"><span><Clock/> {minutes(t.time,now)} min</span>
    <button className="primary" disabled={busy} onClick={()=>save(t.pendingAccept?{type:'kitchen',action:'accept',ticket:t.id}:{type:'kitchen',action:'next',ticket:t.id,stage:i})}>{t.pendingAccept?'Aceptar':['Preparar','Marcar listo','Entregar'][i]}</button></div>
   </article>)}
   {!list.length&&<p>Sin productos en esta etapa.</p>}</section>
 })}</div>
 <details className="saleSettings"><summary>Entregas de la última hora</summary>{recent.filter(t=>t.stage===3&&t.qty).map(t=><p key={t.id}>{date(t.updated)} · {tableName(s,t.place)} · {t.qty} × {t.label} · {t.by}</p>)}</details>
 </>
}
function Promos({s,save,busy}){
 const [kind,K]=useState('percent'),[timed,T]=useState(false)
 const products=s.items.filter(p=>!p.hidden&&p.price>0)
 const all=kind==='percent'||kind==='loyal'
 function submit(e){
  e.preventDefault()
  const form=e.currentTarget,f=Object.fromEntries(new FormData(form))
  save({type:'promo',...f,kind,item:f.item===''?null:+f.item,other:+f.other,value:+f.value||0},()=>{form.reset();K('percent');T(false)})
 }
 const options=products.map(p=><option value={p.i} key={p.i}>{title(p)} · {price(p.price)}</option>)
 return <div className="two"><form className="box" onSubmit={submit}>
 <h3>Nueva promoción</h3>
 <label>Nombre<input required maxLength="55" name="name" placeholder="Ej. Happy hour de granizados"/></label>
 <label>Tipo<select value={kind} onChange={e=>K(e.target.value)}>{Object.entries(promoKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>Producto<select name="item" key={kind}>{all&&<option value="">Toda la cuenta</option>}{options}</select></label>
 {kind==='combo'&&<label>Segundo producto<select name="other">{options}</select></label>}
 {kind!=='pair'&&<label>{kind==='combo'?'Precio del combo (COP)':'Descuento (%)'}<input type="number" min="1" required max={kind==='combo'?999999999:99} name="value"/></label>}
 {!all&&<p>El precio especial aplica a las unidades completas. Los extras se cobran aparte.</p>}
 <label><input type="checkbox" checked={timed} onChange={e=>T(e.target.checked)}/> Limitar por horario diario · Colombia</label>
 {timed&&<div className="duo"><label>Desde<input type="time" name="start" required/></label><label>Hasta<input type="time" name="end" required/></label></div>}
 <button className="primary full" disabled={busy}>Activar promoción</button></form>
 <div className="box"><h3>Promociones disponibles</h3><p>Elige una por cobro. El 2 × 1 descuenta las unidades de menor precio del producto elegido. El horario se valida al confirmar.</p>
 {(s.promos||[]).map(p=><div className="row" key={p.id}><span><b>{p.name}</b><small>{promoKinds[p.kind]} · {p.item===null?'Toda la cuenta':title(s.items[p.item])}{p.kind==='combo'?' + '+title(s.items[p.other])+' · '+price(p.value):p.value?' · '+p.value+' %':''}</small><small>{p.start?p.start+' – '+p.end:'Todo el día'}</small></span><button disabled={busy} onClick={()=>confirm('¿Desactivar '+p.name+'?')&&save({type:'promo',remove:p.id})}>Desactivar</button></div>)}
 {!s.promos?.length&&<p>Aún no hay promociones.</p>}</div></div>
}
function Activity({s}){
 const [place,P]=useState(''),[limit,L]=useState(40)
 const rows=(s.trail||[]).filter(x=>!place||x.place===place)
 return <div className="box"><div className="between floorBar"><h3>Historial de pedidos</h3><select aria-label="Filtrar mesa" value={place} onChange={e=>{P(e.target.value);L(40)}}><option value="">Todas las mesas</option>{[...new Set((s.trail||[]).map(x=>x.place))].map(p=><option key={p} value={p}>{tableName(s,p)}</option>)}</select></div>
 {rows.slice(0,limit).map(x=><div key={x.id+x.place} className="row"><span><b>{x.name}</b> · {x.label}{x.reason&&<small>Motivo · {x.reason}</small>}<small>#{x.id} · {date(x.time)} · {x.actor||'Registro anterior'}</small></span></div>)}
 {rows.length>limit&&<button onClick={()=>L(limit+40)}>Ver más</button>}{!rows.length&&<p>Sin movimientos.</p>}</div>
}
function Stats({s,now}){
 const today=day(now),[from,F]=useState(today),[to,T]=useState(today)
 const r=serviceStats(s,from,to),open=Object.entries(s.orders).filter(([p,ls])=>!channels.includes(p)&&ls.length)
 const money=v=>v==null?'Sin datos':price(Math.round(v))
 return <><div className="duo"><label>Desde<input type="date" max={to} value={from} onChange={e=>F(e.target.value)}/></label><label>Hasta<input type="date" min={from} max={today} value={to} onChange={e=>T(e.target.value)}/></label></div>
 {from&&to&&from<=to?<><p>Cuentas de mesa terminadas según la fecha del último pago en Colombia. Los pagos parciales se agrupan por cuenta.</p>
 <div className="stats">{[['Mesas atendidas',r.count],['Personas registradas',r.guests],['Consumo neto',money(r.sales)],['Propinas',money(r.tips)],['Promedio por mesa',money(r.perBill)],['Promedio por persona',money(r.perGuest)],['Ocupación media',r.minutes==null?'Sin datos':r.minutes+' min']].map(([name,value])=><div className="box metric" key={name}>{name}<strong>{value}</strong></div>)}</div>
 <p>El promedio por persona usa {r.known} cuentas con personas registradas. La duración usa {r.timed} cuentas con hora de apertura.</p></>:<p>Revisa las fechas.</p>}
 <div className="floorSummary"><div><small>Mesas con pedido ahora</small><strong>{open.length}</strong></div><div><small>Por cobrar ahora</small><strong>{price(open.reduce((a,[,ls])=>a+total(ls),0))}</strong></div></div></>
}
