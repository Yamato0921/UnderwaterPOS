import {price} from './cost'
const format=n=>n.toLocaleString('es-CO',{maximumFractionDigits:8})
const cost=n=>n==null?'Sin costo':price(n)
export default function StockImpact({impact,history=false}){
 if(!impact?.length)return null
 return <div className="inventoryImpact">
 <b>{history?'Cambio de inventario':'Así quedará el inventario'}</b>
 {impact.map((g,i)=><div className="stockChange" key={i}>
 <b>{g.name}</b>
 <div className="between"><span>Cantidad en inventario</span><b>{format(g.from)} → {format(g.to)} {g.unit}</b></div>
 <div className="between"><span>Costo por {g.unit}</span><b>{cost(g.oldCost)} → {cost(g.newCost)}</b></div>
 {!!g.count&&<small>Compras posteriores recalculadas · {g.count}</small>}
 </div>)}
 {!history&&<small>Se mantienen las ventas, los consumos y sus costos históricos.</small>}
 </div>
}
