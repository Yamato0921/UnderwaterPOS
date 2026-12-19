import {useState} from 'react'
import {pendingGroups,previewCosts,exampleCosts as example} from './historical.js'
import {stamp,movementName,totals} from './finance.js'
import {price} from './cost.js'


export default function Historical({s,save,busy}){
 const [values,V]=useState({}),[skip,S]=useState({}),[demo,D]=useState(false),[reason,R]=useState(''),[message,M]=useState('')
 const groups=pendingGroups(s.log),history=s.costHistory||[]
 const last=history.find(h=>!h.undo&&!h.reversed)
 if(!groups.length&&!history.length)return null
 const value=g=>demo?example[g.name]??'':values[g.key]??''
 const changes=groups.flatMap(g=>value(g)===''?[]:g.rows.filter(r=>demo||!skip[r.id]).map(({x,index})=>({ref:x.id,index,unit:Number(value(g))})))
 let preview,error
 if(changes.length)try{preview=previewCosts(s,changes)}catch(e){error=e.message}
 const current=preview&&totals(s.log).provisional
 function submit(){
  if(!confirm('¿Aplicar el cambio de '+price(preview.delta)+' en la ganancia de '+preview.count+' movimientos?'))return
  save({type:'historical',reason,changes},()=>{V({});S({});R('');M('Ajuste guardado. Consulta el detalle en el historial de costos.')})
 }
 function undo(){
  const why=prompt('Motivo para deshacer el ajuste #'+last.id)
  if(why?.trim())save({type:'historical',reason:why,undo:last.id},()=>M('Ajuste deshecho.'))
 }
 return <details className="box historical">
  <summary>Costos de ventas y consumos anteriores · {new Set(groups.flatMap(g=>g.rows.map(r=>r.x.id))).size} movimientos pendientes</summary>
  {message&&<p role="status">{message}</p>}
  {!!groups.length&&<>
   <div className="tools"><b>Todo el historial</b><button className={demo?'chosen':''} onClick={()=>{D(!demo);M('')}}>{demo?'Salir de la simulación':'Simular con costos de ejemplo'}</button></div>
   {demo&&<p className="pendingCosts">Prueba con costos de ejemplo. No se guardan cambios. Solo se incluyen productos con ejemplo disponible.</p>}
   <p>Indica el costo pendiente por unidad completa en pesos. Abre cada producto para revisar fechas y quitar productos del cálculo. Las fracciones se calculan según la parte cobrada.</p>
   <div className="costGroups">{groups.map(g=><div key={g.key}>
    <details><summary>{g.name} · {g.rows.length} registros</summary>
    {g.rows.map(({x,index,l,id})=><label key={id}><input type="checkbox" disabled={demo} checked={demo||!skip[id]} onChange={()=>S({...skip,[id]:!skip[id]})}/>
     {stamp(x)} · {movementName(x)} #{x.id} · {l.name} {l.flavor} × {l.qty}{l.basis?' · '+(100*l.price/l.basis).toFixed(2)+' %':''}{l.partialCost?' · Ya incluido por unidad '+price(l.partialCost):''}</label>)}</details>
    <input aria-label={'Costo de '+g.name} type="number" min="0.01" step="0.01" placeholder="Costo unitario" disabled={demo} value={value(g)} onChange={e=>V({...values,[g.key]:e.target.value})}/>
   </div>)}</div>
   {error&&<p role="alert">{error}</p>}
   {preview&&<div className="costbox" aria-live="polite"><b>{demo?'Simulación':'Vista previa'} · Ganancia estimada de todo el historial</b>
    <div className="row"><span>Actual</span><b>{price(current)}</b></div>
    <div className="row"><span>Con estos costos</span><b>{price(current+preview.delta)}</b></div>
    <div className="row"><span>Cambio</span><b>{price(preview.delta)}</b></div>
    <p>{preview.count} movimientos afectados · {preview.completed} quedarían completos</p>
    <small>Se conservan los cierres originales, el efectivo, los pagos al personal, el inventario y el catálogo.</small></div>}
   {!demo&&<div className="tools"><input aria-label="De dónde sale el costo" placeholder="De dónde sale el costo o motivo" maxLength={160} value={reason} onChange={e=>R(e.target.value)}/>
   <button className="primary" disabled={busy||!reason.trim()||!preview} onClick={submit}>Aplicar costos</button></div>}
  </>}
  {!!history.length&&<details><summary>Historial de costos · {history.length}</summary>
   {history.map(h=><details key={h.id}><summary>#{h.id} · {stamp(h)} · {h.actor} · {h.undo?'Se deshizo el cambio #'+h.undo:h.reversed?'Se deshizo en #'+h.reversed:'Ajuste'}</summary>
   <p>{h.reason}</p>{h.changes.map(c=><small key={c.ref+'-'+c.index}>#{c.ref} · {c.name} · {price(c.unit)} por unidad</small>)}
   {last===h&&!demo&&<button disabled={busy} onClick={undo}>Deshacer ajuste</button>}</details>)}
  </details>}
 </details>
}
