import {useState} from 'react'
import {Minus,Plus,Pencil,Printer,Trash2} from 'lucide-react'
import {stages} from './service'
import {nextRound,roundTime} from './rounds'
import {price} from './cost'
import {configuredLine,combine} from './sales'
import {tableName} from './tables'

export function OrderCorrection({s,place,change,busy,close,accept}){
 const [reason,setReason]=useState('')
 const {next,removed,cuts,reductions}=change
 const title=!next.length&&!removed?'Vaciar pedido':removed?'Borrar producto':'Corregir pedido'
 const amount=next.reduce((v,l)=>v+l.price*l.qty,0)
 const tickets=cuts.map(c=>({...s.tickets.find(t=>t.id===c.id),qty:c.qty}))
 return <div className="overlay"><form className="box modal orderCorrection" role="dialog" aria-modal="true" aria-label={title}
  onKeyDown={e=>{if(e.key==='Escape'&&!busy)close()}}
  onSubmit={e=>{e.preventDefault();if(!busy)accept(reason.trim())}}>
  <h2>{title} · {tableName(s,place)}</h2>
  <p>Se retirará del pedido pendiente</p>
  {reductions.map((l,i)=><div className="row" key={i}><span>Ronda {l.round} · {l.before-l.after} × {l.name}</span><b>{price((l.before-l.after)*l.price)}</b></div>)}
  {!!tickets.length&&<div className="pendingCosts"><b>Productos enviados a preparación</b>
   {tickets.map(t=><p key={t.id}>{t.qty} × {t.label} · {t.station} · {stages[t.stage]}</p>)}
   </div>}
   <div className="row"><b>Saldo después del cambio</b><b>{price(amount)}</b></div>
   {!!s.paid[place]?.length&&<small>Los pagos confirmados se conservan en Historial.</small>}
   <label>Motivo del cambio (opcional)<input maxLength={180} placeholder="Ej. Producto duplicado" value={reason} onChange={e=>setReason(e.target.value)}/></label>
   <small>Se registrará el cambio con tu usuario en Historial de actividad.</small>
  <div className="roundActions"><button type="button" disabled={busy} onClick={close}>Cancelar</button>
   <button className="removeLine" type="submit" disabled={busy}>{next.length&&!removed?'Guardar cambio':title}</button>
  </div>
 </form></div>
}

export function RoundPrint({s,obj,close}){
 const {g,place}=obj
 return <div className="overlay"><div className="box modal">
  <h2>{s.name}</h2><h3>{tableName(s,place)} · Ronda {g.n}</h3>
  <p>{g.status} · {roundTime(g.time)} · Detalle de consumo</p>
  {g.settled.map((l,i)=><div className="row" key={i}><span>{l.basis?'Parte':l.qty+' ×'} {l.name} {l.flavor}</span><b>{price(l.price*l.qty)}</b></div>)}
  <div className="row"><span>Subtotal antes de descuentos</span><b>{price(g.gross)}</b></div>
  <p>Pagos, descuentos y propinas en {g.receipts.map(x=>'recibo #'+x.num).join(', ')}.</p>
  <button className="primary full" onClick={()=>window.print()}>Imprimir / PDF</button><button className="full" onClick={close}>Cerrar</button>
 </div></div>
}

export function copyRound(s,g){
 return g.products.reduce((lines,l)=>{
  const p=s.items[l.i]
  if(!p?.price||p.hidden)throw Error(l.name+' ya no está disponible.')
  return combine(lines,configuredLine(s,l.i,l.qty,l.flavor,l.extras,l.note))
 },[])
}

export default function RoundCart({s,groups,active,activate,show,adjust,locked,waiter,busy,chosen,select}){
 const next=nextRound(groups)
 function repeat(g){
  try{show('round',{source:g.n,lines:copyRound(s,g)})}catch(e){alert(e.message)}
 }
 const canPay=!waiter&&!!s.shift
 const pay=ns=>show('pay',{rounds:ns})
 return <div className="roundCart">
  <div className="roundTools">
   <div className="between"><b>{groups.length} {groups.length===1?'ronda':'rondas'}</b>
   {!locked&&<button disabled={busy||active===next} onClick={()=>activate(next)}>+ Nueva ronda</button>}</div>
   {!locked&&<small>Los productos se agregarán a la ronda {active}.</small>}
  </div>
  {groups.map(g=><section className={'roundBlock '+(!g.amount?'settled':g.n===active?'target':'')} key={g.n}>
   <details open={!!g.amount}>
    <summary><b>Ronda {g.n}</b> <small>{roundTime(g.time)}</small><strong>{price(g.gross)}</strong>
     <span>{g.status}{g.amount&&g.settled.length?' · Saldo '+price(g.amount):''}</span></summary>
    {g.open.map(({l,index:i})=><article key={i}>
     <div className="between"><b>{l.basis?'Saldo · ':''}{l.name}</b><b>{price(l.price*l.qty)}</b></div>
     <small>{l.flavor&&l.flavor+' · '}{l.qty} × {price(l.price)}</small>
     {!locked&&<div className="step lineTools"><button aria-label="Restar unidad" onClick={()=>adjust(i,l.qty-1)}><Minus/></button>{l.qty}<button aria-label="Sumar unidad" onClick={()=>adjust(i,l.qty+1)}><Plus/></button><button className="customBtn" onClick={()=>show('custom',{p:s.items[l.i],index:i})}><Pencil/>Editar</button>
      <button className="removeLine" aria-label={'Borrar '+l.name+' '+(l.flavor||'')+' de ronda '+g.n} disabled={busy} onClick={()=>adjust(i,0)}><Trash2/>Borrar</button></div>}
    </article>)}
    {g.settled.map((l,i)=><div key={i} className="roundPaid"><b>{l.part?'Parte':l.qty+' ×'} {l.name} {l.flavor}</b><small>Pagado · {price(l.price*l.qty)} antes de descuentos</small></div>)}
    <div className="roundActions">
     {!locked&&!!g.amount&&<button disabled={busy} onClick={()=>activate(g.n)}>+ Agregar</button>}
     {!locked&&!!g.products.length&&<button disabled={busy} onClick={()=>repeat(g)}>Repetir ronda</button>}
     {!!g.amount&&<button onClick={()=>show('prebill',{rounds:[g.n]})}><Printer/>Precuenta</button>}
     {g.receipts.map(x=><button key={x.id} onClick={()=>show('receipt',x)}><Printer/>Recibo #{x.num}</button>)}
     {!g.amount&&<button onClick={()=>show('roundPrint',{g,place:g.receipts[0].place})}><Printer/>Solo ronda {g.n}</button>}
    </div>
   </details>
   {canPay&&!!g.amount&&<div className="roundChoice"><label><input type="checkbox" aria-label={'Seleccionar ronda '+g.n} checked={chosen.includes(g.n)} onChange={e=>select(e.target.checked?[...chosen,g.n]:chosen.filter(n=>n!==g.n))}/>Seleccionar</label>
   <button disabled={busy} onClick={()=>pay([g.n])}>Pagar ronda {g.n}</button></div>}
  </section>)}
 </div>
}
