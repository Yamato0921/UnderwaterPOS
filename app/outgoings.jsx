import {measureLabel} from './measures'
import {periodLog,periodsFor,recent,dateLabel} from './reportDays'
import {useState,useEffect} from 'react'
import {Search,Download,Repeat2,ChevronRight,Wallet,ShoppingBasket,Receipt,Truck,SlidersHorizontal} from 'lucide-react'
import {categoryLabel,movementName,stamp,day} from './finance'
import {range,medium,ref,time,historyBook,saveFile} from './history'
import {outgoing,selectRows,spending,paidVia,methodTotals} from './spendingMath.js'
import {price} from './cost'
import {Inspect} from './ledger'
const defaults={period:'Este mes',type:'',method:'',category:'',vendor:'',q:'',from:'',to:''}
export default function Outgoings({s,show}){
 const [f,F]=useState(defaults),[today,T]=useState(()=>day(Date.now())),[more,M]=useState(false),[pick,I]=useState(null),[limit,L]=useState(20)
 useEffect(()=>{const timer=setInterval(()=>T(day(Date.now())),30000);return()=>clearInterval(timer)},[])
 const update=o=>{F({...f,...o});L(20)}
 const activePeriod=!s.commercial&&f.period===recent(s)?'Hoy':f.period
 const [from,to]=activePeriod===recent(s)?[s.latest,s.latest]:f.period==='Personalizado'?[f.from,f.to]:range(activePeriod,today)
 const invalid=f.period==='Personalizado'&&(!from||!to||to<from)
 const all=s.log.filter(outgoing),periodRows=invalid?[]:selectRows(periodLog(s,activePeriod),{...f,from,to,method:''}),rows=periodRows.filter(x=>!f.method||paidVia(x)===f.method),r=spending(rows)
 const list=fn=>[...new Set(all.map(fn).filter(Boolean))].sort()
 const select=(k,title,values)=><select aria-label={title} value={f[k]} onChange={e=>update({[k]:e.target.value})}><option value="">{title}</option>{values.map(v=><option key={v} value={v}>{k==='category'?categoryLabel(v):v}</option>)}</select>
 const chosen=all.find(x=>x.id===pick)
 return <div className="ledger spending">
 <div className="between auditHead"><div className="tools">
 <select aria-label="Periodo de salidas" value={activePeriod} onChange={e=>update({period:e.target.value,from:from||today,to:to||today})}>{periodsFor(s,['Hoy','Ayer','Esta semana','Este mes','Todo el historial','Personalizado']).map(p=><option key={p}>{p}</option>)}</select>
 {f.period==='Personalizado'&&<><input type="date" aria-label="Desde" value={from} max={to} onChange={e=>update({from:e.target.value})}/><input type="date" aria-label="Hasta" value={to} min={from} max={today} onChange={e=>update({to:e.target.value})}/></>}
 </div><div className="tools"><button onClick={()=>show('supplier')}><Truck/>Nuevo proveedor</button><button disabled={!rows.length} onClick={()=>saveFile(historyBook(rows),'Gastos-y-compras-'+today+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}><Download/>Excel</button></div></div>
 {invalid&&<p className="warn">Revisa el intervalo de fechas.</p>}
 <div className="stats flowStats">{[['Total de pagos y gastos',r.total,Wallet,'Pagos registrados'],['Compras',r.purchase,ShoppingBasket,'Productos, ingredientes y materiales'],['Gastos del negocio',r.expense,Receipt,'Servicios, arriendo y otros'],['Pagos al personal',r.pay,Wallet,'Pagos a trabajadores'],['Adelantos',r.advance,Wallet,'Anticipos al personal'],['De caja',r.cash,Wallet,'Efectivo retirado']].map(([title,value,Icon,note],i)=><div className={'box metric tone'+i} key={title}><div className="between">{title}<i><Icon/></i></div><strong>{price(value)}</strong><small>{note}</small></div>)}</div>
 <div className="cats">{[['','Todos'],['expense','Gastos del negocio'],['purchase','Compras'],['pay','Pagos al personal'],['advance','Adelantos']].map(([k,t])=><button key={k} className={f.type===k?'chosen':''} onClick={()=>update({type:k,category:''})}>{t}</button>)}</div>
 <div className="auditBar"><div className="search"><Search/><input placeholder="Factura, proveedor, artículo o detalle…" aria-label="Buscar salidas" value={f.q} onChange={e=>update({q:e.target.value})}/></div><button className={more||f.method||f.vendor||f.category?'chosen':''} onClick={()=>M(!more)}><SlidersHorizontal/>Filtros</button><button onClick={()=>{update(defaults);M(false)}}>Limpiar</button></div>
 {more&&<div className="tools">{select('vendor','Proveedores y beneficiarios',list(x=>x.vendor))}{select('category','Todas las categorías',list(x=>x.category))}</div>}
 <section className="bySource"><div className="between"><h3>Salidas por medio de pago</h3><button aria-pressed={!f.method} onClick={()=>update({method:''})}>Ver todos</button></div>
 <div>{methodTotals(periodRows).map(([m,n])=><button key={m} aria-pressed={f.method===m} className={f.method===m?'chosen':''} onClick={()=>update({method:f.method===m?'':m})}><span>{m}</span><b>{price(n)}</b></button>)}</div></section>
 <div className="expenseLayout"><div className="box"><h3>Movimientos {f.method&&'· '+f.method} · {rows.length}</h3>
 <small>Abre un registro para corregirlo o anularlo. Los anulados quedan en Historial.</small>
 {!rows.length&&<p>{all.length?'No hay resultados para estos filtros.':'Registra aquí el arriendo y los servicios. Para pagar sueldos, entra a Personal. Usa una compra para sumar artículos al inventario.'}</p>}
 {rows.slice(0,limit).map(x=><div className="spendRow" key={x.id}>
 <button className="spendMain" onClick={()=>I(x.id)}><span><span className={'badge '+(x.type==='expense'?'orange':'blue')}>{movementName(x)} #{x.id}</span>{x.changes?.length>0&&<span className="badge blue">Corregido</span>} {x.type==='expense'?categoryLabel(x.category)||x.note:x.vendor||x.goods?.[0]?.name}
 <small>{dateLabel(x)} · {time(x)} · <b>{paidVia(x)}</b></small><small>{[x.invoice&&'Factura '+x.invoice,x.type==='expense'?x.vendor:x.goods?.map(g=>g.name+' × '+g.qty+' '+measureLabel(g)).join(', '),x.note].filter(Boolean).join(' · ')}</small></span>
 <b>{price(x.value)}</b><ChevronRight/></button>
 {!x.payroll&&<button className="repeat" onClick={()=>show(x.type,{copy:x})}><Repeat2/>Repetir</button>}</div>)}
 {rows.length>limit&&<button onClick={()=>L(limit+20)}>Ver más</button>}</div>
 <div><div className="box"><h3>Registro rápido</h3><p>Elige un gasto frecuente.</p><button onClick={()=>show('personal')}>Pagos de personal</button><div className="tools">{['Energía eléctrica','Arriendo','Transporte'].map(k=><button key={k} onClick={()=>show('expense',{category:k})}>{k}</button>)}</div></div>
 <div className="box"><h3>¿En qué se fue el dinero?</h3><small>Operación, inventario y pagos al personal</small>
 {r.groups.map(([k,n])=><div key={k} className="tone0"><div className="row"><span>{k}</span><b>{price(n)}</b></div><div className="track"><div style={{width:100*n/r.total+'%'}}/></div></div>)}
 {!r.groups.length&&<p>Sin salidas en esta selección.</p>}</div></div></div>
 {chosen&&<Inspect s={s} x={chosen} pick={I} show={show}/>}
 </div>
}
