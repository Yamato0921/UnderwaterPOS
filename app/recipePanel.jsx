import {useState} from 'react'
import {ChefHat,Copy,ChevronDown} from 'lucide-react'
import {price,costing} from './cost'
import {formatQty} from './measures'
import {normalize,title} from './sales'
import {copyFormula,recipeReport,reservations} from './recipes'

export function FormulaCopy({items,d,set}){
 const [id,I]=useState(''),[factor,F]=useState('100'),[confirm,C]=useState(false)
 const options=items.filter(p=>p.parts?.length&&p.i!==d.i)
 if(!options.length)return null
 return <details className="formulaCopy">
  <summary><Copy size={15}/> Copiar receta de otro producto</summary>
  <div className="duo"><label>Receta que quieres copiar<select value={id} onChange={e=>{I(e.target.value);C(false)}}>
   <option value="">Elige un producto</option>{options.map(p=><option key={p.i} value={p.i}>{title(p)}</option>)}
  </select></label>
  <label>Peso y volumen (%)<input type="number" min="0.01" max="10000" step="any" value={factor} onChange={e=>{F(e.target.value);C(false)}}/></label></div>
  <small>Para pasar de 8 a 16 oz usa 200 %. Las unidades, el rendimiento y los otros costos se copian sin multiplicar. Revisa las cantidades antes de guardar.</small>
  <button type="button" disabled={id===''||!(+factor>0&&+factor<=10000)} onClick={()=>{
   if(d.parts.length&&!confirm)return C(true)
   set({...d,...copyFormula(items[+id],+factor/100)})
   C(false);I('');F('100')
  }}>{confirm?'Confirmar reemplazo del lote':'Copiar al borrador'}</button>
 </details>
}

export function RecipeDetail({report}){
 const [count,N]=useState('1')
 const n=Number.isInteger(+count)&&+count>0&&+count<=99999?+count:0
 const {ingredients,available,limiting,untracked,other,cost}=report
 return <div className="recipeDetail">
  <div className="between"><b>Lo que se usa en cada venta</b><label>Porciones<input type="number" min="1" max="99999" step="1" value={count} onChange={e=>N(e.target.value)}/></label></div>
  {!n?<p>Indica entre 1 y 99.999 porciones.</p>:<>
   {ingredients.map(l=><div key={l.id} className="recipePart">
    <span>{l.name}<small>{formatQty(l.qty*n)} {l.unit} · {l.free==null?'Sin seguimiento de inventario':formatQty(l.free)+' '+l.unit+' disponibles'}</small></span>
    <b>{price(l.cost*n)}{l.free!=null&&l.qty*n-l.free>1e-8&&<small className="recipeShort">Faltan {formatQty(l.qty*n-l.free)} {l.unit}</small>}{l.cost===0&&<small>Revisa los productos con costo de $0</small>}</b>
   </div>)}
   {other>0.00001&&<div className="recipePart"><span>Otros costos del lote y preparaciones</span><b>{price(other*n)}</b></div>}
   <div className="between"><b>Costo de {n} {n===1?'porción':'porciones'}</b><strong>{price(cost*n)}</strong></div>
  </>}
  <div className="measurePreview">
   <b>{available==null?'No se sabe cuántas porciones puedes preparar':(untracked?'Hasta ':available===1?'Disponible · ':'Disponibles · ')+formatQty(available)+(available===1?' porción':' porciones')}</b>
   {!!limiting.length&&<small>Se acaba primero · {limiting.join(', ')}</small>}
   {!!untracked&&<small>Sin seguimiento de inventario · {untracked} ingredientes o materiales. Revisa cuánto tienes de cada uno antes de preparar.</small>}
   <small>Se descuentan las reservas de pedidos abiertos. Esta simulación no mueve inventario.</small>
  </div>
 </div>
}

export function DraftRecipe({s,d}){
 if(!d.parts.length||!(d.amount>0)||d.parts.some(l=>!(l.qty>0)))return null
 return <RecipeDetail report={recipeReport(d,s)}/>
}

function Demo(){
 const [size,S]=useState(8),[buy,B]=useState('45000')
 const ms=[{id:0,name:'Mezcla',amount:3,unit:'L',buy:18000,stock:3000},{id:1,name:'Licor',amount:750,unit:'ml',buy:+buy,stock:750},{id:2,name:'Vaso',unit:'ud',amount:50,buy:20000,stock:50},{id:3,name:'Pitillo',unit:'ud',amount:100,buy:10000,stock:100}]
 const p={name:'Granizado',amount:1,parts:ms.map((m,id)=>({id,unit:id<2?'ml':'ud',qty:[180,30,1,1][id]}))}
 return <details className="recipeDemo box">
  <summary>Simular un granizado · Datos de ejemplo</summary>
  <p>Cambia el tamaño o el costo de la botella. Esta receta de ejemplo no se guarda en tu catálogo.</p>
  <div className="duo"><label>Tamaño<select value={size} onChange={e=>S(+e.target.value)}>{[8,12,16].map(v=><option key={v} value={v}>{v} oz</option>)}</select></label>
  <label>Botella de 750 ml (COP)<input type="number" min="0" value={buy} onChange={e=>B(e.target.value)}/></label></div>
  {buy!==''&&+buy>=0?<RecipeDetail report={recipeReport(copyFormula(p,size/8),{ms,orders:{},items:[]})}/>:<p>Revisa el precio de la botella.</p>}
 </details>
}

export default function RecipePanel({s,q,show}){
 const [filter,F]=useState('Todos'),reserved=reservations(s)
 const matches=s.items.filter(p=>normalize(title(p)+' '+(p.code||'')).includes(normalize(q)))
 const recipes=matches.filter(p=>p.parts?.length),missing=matches.filter(p=>!p.parts&&p.buy==null)
 const lists={'Todos':[...recipes,...missing,...matches.filter(p=>!p.parts&&p.buy!=null)],'Con receta':recipes,'Costo pendiente':missing}
 return <div className="recipes">
  <div className="tools">{Object.entries(lists).map(([label,rows])=><button key={label} className={filter===label?'chosen':''} onClick={()=>F(label)}>{label} · {rows.length}</button>)}</div>
  <Demo/>
  <p>Los costos se actualizan con cada compra. Abre una receta para calcular porciones o editar sus ingredientes.</p>
  {lists[filter].map(p=>{
   const report=p.parts?.length?recipeReport(p,s,reserved):null
   const cost=report?.cost??costing(p,s.ms)
   return <details className="recipeCard box" key={p.i}>
    <summary><ChefHat/><span>{title(p)}{p.hidden?' · Oculto':''}<small>{report?p.parts.length+(p.parts.length===1?' ingrediente':' ingredientes')+' · '+p.amount+(p.amount===1?' porción':' porciones')+' por lote':cost==null?'Sin costo registrado':'Producto sin receta'}</small></span>
    <b>{cost==null?'Configurar':price(cost)}<small>{cost==null?'Costo pendiente':'por unidad'}</small></b><ChevronDown/></summary>
    {report&&<RecipeDetail report={report}/>}
    <div className="tools"><button className="primary" onClick={()=>show('edit',report?p:{...p,parts:[],amount:1,unit:'ud',pack:undefined,buy:null,loss:0,extra:0})}>{report?'Editar receta':'Crear receta'}</button>
    {!report&&<button onClick={()=>show('edit',p)}>Editar producto sin receta</button>}</div>
    {!report&&cost!=null&&<small>Al guardar una receta se sustituye el costo directo por el de sus ingredientes.</small>}
   </details>
  })}
  {!lists[filter].length&&<p>No hay productos en esta selección.</p>}
 </div>
}
