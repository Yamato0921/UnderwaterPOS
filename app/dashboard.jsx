import {LayoutGrid,Wallet,TrendingUp,ChefHat,Package,ArrowRight} from 'lucide-react'
import {day,stamp,valid,totals} from './finance'
import {inventoryRows} from './measures'
import {price} from './cost'
import {placesFor,statusOf,tableName} from './tables'

export default function Dashboard({s,go,kitchen}){
 const today=day(Date.now()),reportDay=s.commercial&&s.shift&&s.latest?s.latest:today
 const rows=s.log.filter(x=>valid(x)&&stamp(x)===reportDay),r=totals(rows)
 const places=placesFor(s),tables=places.slice(2),occupied=tables.filter(p=>statusOf(s,p)!==0)
 const tickets=(s.tickets||[]).filter(t=>t.qty&&t.stage<3)
 const low=inventoryRows(s).filter(x=>x.free!=null&&(x.free<=0||x.unit==='ud'&&x.free<=3))
 const rankings=new Map()
 for(const sale of rows.filter(x=>x.type==='sale'))for(const l of sale.lines||[]){
  const key=l.i??l.name,entry=rankings.get(key)||{name:l.name,qty:0}
  entry.qty+=l.qty;rankings.set(key,entry)
 }
 const top=[...rankings.values()].sort((a,b)=>b.qty-a.qty).slice(0,5)
 const metrics=[['Ventas netas',price(r.sales),TrendingUp,()=>go(5)],['Pedidos abiertos',places.filter(p=>s.orders[p]?.length).length,LayoutGrid,()=>go(1)],['Productos en preparación',tickets.length,ChefHat,kitchen],['Caja',s.shift?'Abierta':'Cerrada',Wallet,()=>go(2)]]
 return <div className="businessDashboard">
  <p className="dashboardDate">Resumen del día · {reportDay} · Hora de Colombia</p>
  <div className="dashboardMetrics">{metrics.map(([label,value,Icon,action])=><button key={label} onClick={action}><Icon/><span><small>{label}</small><strong>{value}</strong></span><ArrowRight/></button>)}</div>
  <div className="dashboardColumns">
   <section className="box"><div className="between"><h2>Mesas</h2><button onClick={()=>go(1)}>Ver mesas <ArrowRight/></button></div><p>{occupied.length} ocupadas o reservadas · {tables.length-occupied.length} disponibles</p>
    {occupied.slice(0,6).map(p=><div className="row" key={p}><span>{tableName(s,p)}</span><small>{['Disponible','Ocupada','En preparación','Cuenta solicitada','Pago parcial','Atención requerida','Reservada'][statusOf(s,p)]}</small></div>)}
   </section>
   <section className="box"><div className="between"><h2>Inventario bajo</h2><button onClick={()=>go(4,'stock')}>Ver inventario <ArrowRight/></button></div>
    {!low.length?<p>Sin artículos agotados o con tres unidades disponibles o menos.</p>:low.slice(0,6).map(x=><div className="row" key={x.key}><span>{x.name}</span><b>{x.free} {x.unit}</b></div>)}
   </section>
   <section className="box"><h2>Más vendidos</h2>{!top.length?<p>Sin ventas registradas para este día.</p>:top.map((x,i)=><div className="row" key={i}><span>{x.name}</span><b>{x.qty} unidades</b></div>)}</section>
   <section className="box"><h2>Actividad reciente</h2>{!(s.trail||[]).length?<p>Sin actividad operativa registrada.</p>:(s.trail||[]).slice(0,5).map((x,i)=><div className="row" key={i}><span>{x.name}<small>{x.label}</small></span></div>)}</section>
  </div>
 </div>
}
