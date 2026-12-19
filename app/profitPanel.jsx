import {useMemo,useState} from 'react'
import {ChevronDown,Download} from 'lucide-react'
import {price} from './cost'
import {stamp} from './finance'
import {normalize,title} from './sales'
import {catalogProfit,productProfit,profitSheet,margin,targetPrice,estimateProfit} from './profit'
import {packSheets} from './excel'
import {saveFile} from './history'

const money=v=>v==null?'Pendiente':v<0?'−'+price(-v):price(v)
const percent=v=>v==null?'—':v.toLocaleString('es-CO',{maximumFractionDigits:2})+' %'
const qty=v=>v.toLocaleString('es-CO',{maximumFractionDigits:4})
const sum=(rows,k)=>rows.reduce((a,r)=>a+r[k],0)
const status=(r,goal)=>r.profit==null?'Pendiente':r.profit<0?'Pérdida':!r.net?'Sin ingreso':r.margin<goal?'Bajo meta':'En meta'
const tone=r=>r.profit==null?'unknown':r.profit<0?'loss':'gain'
const descending=(a,b,k)=>a[k]==null?b[k]==null?0:1:b[k]==null?-1:b[k]-a[k]

function Simulation({r,goal,product,show}){
 const [sell,S]=useState(r.net||''),[cost,C]=useState(r.cost??'')
 const valid=cost!==''&&+cost>=0&&+sell>0
 const result=valid?sell-cost:null
 return <div className="profitBreak">
  <b>Simular precio y costo por unidad</b>
  <div className="duo">
   <label>Precio simulado (COP)<input type="number" min="1" value={sell} onChange={e=>S(e.target.value)}/></label>
   <label>Costo simulado (COP)<input type="number" min="0" step="any" value={cost} placeholder="Indica un costo" onChange={e=>C(e.target.value)}/></label>
  </div>
  <div className="profitFacts">
   <span>Ganancia bruta<b>{money(result)}</b></span>
   <span>Ganancia (%)<b>{percent(margin(result,+sell))}</b></span>
   <span>Precio para {percent(goal)}<b>{money(cost!==''&&+cost>=0?targetPrice(+cost,goal):null)}</b></span>
  </div>
  <p>La simulación no cambia el catálogo. El precio objetivo se redondea hacia arriba al peso.</p>
  <button onClick={()=>show('edit',product)}>Editar producto</button>
 </div>
}

function SaleBreak({r,show}){
 return <div className="profitBreak">
  <div className="profitFacts">
   <span>Antes del descuento<b>{money(r.net+r.discount)}</b></span>
   <span>Descuento<b>{money(r.discount)}</b></span>
   <span>Ganancia por unidad<b>{money(r.profit==null||!r.units?null:r.profit/r.units)}</b></span>
  </div>
  {!!r.pending&&<p>Falta completar el costo de {r.pending} {r.pending===1?'línea':'líneas'}. Costo conocido · {money(r.known)}. Puedes revisarlo en Finanzas → Costos de ventas y consumos anteriores.</p>}
  <div className="profitReceipts">{r.details.map(({sale,name,units,net,discount,known,pending},i)=>
   <button key={sale.id+'-'+i} onClick={()=>show('receipt',sale)}>
    <span>#{sale.num||sale.id} · {stamp(sale)}<small>{qty(units)} × {name}</small></span>
    <span>{money(net)}<small>{discount?'Descuento '+money(discount)+' · ':''}Costo {pending?'pendiente':money(known)}</small></span>
   </button>)}</div>
 </div>
}

export default function ProfitPanel({s,show,entries,q,period}){
 const [mode,M]=useState('Ventas'),[goalText,G]=useState('35'),[filter,F]=useState('Todos'),[sort,T]=useState('profit'),[search,Q]=useState(''),[expanded,E]=useState(null)
 const [simulate,D]=useState(false),[estimates,A]=useState({})
 const catalog=mode==='Catálogo',goal=goalText===''||+goalText<0||+goalText>=100?null:+goalText
 const source=entries||s.log
 const data=useMemo(()=>catalog?s.items.map(p=>catalogProfit(p,s.ms)):productProfit(source).map(r=>({...r,name:s.items[r.id]?title(s.items[r.id]):r.name})),[catalog,source,s.items,s.ms])
 const query=normalize(q??search)
 const missing=data.filter(r=>r.pending&&r.id!=='legacy')
 const demo=!catalog&&simulate&&missing.length>0
 const rows=(demo?data.map(r=>estimateProfit(r,estimates[r.id])):data).filter(r=>normalize(r.name+' '+(s.items[r.id]?.code||'')).includes(query)&&(filter==='Todos'||status(r,goal)===filter))
 rows.sort((a,b)=>descending(a,b,sort)||descending(a,b,'net')||a.name.localeCompare(b.name,'es'))
 const ranked=rows.filter(r=>r.profit!=null).sort((a,b)=>b.profit-a.profit)
 const best=ranked[0],losses=ranked.filter(r=>r.profit<0)
 const profit=rows.length===ranked.length?sum(rows,'profit'):null
 function download(){
  const sheet=catalog?[['Producto','Precio COP','Costo COP','Ganancia por unidad COP','Ganancia sobre ventas (%)','Meta %','Precio objetivo COP','Estado'],...rows.map(r=>[r.name,r.net,r.cost,r.profit,r.margin,goal,targetPrice(r.cost,goal),status(r,goal)])]:profitSheet(rows)
  saveFile(packSheets({'Ganancia por producto':sheet}),'Ganancia-por-producto-'+(catalog?'catalogo':period||'historial')+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
 }
 return <section className="productProfit">
  <div className="between">
   {!entries?<div className="tools">{['Ventas','Catálogo'].map(k=><button key={k} className={mode===k?'chosen':''} onClick={()=>{M(k);F('Todos');T('profit');E(null)}}>{k==='Ventas'?'Ventas anteriores':'Catálogo actual'}</button>)}</div>:<input aria-label="Buscar en ganancia por producto" placeholder="Buscar producto" value={search} onChange={e=>Q(e.target.value)}/>}
   <button onClick={download} disabled={!rows.length||goal==null||demo}><Download/>Excel de productos</button>
  </div>
  <p>{catalog?'Precio de lista y costo actual por unidad, sin promociones ni extras.':(entries?'Período seleccionado. ':'Todo el historial. Para elegir fechas, entra en Finanzas. ')+'Las ventas netas incluyen descuentos y cortesías. Se excluyen propinas y anulaciones.'} La ganancia bruta es lo que queda de la venta al restar el costo del producto. El porcentaje indica cuánto queda de cada $100 vendidos, antes de gastos y pagos al personal.</p>
  {!!missing.length&&<button className={demo?'chosen':''} onClick={()=>{D(!demo);F('Todos');E(null);if(demo)A({})}}>{demo?'Salir y descartar simulación':'Simular costos pendientes'}</button>}
  {demo&&<div className="profitDemo">
   <b>Simulación · No se guarda ni se exporta</b>
   <p>Indica en pesos el costo que falta por unidad. Se conservarán los costos ya registrados. Si hay extras pendientes, incluye su costo faltante en el promedio del producto.</p>
   <div>{missing.map(r=><label key={r.id}>{r.name}<input type="number" min=".01" max="999999999" step="any" placeholder="Costo faltante" value={estimates[r.id]??''} onChange={e=>A({...estimates,[r.id]:e.target.value})}/></label>)}</div>
  </div>}
  <div className="profitControls">
   <label>Meta de ganancia sobre la venta (%)<input type="number" min="0" max="99.99" step=".01" value={goalText} onChange={e=>G(e.target.value)}/></label>
   <label>Mostrar<select value={filter} onChange={e=>F(e.target.value)}>{['Todos','En meta','Bajo meta','Pérdida','Pendiente',...(!catalog?['Sin ingreso']:[])].map(k=><option key={k}>{k}</option>)}</select></label>
   <label>Ordenar por<select value={sort} onChange={e=>T(e.target.value)}>
    <option value="profit">{catalog?'Ganancia por unidad':'Mayor ganancia'}</option><option value="margin">Mayor porcentaje de ganancia</option><option value="net">{catalog?'Precio':'Ventas netas'}</option>{!catalog&&<option value="units">Más vendidos</option>}
   </select></label>
  </div>
  {goal==null?<p role="alert">Indica una meta de 0 a menos de 100 %.</p>:!rows.length?<p>{data.length?'No hay productos con estos filtros.':'No hay datos para esta selección.'}</p>:<>
   {demo&&<b>Resultados simulados</b>}
   <div className="profitFacts">
    <span>{catalog?'Mayor ganancia por unidad':'Mayor ganancia bruta'}<b>{best?.profit>0?best.name:'—'}</b>{best?.profit>0&&money(best.profit)}</span>
    <span>{catalog?'Productos en pérdida':'Ganancia bruta de la selección'}<b>{catalog?losses.length:money(profit)}</b>{!catalog&&'Ventas '+money(sum(rows,'net'))}</span>
    <span>Productos pendientes<b>{rows.length-ranked.length} de {rows.length}</b>{!catalog&&'Con pérdida · '+losses.length}</span>
   </div>
   <div className="profitGrid profitHead"><span>Producto</span><span>{catalog?'Precio':'Venta neta'}</span><span>Costo</span><span>Ganancia bruta</span><span>Ganancia (%)</span></div>
   {rows.map(r=><div className="profitItem" key={r.id}>
    <button className="profitGrid" aria-expanded={expanded===r.id} onClick={()=>E(expanded===r.id?null:r.id)}>
     <span><ChevronDown/>{r.name}<small>{r.estimated?'Simulación · ':''}{!catalog&&qty(r.units)+' ud · '}{status(r,goal)}</small></span>
     <span><small>{catalog?'Precio':'Venta neta'}</small>{money(r.net)}</span>
     <span><small>Costo</small>{money(r.cost)}</span>
     <span className={tone(r)}><small>Ganancia bruta</small>{money(r.profit)}</span>
     <span><small>Ganancia (%)</small>{percent(r.margin)}</span>
    </button>
    {expanded===r.id&&(catalog?<Simulation {...{r,goal,show}} product={s.items[r.id]}/>:<SaleBreak {...{r,show}}/>)}
   </div>)}
   {!catalog&&<p>Los extras se suman al producto principal. Cada parte de una cuenta dividida cuenta según su proporción del precio. Los descuentos se prorratean entre los productos a los que aplican. Solo se clasifican ganancias y pérdidas con costos completos.</p>}
  </>}
 </section>
}
