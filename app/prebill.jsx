import {useState} from 'react'
import {X,Printer,Download} from 'lucide-react'
import {price} from './cost'
import {prebill,prebillPDF} from './prebill.js'
import {saveFile} from './history'
import {discountFor} from './promos'
import {numberOf} from './rounds'

export default function Prebill({s,place,close,charge,waiter,admin,rounds}){
 const [rate,R]=useState(0),[discount,D]=useState(''),[date]=useState(()=>new Date().toLocaleString('es-CO',{timeZone:'America/Bogota'}))
 const [choice,select]=useState('')
 const promo=s.promos?.find(p=>String(p.id)===choice)
 const eligible=s.orders[place].filter(l=>!rounds||rounds.includes(numberOf(l)))
 const reduction=promo?discountFor(promo,eligible):+discount
 const bill=prebill(s,place,rate,reduction,rounds)
 const valid=Number.isSafeInteger(reduction)&&reduction>=0&&bill.net>0&&(!promo||reduction>0)
 return <div className="overlay"><div className="box modal prebill">
 <div className="between"><h2>Precuenta</h2><button aria-label="Cerrar" onClick={close}><X/></button></div>
 <div className="screenOnly">
 {!!s.promos?.length&&<label>Promoción<select value={choice} onChange={e=>{select(e.target.value);D('')}}><option value="">Sin promoción</option>{s.promos.map(p=><option key={p.id} value={p.id} disabled={!discountFor(p,eligible)}>{p.name}</option>)}</select></label>}
 {admin&&!choice&&<label>Descuento sobre el saldo (COP)<input type="number" min="0" max={bill.pending-1} value={discount} placeholder="0" onChange={e=>D(e.target.value)}/></label>}
 <h3>Propina sugerida</h3>
 <div className="cashKeys">{[0,5,10,15,20].map(v=><button key={v} className={v===rate?'chosen':''} onClick={()=>R(v)}>{v?v+' %':'Sin propina'}</button>)}</div>
 </div>
 {!valid?<p>Revisa el descuento. Debe quedar saldo por cobrar.</p>:<>
 <div className="previewBill">
 <h3>{s.name}</h3><small>{s.address}</small><b>PRECUENTA · SIN COBRAR</b>
 <small>{date} · {bill.details}</small><hr/><strong>Detalle por ronda</strong>
 {bill.rows.map(([label,v],i)=>v==null?<h3 key={i}>{label}</h3>:<div className="row" key={i}><span>{label}</span><b>{price(v)}</b></div>)}
 <hr/>{bill.amounts.map(([label,v])=><div className="row" key={label}>{label}<b>{price(v)}</b></div>)}
 <small>La propina es voluntaria. Esta precuenta no acredita pago ni es factura.</small></div>
 <div className="splitbuttons"><button onClick={()=>window.print()}><Printer/>Imprimir</button>
 <button onClick={()=>saveFile(prebillPDF(s.name,s.address,date,bill),'Precuenta-'+place+'.pdf','application/pdf')}><Download/>PDF</button></div>
 {!waiter&&s.shift&&<button className="primary full" onClick={()=>charge({rate,discount,choice,rounds})}>Ir al cobro</button>}</>}
 </div></div>
}
