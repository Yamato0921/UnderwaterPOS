import {useEffect,useState} from 'react'
import {RefreshCw,ShieldCheck,X} from 'lucide-react'
import {day} from './finance'
import {normalize} from './sales'
import {price} from './cost'

const dateTime=new Intl.DateTimeFormat('es-CO',{dateStyle:'short',timeStyle:'medium',timeZone:'America/Bogota'})
const date=t=>Number.isFinite(t)?dateTime.format(t):'Fecha sin registrar'
const unique=xs=>[...new Set(xs.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'))
const initial={shop:'',actor:'',category:'',table:'',shift:'',from:'',to:'',text:'',cuts:false}
export default function Activity({api,close}){
 const [data,D]=useState({rows:[],shops:[]}),[error,E]=useState(''),[busy,B]=useState(true)
 const [f,F]=useState(initial),[limit,L]=useState(50)
 async function load(){
  B(true);E('')
  try{D(await api('activity'))}catch(e){E(e.message)}finally{B(false)}
 }
 useEffect(()=>{load()},[])
 const update=patch=>{F({...f,...patch});L(50)}
 const all=data.rows
 const scoped=all.filter(x=>f.shop===''||String(x.shop)===f.shop)
 const shifts=scoped.filter(x=>x.type==='open')
 const tables=unique(scoped.flatMap(x=>[x.table,x.destination]))
 const query=normalize(f.text)
 const rows=scoped.filter(x=>{
  if(f.shift!==''&&String(x.shift)!==f.shift||f.cuts&&!x.removed||f.actor&&f.actor!==x.actor||f.category&&f.category!==x.category)return false
  if(f.table&&x.table!==f.table&&x.destination!==f.table)return false
  const d=Number.isFinite(x.time)?day(x.time):''
  if(f.from&&d<f.from||f.to&&d>f.to)return false
  return !query||normalize([x.action,x.category,x.actor,x.role,x.table,x.worker,x.destination,x.reason,x.device,x.id,...x.details].join(' ')).includes(query)
 })
 const units=rows.reduce((v,x)=>v+(x.removed||0),0)
 const removed=rows.reduce((v,x)=>v+(x.removedValue||0),0)
 const select=(key,label,empty,options)=><label>{label}<select value={f[key]} onChange={e=>update({[key]:e.target.value})}>
  <option value="">{empty}</option>{options.map(v=><option key={v}>{v}</option>)}
 </select></label>
 return <div className="overlay activityOverlay" onKeyDown={e=>{if(e.key==='Escape')close()}}>
  <section className="box activityWindow" role="dialog" aria-modal="true" aria-label="Historial de actividad">
   <div className="between activityTitle"><h2><ShieldCheck/>Historial de actividad</h2><div className="tools">
    <button disabled={busy} onClick={load}><RefreshCw/>Actualizar</button>
    <button aria-label="Cerrar historial de actividad" onClick={close}><X/></button></div></div>
   <div className="activityBody">
    <details className="fold"><summary>Filtrar por turno, usuario, mesa o fecha · {Object.entries(f).filter(([key,v])=>key!=="cuts"&&v).length} activos</summary><div className="activityFields">
     <label>Negocio<select value={f.shop} onChange={e=>update({shop:e.target.value,shift:'',table:''})}>
      <option value="">Todos y accesos</option>{data.shops.map((name,i)=><option key={i} value={i}>{name}</option>)}
     </select></label>
     <label>Turno<select value={f.shift} onChange={e=>update({shift:e.target.value,from:'',to:''})}>
      <option value="">Todos</option><option value="0">Fuera de turno</option>
      {shifts.map(x=><option key={x.id} value={x.shift}>#{x.shift} · {date(x.time)} · {scoped.some(y=>y.shift===x.shift&&y.type==='close')?'Cerrado':'Abierto'}</option>)}
     </select></label>
     {select('actor','Usuario','Todos',unique(all.map(x=>x.actor)))}
     {select('table','Mesa o tipo de pedido','Todos',tables)}
     {select('category','Área','Todas',unique(all.map(x=>x.category)))}
     <label>Desde<input type="date" value={f.from} max={f.to||undefined} onChange={e=>update({from:e.target.value})}/></label>
     <label>Hasta<input type="date" value={f.to} min={f.from||undefined} onChange={e=>update({to:e.target.value})}/></label>
     </div></details><div className="activitySearch"><label>Buscar<input placeholder="Producto, motivo, responsable…" value={f.text} onChange={e=>update({text:e.target.value})}/></label>
    </div>
    <div className="tools activityTools">
     <button className={f.cuts?'chosen':''} aria-pressed={f.cuts} onClick={()=>update({cuts:!f.cuts})}>Solo retiros de productos</button>
     <button disabled={!shifts.length} onClick={()=>{F({...initial,shop:f.shop,shift:String(shifts[0].shift),cuts:true});L(50)}}>Productos retirados en el último turno</button>
     <button onClick={()=>{F(initial);L(50)}}>Limpiar filtros</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {busy&&<p role="status">Actualizando movimientos…</p>}
    <div className="activityTotals"><span>Movimientos <b>{rows.length}</b></span><span>Unidades retiradas <b>{units}</b></span><span>Valor retirado <b>{price(removed)}</b></span></div>
    <p>Hora de Colombia. Los retiros incluyen correcciones y reemplazos. Su valor corresponde al precio de venta antes de descuentos y no implica una pérdida de caja.</p>
    {!busy&&!rows.length&&<p>No hay movimientos para estos filtros.</p>}
    {rows.slice(0,limit).map(x=><details key={x.id} className={'activityRow'+(x.removed?' activityCut':'')}>
     <summary>
      <span>{date(x.time)}<small>{x.shop==null?'Acceso general':data.shops[x.shop]} · {x.shift?'Turno #'+x.shift:x.shift===0?'Fuera de turno':'Usuarios'}</small></span>
      <span>{x.actor}<small>{x.role||'Cargo sin registrar'}</small></span>
      <span>{x.action}{x.table?' · '+x.table:''}<small>{x.worker?'Responsable · '+x.worker+' · ':''}{x.details[0]}</small>
       {!!x.removed&&<strong>{x.removed} {x.removed===1?'unidad retirada':'unidades retiradas'} · {price(x.removedValue)} · {x.reason||'Sin motivo registrado'}</strong>}
      </span>
     </summary>
     <div className="activityDetail">
      <small>{x.id} · {x.category} · {x.device||'Dispositivo sin registrar'}</small>
      {x.details.map((v,i)=><div key={i}>{v}</div>)}
      {x.reason&&<div>Motivo · {x.reason}</div>}
     </div>
    </details>)}
    {limit<rows.length&&<button className="full" onClick={()=>L(limit+50)}>Ver más movimientos</button>}
   </div>
  </section>
 </div>
}
