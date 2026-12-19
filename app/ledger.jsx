import {measureLabel} from './measures'
import {placesFor,tableName} from './tables'
import StockImpact from './stockImpact'
import {periodLog,periodsFor,recent,dateLabel} from './reportDays'
import {ShiftTeam} from './team'
import {useState,useEffect,useMemo} from 'react'
import {Search,SlidersHorizontal,ChevronDown,ChevronRight,ChevronLeft,Download,Printer,X,ReceiptText,ShoppingBasket,Wallet,Undo2,List,Rows3} from 'lucide-react'
import {categoryLabel,bucket,movementName,day,stamp,detail,saleCost} from './finance'
import {price} from './cost'
import {portions,pays,byMethod} from './payments'
import {kinds,state,number,ref,medium,time,label,shift,range,match,stats,sortRows,historyBook,saveFile} from './history'
import {ticket} from './ticket'
import {Outflows} from './panel'
const categories={all:'Todos',sale:'Ventas',tipOut:'Entrega de propinas',purchase:'Compras',expense:'Gastos del negocio',pay:'Pagos al personal',advance:'Adelantos',labor:'Ganado por el personal',staffUse:'Consumos de personal',void:'Anulaciones',close:'Cierres de caja'}
const periods=['Todo el historial','Hoy','Ayer','Esta semana','Este mes','Personalizado']
const defaults={period:periods[0],from:'',to:'',method:'',place:'',status:'',q:'',type:'all',order:'desc',size:25}
const longDate=d=>new Date(d+'T12:00Z').toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Bogota'})
const amount=x=><b className={x===0?'ok':x<0?'bad':'over'}>{x>0?'+':x<0?'−':''}{price(Math.abs(x))}</b>
function item(k,v){return <div key={k} className="row"><span>{k}</span><b>{v}</b></div>}
function Badge({x}){return <span className={'badge '+(x.voided||x.type==='void'||x.diff<0?'red':x.type==='expense'?'orange':x.type==='purchase'||x.diff>0?'blue':'green')}>{state(x)}</span>}
export function Inspect({s,x,pick,show,report}){
 const sales=x.bill?s.log.filter(y=>y.type==='sale'&&y.bill===x.bill).reverse():[]
 const cost=saleCost(x),open=s.bills[x.place]===x.bill&&!!x.bill
 const paid=sales.reduce((a,l)=>a+(l.voided?0:l.value),0),remaining=open?s.orders[x.place].reduce((a,l)=>a+l.qty*l.price,0):0
 useEffect(()=>{const key=e=>{if(e.key==='Escape')pick(null)};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)},[])
 return <div className="overlay auditOverlay" onClick={e=>{if(e.target===e.currentTarget)pick(null)}}><div role="dialog" aria-label="Detalle del movimiento" aria-modal="true" className="auditDrawer">
 <div className="between"><h2>{x.type==='sale'?'Recibo':movementName(x)||kinds[x.type]} {number(x)?ref(number(x)):'· '+ref(x.id)}</h2><button aria-label="Cerrar detalle" onClick={()=>pick(null)}><X/></button></div>
 <p>{dateLabel(x)} · {time(x)} · {shift(x)==='—'?'Fuera de turno':'Turno '+shift(x)}</p>
 {stamp(x)!==day(x.time)&&<small>Registrado el {day(x.time)} a las {time(x)}</small>}
 <div className="between auditSum"><div><Badge x={x}/><h2>{price(x.value)}</h2></div><b>{x.tableName||x.place||x.vendor||label(x)}</b></div>
 {x.note&&item(x.type==='void'?'Motivo':'Cliente o detalle',x.note)}
 {x.reason&&item('Motivo de anulación',x.reason)}
 {x.invoice&&item('Factura',x.invoice)}{x.category&&item('Categoría',categoryLabel(x.category))}
 {x.lines&&<><h3>Productos</h3>{x.lines.map((l,i)=><div className="row" key={i}><span>{l.basis?'Parte · ':''}{l.name} {l.flavor}<small>{l.qty} × {price(l.price)}</small></span><b>{price(l.qty*l.price)}</b></div>)}{!!x.discount&&item(x.discountReason||'Descuento',price(x.discount))}</>}
 {x.goods?.map((l,i)=><div className="row" key={i}><span>{l.name}<small>{l.qty} {measureLabel(l)}</small></span><b>{price(l.value)}</b></div>)}
 {x.type==='sale'?<><h3>Cómo se pagó</h3>{!!x.tip&&<>{item('Propina voluntaria · '+x.tipMethod,price(x.tip))}{item('Total cobrado',price(x.value+x.tip))}</>}{portions(x).map(p=>item(p.method,price(p.value)))}{byMethod(x,'Efectivo')>0&&<>{item('Efectivo recibido',price(x.received))}{item('Cambio',price(x.received-byMethod(x,'Efectivo')))}</>}
 {!x.voided&&<div className="costbox"><b>Ganancia de esta venta</b>{cost==null?<p>Falta el costo de uno o más productos al momento de la venta.</p>:<>{item('Costo de venta',price(cost))}{item('Ganancia bruta',price(x.value-cost))}{item('Ganancia (%)',x.value?((x.value-cost)*100/x.value).toLocaleString('es-CO',{maximumFractionDigits:2})+' %':'—')}</>}</div>}</>:x.type!=='open'&&x.type!=='close'&&item('Medio',medium(x))}
 {sales.length>0&&<><h3>Cuenta {ref(x.bill)} · {x.tableName||x.place}</h3><small>Todos los pagos de la cuenta, incluso fuera del filtro.</small>{sales.map(y=><button className="billLink" key={y.id} disabled={y.id===x.id} onClick={()=>pick(y.id)}><span>{ref(y.num)} · {medium(y)}<small>{y.voided?'Anulada':y.note||time(y)}</small></span><b>{price(y.value)}</b></button>)}
 {item('Pagado',price(paid))}{open&&item('Pendiente',price(remaining))}{item('Total de la cuenta',price(paid+remaining))}</>}
 {x.report&&<>{s.log.some(y=>y.shift===x.shift&&(y.changes?.some(c=>c.id>x.id)||y.costChanges?.some(id=>id>x.id)))&&<p className="warn">Cierre original. Hay movimientos corregidos o anulados después del cierre. Finanzas muestra los valores vigentes.</p>}{report(x.report)}{item('Efectivo contado',price(x.value))}{item('Diferencia',amount(x.diff))}<ShiftTeam s={s} shift={x.shift} read/><Outflows s={s} shift={x.shift}/></>}
 <div className="tools"><button className="primary" onClick={()=>{pick(null);show('receipt',x)}}><Printer/>Ver e imprimir</button>
 {x.type==='sale'&&<button onClick={()=>saveFile(ticket(s,x),'Recibo-'+x.num+'.pdf','application/pdf')}><Download/>Descargar PDF</button>}</div>
 {['expense','purchase'].includes(x.type)&&!x.voided&&!x.payroll&&<div className="tools"><button onClick={()=>{pick(null);show(x.type,{edit:x.id})}}>Corregir</button><button className="danger" onClick={()=>{pick(null);show(x.type,{edit:x.id,cancel:true})}}>Anular {x.type==='purchase'?'compra':'gasto'}</button></div>}
 {x.payroll&&<small>Movimiento vinculado a Personal. No se modifica desde Gastos y compras.</small>}
 {x.costChanges?.map(id=>s.costHistory.find(h=>h.id===id)).map(h=><div className="costbox" key={h.id}><b>{h.undo?'Costo que se devuelve':'Costo histórico'} #{h.id}</b><small>{day(h.time)} · {h.actor} · {h.reason}</small>{h.changes.filter(c=>c.ref===x.id).map(c=><small key={c.index}>{c.name} · {price(c.unit)} por unidad completa</small>)}</div>)}
 {x.changes?.length>0&&<><h3>Historial de cambios</h3>{[...x.changes].reverse().map(c=><div className="costbox" key={c.id}><b>{c.action==='cancel'?'Anulación':'Corrección'} #{c.id}</b><small>{day(c.time)} · {time(c)}</small><p>{c.reason}</p><small>Antes · {c.before.day} · {c.before.method} · {price(c.before.value)}</small><p>{[categoryLabel(c.before.category),c.before.vendor,c.before.invoice,c.before.note].filter(Boolean).join(' · ')}</p><StockImpact impact={c.before.inventory} history/>{c.before.lines.map((l,i)=><small key={i}>{l.qty} {measureLabel(l)} · {l.name} · {price(l.value)}</small>)}</div>)}</>}
 {x.type==='sale'&&!x.voided&&(x.shift===s.shift?<button className="danger" onClick={()=>{pick(null);show('void',x)}}>Anular venta</button>:<small>Turno cerrado. La venta queda protegida.</small>)}
 </div></div>
}
export default function Ledger({s,show,report,csv}){
 const [f,F]=useState(defaults),[page,P]=useState(0),[more,B]=useState(false),[compact,C]=useState(false),[fold,D]=useState({}),[picked,I]=useState(null),[today,T]=useState('')
 useEffect(()=>{const now=()=>T(day(Date.now()));now();const id=setInterval(now,30000);return()=>clearInterval(id)},[])
 const update=o=>{F({...f,...o});P(0);D({})}
 const activePeriod=!s.commercial&&f.period===recent(s)?'Hoy':f.period
 const [from,to]=activePeriod===recent(s)?[s.latest,s.latest]:f.period==='Personalizado'?[f.from,f.to]:range(activePeriod,today||'2000-01-01')
 const invalid=f.period==='Personalizado'&&(!from||!to||from>to)
 const base=useMemo(()=>invalid?[]:periodLog(s,activePeriod).filter(x=>match(x,{...f,from,to})),[s,activePeriod,f,from,to,invalid])
 const rows=useMemo(()=>sortRows(base.filter(x=>f.type==='all'||bucket(x)===f.type||f.type==='void'&&x.voided&&['purchase','expense'].includes(x.type)),f.order),[base,f.type,f.order])
 const counts=stats(base),pages=Math.max(1,Math.ceil(rows.length/f.size)),current=Math.min(page,pages-1),start=current*f.size
 const closures=f.type==='close',grouped=['desc','asc'].includes(f.order)
 const groups=new Map(),daily=new Map()
 for(const x of rows){const k=stamp(x);if(!daily.has(k))daily.set(k,[]);daily.get(k).push(x)}
 for(const x of rows.slice(start,start+Number(f.size))){const k=grouped?stamp(x):'sorted';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}
 const select=(name,opts,title)=><select aria-label={title} value={name==='period'?activePeriod:f[name]} onChange={e=>update({[name]:e.target.value})}>{opts.map(o=>{const [k,v]=Array.isArray(o)?o:[o,o];return <option value={k} key={k}>{v}</option>})}</select>
 const pickedRow=s.log.find(x=>x.id===picked)
 return <div className="ledger">
 <div className="between auditHead"><div className="tools">{select('period',periodsFor(s,periods),'Periodo')}{f.period==='Personalizado'&&<><input type="date" aria-label="Desde" max={to||today} value={from} onChange={e=>update({from:e.target.value})}/><input type="date" aria-label="Hasta" min={from} max={today} value={to} onChange={e=>update({to:e.target.value})}/></>}</div><div className="tools"><button disabled={!rows.length} onClick={()=>csv(rows)}>CSV</button><button disabled={!rows.length} className="primary" onClick={()=>saveFile(historyBook(rows),'Historial-'+(today||'ventas')+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}><Download/>Exportar Excel</button></div></div>
 {invalid&&<p className="warn">Elige un rango válido de fechas.</p>}
 <div className="stats">{['sale','purchase','expense','void'].map((k,i)=>{const Icon=[ReceiptText,ShoppingBasket,Wallet,Undo2][i];return <button className={'box metric tone'+i} key={k} onClick={()=>update({type:k})}><span className="between">{categories[k]}<i><Icon/></i></span><strong>{price(counts[k][0])}</strong><small>{counts[k][1]} {counts[k][1]===1?'registro':'registros'}</small></button>})}</div>
 <div className="cats">{Object.entries(categories).map(([k,v])=><button key={k} className={f.type===k?'chosen':''} onClick={()=>update({type:k})}>{v}</button>)}</div>
 <div className="auditBar"><div className="search"><Search/><input placeholder="Recibo, producto, cliente o motivo…" aria-label="Buscar en historial" value={f.q} onChange={e=>update({q:e.target.value})}/></div><button onClick={()=>B(!more)} className={more||f.place||f.status||f.method?'chosen':''}><SlidersHorizontal/>Filtros</button>{select('order',[['desc','Más recientes'],['asc','Más antiguos'],['max','Mayor valor'],['min','Menor valor']],'Ordenar')}
 <button onClick={()=>C(!compact)}>{compact?<List/>:<Rows3/>}{compact?'Detallada':'Compacta'}</button>
 <button onClick={()=>{update(defaults);B(false)}}>Limpiar</button></div>
 {more&&<div className="tools">
 {select('method',[['','Todos los medios'],...pays,'Mixto','Efectivo de caja','Efectivo externo'],'Forma de pago')}
 {select('place',[['','Todas las mesas'],...new Set([...placesFor(s).map(p=>tableName(s,p)),...s.log.map(x=>x.tableName||x.place).filter(Boolean)])],'Mesa')}
 {select('status',[['','Todos los estados'],...new Set(s.log.map(state))],'Estado')}</div>}
 <div className="between auditLegend"><small>{rows.length} movimientos · Hora de Colombia{f.method?' · Valor completo de cada operación':''}</small>{select('size',[10,25,50,100].map(v=>[v,v+' por página']),'Registros por página')}</div>
 {!rows.length&&<div className="box empty"><i><ReceiptText/></i><h3>{s.log.length?'Sin coincidencias':'Aún no hay movimientos'}</h3><p>{s.log.length?'Prueba otro intervalo o limpia los filtros.':'Las ventas, compras, gastos y cierres aparecerán aquí.'}</p></div>}
 {[...groups].map(([k,items])=>{
 const [money,n]=grouped?stats(daily.get(k)).sale:[0,0]
 return <div className="box dayGroup" key={k}>
 {grouped&&<button className="dayTitle" aria-expanded={!fold[k]} onClick={()=>D({...fold,[k]:!fold[k]})}>{fold[k]?<ChevronRight/>:<ChevronDown/>}<span>{longDate(k)}</span><small>{daily.get(k).length} mov.{n?' · '+n+(n===1?' venta · ':' ventas · ')+price(money):''}</small></button>}
 {!fold[k]&&<><div className="auditRow labels">{(closures?['Fecha y hora','Turno','Ventas','Esperado','Contado','Diferencia']:['Hora','Recibo','Concepto','Medio','Valor','Estado']).map(n=><span key={n}>{n}</span>)}</div>
 {items.map(x=><button key={x.id} className={compact?"auditRow dense":"auditRow"} onClick={()=>I(x.id)}><span>{time(x)}{(!grouped||closures||x.calendarDay!==stamp(x))&&<small>{x.calendarDay}</small>}</span>
 {closures?<><span>Turno {shift(x)}</span><span data-h="Ventas">{price(x.report.sales)}</span><span data-h="Esperado">{price(x.report.expected)}</span><b data-h="Contado">{price(x.value)}</b><span data-h="Diferencia">{amount(x.diff)}</span></>:<>
 <span>{number(x)?ref(number(x)):['expense','purchase'].includes(x.type)?ref(x.id):'—'}</span><span><b>{label(x)}</b>{!compact&&<small>{movementName(x)||kinds[x.type]}{x.bill?' · Cuenta '+ref(x.bill):''} · {x.lines?.map(l=>l.qty+' × '+l.name).join(', ')||x.invoice||x.note||x.vendor||'Turno '+shift(x)}</small>}</span>
 <span data-h="Pago">{x.method==='Mixto'?'Mixto':medium(x)}</span><b data-h="Valor">{price(x.value)}</b><span><Badge x={x}/></span></>}<ChevronRight/></button>)}</>}
 </div>})}
 {pages>1&&<div className="tools paging"><button disabled={!current} onClick={()=>P(current-1)}><ChevronLeft/>Anterior</button>{current+1} de {pages}<button disabled={current+1===pages} onClick={()=>P(current+1)}>Siguiente<ChevronRight/></button></div>}
 {pickedRow&&<Inspect key={picked} s={s} x={pickedRow} pick={I} show={show} report={report}/>}
 </div>
}
