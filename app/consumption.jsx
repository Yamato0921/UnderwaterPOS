import {useState} from 'react'
import {price,costing,lineCost} from './cost'
import {outcomes,tariffs,productLine,quote,prepare,unpaid,outcome,sum} from './staff'
import {X,Plus} from 'lucide-react'

export function Consumption({s,action,place,save,busy,close}){
 const old=action.kind==='resolve'?action.record:null
 const atSale=action.kind==='consume'
 const [person,W]=useState(action.id||0),[cart,C]=useState([]),[item,I]=useState(''),[qty,Q]=useState('1'),[flavor,F]=useState('')
 const [result,R]=useState(old?'':'pending'),[tariff,T]=useState(old?.tariff||'retail'),[percent,P]=useState(old?.percent||''),[error,E]=useState('')
 const lines=old?old.lines:atSale?(s.orders[place]||[]).map(l=>({...l,cost:lineCost(l,s)})):cart.map(l=>productLine(s,l))
 const {cost,retail,amount}=quote(lines,tariff,+percent)
 const due=unpaid(s,person),gift=result==='gift',debit=result==='deduct',charge=gift?0:amount
 function add(){
 if(item===''||!Number.isInteger(+qty)||+qty<1||+qty>9999)return E('Elige un producto y una cantidad entera de 1 a 9999.')
 C([...cart,{i:+item,qty:+qty,flavor:flavor.trim()}]);I('');Q('1');F('');E('')
 }
 function submit(e){
 e.preventDefault()
 const f=new FormData(e.currentTarget)
 if(item!=='')return E('Pulsa Agregar para incluir el producto seleccionado.')
 const a={type:'staff',kind:old?'resolve':'consume',worker:person,tariff:gift?'retail':tariff,percent:+percent,result,note:f.get('note'),confirmed:f.has('confirmed'),...(old?{ref:old.id}:atSale?{place}:{lines:cart})}
 try{prepare(s,a);save(a,()=>close(atSale))}catch(err){E(err.message)}
 }
 return <div className="overlay hr"><form className="box modal wide" onSubmit={submit} onChange={()=>E('')}>
 <div className="between"><h2>{old?'Resolver consumo #'+old.id:'Consumo de trabajador'}</h2><button type="button" aria-label="Cerrar" onClick={()=>close()}><X/></button></div>
 {old?<p>{old.name} · {old.day} · Inventario ya registrado</p>:<label>Trabajador<select required value={person||''} onChange={e=>W(+e.target.value)}><option value="">Seleccionar</option>{s.team.filter(w=>w.active).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
 {!old&&!atSale&&<small>Registra solo productos que aún no hayan salido del inventario. Para un consumo anterior, usa Resolver en su registro.</small>}
 {atSale?<p>{place} · Se usará todo el pedido. Registra los consumos en una cuenta aparte.</p>:!old&&<>
 <label>Producto<select value={item} onChange={e=>I(e.target.value)}><option value="">Seleccionar producto</option>{s.items.filter(p=>!p.hidden).map(p=><option key={p.i} value={p.i}>{[p.name,p.variant,price(p.price)].filter(Boolean).join(' · ')}</option>)}</select></label>
 <div className="duo"><label>Cantidad<input type="number" min="1" max="9999" value={qty} onChange={e=>Q(e.target.value)}/></label><label>Sabor o detalle<input value={flavor} maxLength={60} onChange={e=>F(e.target.value)}/></label></div>
 <button type="button" onClick={add}><Plus/>Agregar producto</button></>}
 {lines.map((l,i)=><div className="between" key={i}><span>{l.qty} × {l.name} {l.flavor}</span><b>{price(l.qty*l.price)}</b>{!old&&!atSale&&<button type="button" aria-label={'Quitar '+l.name} onClick={()=>C(cart.filter((_,j)=>j!==i))}><X/></button>}</div>)}
 <label>¿Cómo queda el consumo?<select required value={result} onChange={e=>R(e.target.value)}>
 {old?<option value="">Elige una opción</option>:<option value="pending">Dejar pendiente</option>}
 <option value="gift">Cortesía · Se lo regalé</option><option value="deduct">Descontar ahora del sueldo</option><option value="previous">Ya lo desconté · Solo registrar</option><option value="paid">Pagado aparte · Solo registrar</option></select></label>
 {!gift&&<label>Precio para el trabajador<select value={tariff} onChange={e=>T(e.target.value)}>{Object.entries(tariffs).map(([k,v])=><option key={k} value={k} disabled={k==='cost'&&cost==null}>{v}</option>)}</select></label>}
 {!gift&&tariff==='discount'&&<label>Descuento (%)<input type="number" min="0.01" max="99.99" step="0.01" required value={percent} onChange={e=>P(e.target.value)}/></label>}
 {!!lines.length&&<div className="costbox"><div className="row">Precio de venta<b>{price(retail)}</b></div><div className="row">Costo del negocio<b>{cost==null?'Sin configurar':price(cost)}</b></div>
 <div className="row">{gift?'A cargo del trabajador':'Valor del consumo'}<b>{charge==null?'—':price(charge)}</b></div>
 {debit&&<><div className="row">Saldo actual<b>{price(due)}</b></div><div className="row">Saldo después<b>{price(due-charge)}</b></div></>}</div>}
 {lines.length>0&&cost==null&&<small>Falta configurar el costo de algún producto. No se puede cobrar al precio de costo y la ganancia quedará pendiente.</small>}
 {debit?<label key={[person,charge,tariff,JSON.stringify(lines)].join('-')}><input type="checkbox" required name="confirmed"/> Confirmo que el trabajador autorizó este descuento y que no lo apliqué antes.</label>:<small>{result==='pending'?'Podrás resolverlo después en Adelantos y consumos. ':''}No cambia el saldo del trabajador. No se registra una entrada de dinero.</small>}
 <label>Nota o referencia<input name="note" maxLength="180" placeholder="Opcional"/></label>
 {error&&<p role="alert" className="warn">{error}</p>}
 <button className="primary full" disabled={busy||!lines.length||!person||!result}>{debit?'Confirmar descuento':gift?'Guardar cortesía':old?'Resolver consumo':'Registrar consumo'}</button>
 </form></div>
}
export function Uses({entries,show,id,Events}){
 const [filter,G]=useState('')
 const rows=entries.filter(x=>['consume','advance','tip','resolve'].includes(x.kind))
 const uses=rows.filter(x=>x.kind==='consume')
 const pending=uses.filter(x=>outcome(x)==='pending')
 return <><div className="tools"><button className="primary" onClick={()=>show('direct',id)}>Registrar consumo</button><button onClick={()=>show('advance',id)}>Dar adelanto</button><button onClick={()=>show('tip',id)}>Registrar propina</button></div>
 <div className="box"><div className="row">Pendientes · {pending.length}<b>{price(sum(pending,x=>x.charge??x.value))}</b></div><div className="row">Descontado en estas fechas<b>{price(sum(entries,x=>x.deduction||0))}</b></div><div className="row">Cortesías a precio de venta<b>{price(sum(uses.filter(x=>outcome(x)==='gift')))}</b></div>
 <label>Estado del consumo<select value={filter} onChange={e=>G(e.target.value)}><option value="">Todos los movimientos</option>{Object.entries(outcomes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>
 <Events rows={filter?uses.filter(x=>outcome(x)===filter):rows} show={show}/></>
}
