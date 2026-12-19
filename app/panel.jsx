import {Hint} from './help'
import {periodLog,periodsFor,recent,dateLabel,reportPeriod} from './reportDays'
import {pays,netMethod,methodText} from './payments'
import {useState,useEffect} from 'react'
import {Plus,Download,Truck,ShoppingBasket,Receipt,TrendingUp,Wallet,ArrowRight} from 'lucide-react'
import {day,stamp,valid,bucket,buckets,movementName,totals,inventory,detail,unknownCost,missingItems} from './finance'
import {price} from './cost'
import Historical from './historical.jsx'
import ProfitPanel from './profitPanel'
import {exportBook} from './excel'
const flows=[['expense','Gastos del negocio'],['purchase','Inversión en inventario'],['pay','Pagos al personal'],['advance','Adelantos']]
const signedPrice=v=>v<0?'−'+price(-v):price(Math.abs(v))
export function Outflows({s,shift}){
const rows=s.log.filter(x=>!x.voided&&x.shift===shift&&['expense','purchase'].includes(x.type))
return rows.length?<div className="outflows"><hr/><h3>Salidas del turno</h3>{s.log.some(x=>x.shift===shift&&x.changes?.length)&&<small>Valores vigentes tras correcciones. El cierre original conserva sus cifras.</small>}{rows.map(x=><div className="row" key={x.id}><span>{movementName(x)} · {detail(x)}<small>{methodText(x)||'Efectivo'}</small></span><b>{price(x.value)}</b></div>)}</div>:null}
export default function Panel({s,cash,show,save,busy}){
 const [products,setProducts]=useState(false)
 const [choice,P]=useState(''),[today,setDay]=useState(()=>day(Date.now())),[from,F]=useState(''),[to,T]=useState(''),[filter,G]=useState(''),[query,Q]=useState(''),[vendors,V]=useState(false),[limit,L]=useState(30)
 useEffect(()=>{const update=()=>setDay(day(Date.now()));update();const id=setInterval(update,30000);return ()=>clearInterval(id)},[])
 const options=periodsFor(s,['Hoy','Ayer','Semana','Mes','Personalizado'])
 const period=options.includes(choice)?choice:!choice&&s.commercial&&s.latest&&(s.shift||s.log.some(x=>x.type==='close'&&x.calendarDay===today&&x.businessDay===s.latest))?recent(s):'Hoy'
 const yesterday=day(Date.parse(today+'T12:00Z')-86400000)
 const monday=day(Date.parse(today+'T12:00Z')-((new Date(today).getUTCDay()+6)%7)*86400000)
 const start=period===recent(s)?s.latest:period==='Ayer'?yesterday:period==='Hoy'?today:period==='Semana'?monday:period==='Mes'?today.slice(0,8)+'01':from,end=period==='Personalizado'?to:period==='Ayer'?yesterday:reportPeriod(s,period,today)
 const rows=periodLog(s,period).filter(x=>valid(x)&&stamp(x)>=start&&stamp(x)<=end),r=totals(rows),stock=inventory(s)
 const pendingCosts=rows.filter(unknownCost)
 const currentDay=s.commercial&&s.shift?s.latest:today
 r.activeWorkers=currentDay>=start&&currentDay<=end&&!(period===recent(s)&&!s.shift)?Object.keys(s.onDuty||{}).length:0
 const filtered=rows.filter(x=>(!filter||bucket(x)===filter)&&[movementName(x),detail(x),methodText(x)].join(' ').toLowerCase().includes(query.toLowerCase()))
 const directory=[...new Set([...(s.suppliers||[]).map(v=>v.name),...s.log.filter(x=>x.type==='purchase'&&x.vendor).map(x=>x.vendor)])]
 const cats=new Map()
 rows.filter(x=>bucket(x)==='expense').forEach(x=>{const c=x.category||x.note||'Otros';cats.set(c,(cats.get(c)||0)+x.value)})
 return <div className="finance">
 <div className="toolbar"><div className="tools">{options.map(t=><button key={t} className={period===t?'chosen':''} onClick={()=>{P(t);F(from||start);T(to||end)}}>{t}</button>)}</div>
 <div className="tools"><button onClick={()=>V(!vendors)}><Truck/>Proveedores</button><button disabled={!start||!end||start>end} onClick={()=>exportBook(s.name,start,end,rows,r)}><Download/>Excel</button></div></div>

 {vendors&&<div className="box directory"><div className="between"><h3>Proveedores</h3><button onClick={()=>show('supplier')}><Plus/>Nuevo</button></div>{directory.map(v=><div key={v} className="row"><span>{v}<small>{s.suppliers?.find(a=>a.name===v)?.contact}</small></span><b>{price(rows.filter(x=>x.type==='purchase'&&x.vendor===v).reduce((a,x)=>a+x.value,0))}</b></div>)}<p>Compras por proveedor durante el periodo seleccionado.</p></div>}
 {period==='Personalizado'?<div className="duo"><label>Desde<input type="date" value={from} max={to} onChange={e=>F(e.target.value)}/></label><label>Hasta<input type="date" value={to} max={today} min={from} onChange={e=>T(e.target.value)}/></label></div>:<small>{start} — {end} · Hora de Colombia</small>}
 {!start||!end||start>end?<p>Selecciona un intervalo válido.</p>:<>
 <div className="stats overview">{[
 ['¿Cuánto vendí?',r.sales,TrendingUp,'Ventas con descuentos aplicados'],
 ['¿Cuánto gasté?',r.outflow,ShoppingBasket,'Gastos, compras y pagos al personal'],
 ['¿Cuánto gané?',r.provisional,Receipt,r.missing?'Ganancia estimada · Faltan costos':r.activeWorkers?'Ganancia estimada · Hay turnos abiertos':'Ganancia estimada'],
 ['¿Cuánto hay en caja?',cash,Wallet,'Efectivo esperado del turno actual']
 ].map(([label,value,Icon,note],i)=><div className={'box metric tone'+i} key={label}><div className="between"><span>{label}{i>=2&&<Hint name={i===2?"profit":"cash"} label={label}/>}</span><i><Icon/></i></div><strong className={value<0?'negative':''}>{value==null?i===3?'Caja cerrada':'Pendiente':signedPrice(value)}</strong><small className={i===2&&(r.missing||r.activeWorkers)?'caution':''}>{note}</small></div>)}</div>
 <details className="box productReport" onToggle={e=>setProducts(e.currentTarget.open)}>
  <summary>¿Cuánto gano por producto? · {start} — {end}</summary>
  {products&&<ProfitPanel s={s} show={show} entries={rows} period={start+'_'+end}/>}
 </details>
 {save&&<Historical s={s} save={save} busy={busy}/>}
 <div className="two">
 <div className="box moneyBreak"><h3>¿En qué salió el dinero?</h3>
 {flows.map(([k,label],i)=><div className={'tone'+i} key={k}>
 <div className="row">{label}<b>{price(r[k])}</b></div>
 <div className="track"><div style={{width:(r.outflow?r[k]/r.outflow*100:0)+'%'}}/></div></div>)}
 <div className="row moneyTotal">Total de pagos y gastos<b>{price(r.outflow)}</b></div>
 <div className="row">Ventas menos pagos y gastos<b>{signedPrice(r.net)}</b></div>
 <small>Las compras aumentan el inventario. El costo se reconoce cuando vendes o registras un consumo.</small></div>
 <div className="box moneyBreak"><h3>Cómo se calcula la ganancia</h3>
 {[
 ['Ventas netas',r.sales],['Costo de lo vendido',-r.cost],
 ['Gastos del negocio',-r.expense],['Costo de personal',-r.personnel],
 ['Consumos del personal',-r.staffCost],['Recuperado por consumos',r.recovered]
 ].map(([name,v])=><div className="row" key={name}>{name}<b>{v==null?'Incompleto':signedPrice(v)}</b></div>)}
 <div className="row moneyTotal">Ganancia estimada<b>{signedPrice(r.provisional)}</b></div>
 {!!r.missing&&<details className="pendingCosts"><summary>Movimientos sin costo completo ({r.missing})</summary>
 <p>Solo se descontaron los costos conocidos. La ganancia puede ser menor. Cambiar el costo en Productos no modifica movimientos anteriores.</p>
 {pendingCosts.map(x=><div key={x.id} className="row"><span>{movementName(x)} #{x.id} · {stamp(x)}<small>{missingItems(x)}</small></span></div>)}</details>}
 {!!r.activeWorkers&&<small>Turnos abiertos que aún faltan por descontar · {r.activeWorkers}. Finalízalos en Personal.</small>}
 {!r.missing&&!r.activeWorkers&&<small>{r.sales?'Ganancia estimada sobre las ventas · '+(100*r.provisional/r.sales).toFixed(1)+' %':'Sin ventas en este período.'}</small>}
 <small>Incluye el trabajo registrado aunque siga pendiente de pago. El efectivo disponible se consulta en Caja.</small></div>
 </div>
 <div className="box moneyBreak"><h3>Personal del período</h3>
 <div className="two"><div>
 <div className="row">Ganado por el personal<b>{price(r.labor)}</b></div>
 <div className="row">Pagos a personal sin registrar<b>{price(r.manual)}</b></div>
 <div className="row moneyTotal">Costo de personal<b>{price(r.personnel)}</b></div></div>
 <div>
 <div className="row">Pagos al personal<b>{price(r.pay)}</b></div>
 <div className="row">Adelantos<b>{price(r.advance)}</b></div>
 <div className="row moneyTotal">Entregado al personal<b>{price(r.settled)}</b></div></div></div>
 <small>El costo corresponde al trabajo registrado. El dinero entregado puede cubrir otros períodos. Los pagos a personal sin registrar se incluyen en ambos totales y se descuentan una sola vez de la ganancia.</small></div>
 <div className="two"><div className="box"><h3>Inventario actual</h3><h2>{price(stock.value)}</h2><small>Costo de los ingredientes, materiales y productos sin receta con cantidades registradas. Se excluyen las recetas, {stock.untracked} artículos sin control y {stock.missing} sin costo.</small></div><div className="box"><h3>Gastos del negocio por categoría</h3>{!cats.size&&<p>Sin gastos del negocio en este período.</p>}{[...cats].sort((a,b)=>b[1]-a[1]).map(([c,n])=><div key={c} className="row">{c}<b>{price(n)}</b></div>)}</div></div>
 <div className="box"><h3>Propinas del período</h3><div className="row">Recibidas<b>{price(r.tips.collected)}</b></div><div className="row">Entregadas<b>{price(r.tips.distributed)}</b></div><small>Separadas de ventas y ganancia. Consulta el saldo en Personal.</small><h3>Ventas por medio de pago</h3><div className="medios">{pays.map(m=><div key={m} className="row">{m}<b>{price(rows.reduce((a,x)=>x.type==='sale'?a+netMethod(x,m):a,0))}</b></div>)}</div></div>
 <div className="box"><div className="between"><h3>Movimientos · {filtered.length}</h3><select aria-label="Tipo de movimiento" value={filter} onChange={e=>G(e.target.value)}><option value="">Todos</option>{Object.entries(buckets).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></div>
 <input placeholder="Buscar producto, proveedor o concepto..." value={query} onChange={e=>Q(e.target.value)}/>
 {!filtered.length&&<p>No hay movimientos para esta selección.</p>}
 {filtered.slice(0,limit).map(x=><button className="record" key={x.id} onClick={()=>show('receipt',x)}><span>{movementName(x)} · {detail(x)}<small>{dateLabel(x)} · {methodText(x)||'Efectivo'} · {x.shift?'Turno '+x.shift:'Fuera de turno'}</small></span><b>{x.staffUse&&x.staffCost==null?'Sin costo registrado':signedPrice(x.type==='sale'?x.value:-x.value)}</b><ArrowRight/></button>)}{filtered.length>limit&&<button onClick={()=>L(limit+30)}>Ver más</button>}</div>
 </>}</div>}
