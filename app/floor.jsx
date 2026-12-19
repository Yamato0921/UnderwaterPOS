import {useEffect,useState} from 'react'
import {Clock,Users,Plus,SlidersHorizontal,ArrowRight,RefreshCw,X} from 'lucide-react'
import {channels,states,tableName,zoneName,placesFor,statusOf,workers} from './tables'
import {total} from './model'
import {price} from './cost'

import {currentRounds} from './rounds'
export default function Floor({s,admin,choose,save,sync,busy}){
 const [search,find]=useState('')
 const [zone,Z]=useState(''),[status,F]=useState(''),[edit,E]=useState(''),[now,N]=useState(Date.now)
 useEffect(()=>{const id=setInterval(()=>N(Date.now()),30000);return ()=>clearInterval(id)},[])
 const places=placesFor(s),zones=[...new Set(places.map(p=>zoneName(s,p)))]
 const normalize=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const visible=places.filter(p=>normalize(tableName(s,p)+' '+zoneName(s,p)).includes(normalize(search.trim()))&&(!zones.includes(zone)||zoneName(s,p)===zone)&&(!status||statusOf(s,p)===+status))
 const tables=places.slice(2),free=tables.filter(p=>!statusOf(s,p)).length
 const balance=p=>total(s.orders[p]||[])
 return <>
 <div className="floorSummary"><div><small>Por cobrar · Todos los pedidos</small><strong>{price(places.reduce((n,p)=>n+balance(p),0))}</strong></div>
 <div><small>Pedidos abiertos</small><strong>{places.filter(p=>balance(p)>0).length}</strong></div>
 {tables.length>0&&<div><small>Mesas libres</small><strong>{free} de {tables.length}</strong></div>}</div>
 <div className="between floorBar"><div className="tools">
 <input type="search" className="tableSearch" aria-label="Buscar mesa o pedido" placeholder="Buscar mesa o pedido" value={search} onChange={e=>find(e.target.value)}/><select aria-label="Zona" value={zones.includes(zone)?zone:''} onChange={e=>Z(e.target.value)}><option value="">Todas las zonas</option>{zones.map(z=><option key={z}>{z}</option>)}</select>
 <select aria-label="Estado" value={status} onChange={e=>F(e.target.value)}><option value="">Todos los estados</option>{states.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></div>
 <div className="tools"><button onClick={sync}><RefreshCw/>Actualizar</button>{admin&&s.kind<2&&<button className="primary" onClick={()=>E('new')}><Plus/>Nueva mesa</button>}</div></div>
 <div className="floorResults"><small>{visible.length} de {places.length} mesas y pedidos</small>{(search||zone||status)&&<button onClick={()=>{find('');Z('');F('')}}>Limpiar filtros</button>}</div>
 <div className="floorGrid">{visible.map(p=>{
 const t=s.service?.[p]||{},state=statusOf(s,p),person=(s.servers||s.team).find(w=>w.id===t.worker)
 const minutes=Math.max(0,Math.floor((now-t.since)/60000))
 const count=currentRounds(s,p).length
 return <div key={p} className={'station st'+state}>
 <button className="stationMain" onClick={()=>{if(state!==6||confirm('¿Abrir la reserva de '+tableName(s,p)+'?'))choose(p)}}>
 <span className="between"><small>{zoneName(s,p)}</small><span className="stationBadge">{states[state]}</span></span>
 <span className="between"><strong>{tableName(s,p)}</strong>{!!balance(p)&&<b>{price(balance(p))}</b>}</span>
 <span className="stationMeta">{t.since&&<><Clock/>{minutes<60?minutes+' min':Math.floor(minutes/60)+' h '+minutes%60+' min'}</>}{!!t.guests&&<><Users/>{t.guests}</>}{person?.name||(!state?'Sin pedido':'')}</span>
 {!!count&&<small>{count} {count===1?'ronda':'rondas'}</small>}
 {t.note&&<small>{t.note}</small>}{state!==4&&!!s.paid[p]?.length&&<small>Pago parcial</small>}
 </button><div className="between"><button onClick={()=>E(p)}><SlidersHorizontal/>Gestionar</button><button onClick={()=>state===6?E(p):choose(p)}>{state===6?'Reserva':balance(p)?'Ver pedido':'Abrir'}<ArrowRight/></button></div>
 </div>})}</div>
 {!visible.length&&<p>No hay pedidos o mesas con estos filtros.</p>}
 {edit&&<Manage key={edit} {...{s,admin,busy,save,choose}} p={edit} close={()=>E('')}/>}
 </>
}

function Manage({s,p,admin,busy,save,choose,close}){
 const t=s.service?.[p]||{},config=s.tables?.[p]||{},lines=s.orders[p]||[],fresh=p==='new'
 const [action,A]=useState(fresh?'create':'service'),[to,T]=useState(''),[qty,Q]=useState(lines.map(l=>l.qty))
 const [status,F]=useState(t.status||1)
 const send=(data,next=close)=>save({type:'table',place:p,...data},next)
 function submit(e){
  e.preventDefault()
  const f=Object.fromEntries(new FormData(e.currentTarget))
  if(action==='transfer'){
   if(!confirm('¿Trasladar la selección a '+tableName(s,to)+(s.orders[to]?.length?' y unir los pedidos':'')+'?'))return
   return send({action,to,qty})
  }
  if(action==='service')return send({action,status,guests:+f.guests,worker:+f.worker,note:f.note},()=>{close();if(status===1&&!lines.length)choose(p)})
  send({action,name:f.name,zone:f.zone,rank:+f.rank})
 }
 return <div className="overlay"><form className="box modal" onSubmit={submit}>
 <div className="between"><h2>{fresh?'Nueva mesa':tableName(s,p)}</h2><button type="button" onClick={close} aria-label="Cerrar"><X/></button></div>
 {!fresh&&<div className="tools">{[['service','Servicio'],['transfer','Mover o unir'],['edit','Configurar']].map(([k,label])=>
 (k==='edit'?admin&&!channels.includes(p)&&s.kind<2:k==='transfer'?!!lines.length:true)&&<button type="button" key={k} className={action===k?'chosen':''} onClick={()=>A(k)}>{label}</button>)}</div>}
 {action==='service'?<>
 <label>Estado<select value={status} onChange={e=>F(+e.target.value)}>{states.map((v,i)=>i!==4&&(!lines.length||![0,6].includes(i))&&<option key={v} value={i}>{v}</option>)}</select></label>
 <label>Personas<input name="guests" type="number" min="0" max="999" defaultValue={t.guests||''}/></label>
 <label>Mesero<select name="worker" defaultValue={t.worker||0}><option value="0">Sin asignar</option>{workers(s).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
 <label>Nombre o nota de reserva<input name="note" maxLength="40" defaultValue={t.note}/></label>
 </>:action==='transfer'?<>
 {s.paid[p]?.length?<p>Termina los pagos parciales antes de trasladar esta cuenta.</p>:<>
 <label>Destino<select required value={to} onChange={e=>T(e.target.value)}><option value="">Seleccionar</option>{placesFor(s).filter(k=>k!==p&&statusOf(s,k)!==6&&!s.paid[k]?.length).map(k=><option key={k} value={k}>{tableName(s,k)} · {s.orders[k]?.length?'Unir pedidos':states[statusOf(s,k)]}</option>)}</select></label>
 <p>Indica cuántas unidades mover. El resto seguirá aquí.</p>
 {lines.map((l,i)=><label key={i}>Ronda {l.roundNo||1} · {l.name} {l.flavor} · de {l.qty}<input type="number" required min="0" max={l.qty} value={qty[i]} onChange={e=>Q(qty.map((n,j)=>j===i?+e.target.value:n))}/></label>)}</>}
 </>:<>
 <label>Nombre<input name="name" required maxLength="40" defaultValue={fresh?'Mesa '+((s.lastTable||16)+1):tableName(s,p)}/></label>
 <label>Zona<input name="zone" list="roomZones" maxLength="40" defaultValue={config.zone||'Salón'}/></label><datalist id="roomZones">{[...new Set(['Salón','Terraza','Barra','VIP',...Object.values(s.tables||{}).map(x=>x.zone).filter(Boolean)])].map(z=><option key={z}>{z}</option>)}</datalist>
 <label>Orden de aparición<input type="number" name="rank" required min="1" max="99999" defaultValue={fresh?(s.lastTable||16)+1:config.rank||+p.slice(5)}/></label>
 {!fresh&&!statusOf(s,p)&&<button type="button" className="danger" onClick={()=>confirm('¿Retirar esta mesa libre del salón?')&&send({action:'remove'})}>Retirar mesa</button>}</>}
 <button className="primary full" disabled={busy||action==='transfer'&&(!to||!qty.some(Boolean))}>{action==='transfer'?'Confirmar traslado':action==='create'?'Crear mesa':'Guardar'}</button>
 </form></div>
}
