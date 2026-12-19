import {HelpField,HelpButton,Learn} from './help'
import {useState,useContext} from 'react'
import {Plus,X,Trash2} from 'lucide-react'
import {base,breakdown,units,price,category,types,yieldQty} from './cost'
import {cats} from './model'
import {CatalogPack} from './packFields'
import {normalizePack,convert,changeUnit,stockLabel} from './measures'
import {SaleSettings} from './selling'
import {station} from './service'
import {FormulaCopy,DraftRecipe} from './recipePanel'
const fmt=x=>Number.isFinite(x)?price(x):'—'
export function Shop({obj,save,busy}){
return <form onSubmit={e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));if(d.name.trim())save({type:'shop',data:{...d,id:obj.id,name:d.name.trim(),kind:+d.kind}} ,()=>obj.done(obj.id))}}>
<label>Nombre del negocio<input name="name" required maxLength={42} defaultValue={obj.name}/></label>
<label>Tipo de negocio<select name="kind" defaultValue={obj.kind}>{types.map((x,i)=><option value={i} key={x}>{x}</option>)}</select></label>
<label>Dirección o contacto del recibo<input name="address" maxLength={100} defaultValue={obj.address}/></label>
<p>Cada negocio tiene su propia caja, productos, inventario e historial. Todos comparten tu acceso privado.</p>
<button className="primary full" disabled={busy}>Guardar negocio</button></form>}
export default function Editor({obj,mat,s,save,busy,groups,close}){
const {explain}=useContext(Learn)
const [d,S]=useState({unit:'ud',amount:1,extra:0,group:category(obj,cats),...obj,...(obj.pack&&obj.unit!==obj.pack.unit?{unit:obj.pack.unit,amount:convert(obj.amount,obj.unit,obj.pack.unit)}:{})}),[adding,A]=useState(false),[target,T]=useState(35)
const set=(k,v)=>S({...d,[k]:v}),recipe=!!d.parts,ms=s.ms,info=breakdown(d,ms),cost=info.cost,known=recipe?!!d.parts.length&&d.amount>0&&d.parts.every(l=>l.qty>0):d.buy!=null&&d.buy!=='',existing=mat&&!!ms[d.id]&&obj.name!=null
const options=ms.filter(m=>!mat||!existing||m.id<d.id)
function num(k,label,min=0,req=true,step='any',max=999999999){return <HelpField name={recipe&&k==="stock"?"limit":k} label={label}><input type="number" min={min} max={max} step={step} value={d[k]??''} placeholder={req?'0':'Opcional'} required={req} onChange={e=>set(k,e.target.value)}/></HelpField>}
function txt(k,label,req=false){return <label>{label}<input value={d[k]||''} required={req} maxLength={64} onChange={e=>set(k,e.target.value)}/></label>}
function part(i,v){set('parts',d.parts.map((x,j)=>j===i?{...x,...v}:x))}
function append(m){if(m)set('parts',[...d.parts,{id:m.id,unit:base(m.unit),qty:1}])}
function submit(e){
e.preventDefault()
if(!d.name?.trim()||(!mat&&!d.group?.trim()))return explain('Completa el nombre y la categoría.')
if(recipe&&!mat&&d.parts.length&&d.amount>0&&d.parts.some(l=>!l.qty))return explain('Revisa las cantidades de los ingredientes.')
if(recipe&&!d.parts.length){e.currentTarget.querySelector('.formulaFields').open=true;return explain('La receta está vacía. Usa Agregar artículo o crea un ingrediente y escribe la cantidad que necesitas.')}
if(mat&&ms.some(m=>m.id!==d.id&&m.name.toLowerCase()===d.name.trim().toLowerCase()))return explain('Ya existe un ingrediente o material con ese nombre.')
if(!mat&&d.group.trim()==='Todos')return explain('Todos muestra el catálogo completo. Escribe otra categoría para este producto.')
if(mat&&existing&&s.ms.some(m=>m.parts?.some(l=>l.id===d.id))&&base(d.unit)!==base(obj.unit))return explain('Este ingrediente ya se usa en recetas. Conserva el mismo tipo de medida, por ejemplo gramos o kilos.')
const item={...d,name:d.name.trim(),extra:+d.extra||0,amount:+d.amount,stock:d.stock==null||d.stock===''?null:+d.stock,loss:+d.loss||0,buy:recipe||d.buy===''||d.buy==null?null:+d.buy,parts:d.parts?.map(x=>({...x,qty:+x.qty}))}
try{if(item.pack)item.pack=normalizePack(item.pack,item.unit)}catch(err){return explain(err.message)}
if(mat&&!existing)item.id=ms.length; if(mat)return save({type:'material',m:item})
item.price=+d.price;item.group=d.group.trim();item.c=cats.indexOf(item.group);item.c=item.c>0?item.c:7
if(s.items.some(p=>p.i!==d.i&&item.code?.trim()&&p.code===item.code)){e.currentTarget.querySelector('.otherFields').open=true;return explain('Otro producto ya tiene este código. En Otras opciones, escribe uno diferente o deja el campo en blanco.')}
save({type:'item',item})
}
if(adding)return <Editor key="inline" mat obj={{id:ms.length}} s={s} groups={groups} busy={busy} close={()=>A(false)} save={ev=>save(ev,()=>{append(ev.m);A(false)})}/>
return <form className="productForm" onSubmit={submit} onInvalidCapture={e=>{for(let el=e.target.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true}}>
<div className="between"><h2>{mat?recipe?'Preparación':'Ingrediente o material':obj.name?'Editar producto':'Nuevo producto'}</h2><HelpButton small/><button aria-label="Cerrar" type="button" onClick={close}><X/></button></div>
{txt('name',mat?'Nombre del ingrediente, material o preparación':'Nombre del producto',true)}
{!mat&&<><div className="duo">{num('price','Precio de venta por unidad ($)',1,true,1)}<label>Categoría<input list="categories" required maxLength={35} value={d.group} onChange={e=>set('group',e.target.value)}/><datalist id="categories">{groups.slice(1).map(x=><option key={x}>{x}</option>)}</datalist></label></div><SaleSettings s={s} d={d} set={set}/></>}
<details className="fold formulaFields" open={mat||recipe}><summary>{recipe?'Configurar receta':mat?'Datos de compra':'Costos y receta'}<small>{recipe?'Con receta':known?fmt(cost)+' por unidad':'Sin costo registrado'}</small></summary>
{!existing&&<div className="choices">{[false,true].map((v,i)=><button key={i} type="button" className={v===recipe?'chosen':''} onClick={()=>v!==recipe&&S({...d,parts:v?[]:undefined,amount:1,loss:0,buy:null,unit:'ud',pack:undefined})}>{(mat?['Compra directa','Preparación']:['Producto sin receta','Receta o kit'])[i]}</button>)}</div>}
<h3>{recipe?'Qué necesitas para preparar la receta':'Datos de compra'}</h3>
{recipe&&!mat&&<FormulaCopy items={s.items} d={d} set={S}/>}
{recipe&&!d.parts.length&&<p>Agrega ingredientes y empaques para el lote completo. Indica abajo cuántas porciones rinde.</p>}
{recipe?<>{info.parts.map((l,i)=><div className="ingredient" key={i}>
<select aria-label="Ingrediente o material" value={l.id} onChange={e=>part(i,{id:+e.target.value,unit:base(ms[+e.target.value].unit)})}>{options.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
<input aria-label="Cantidad" type="number" min=".000001" max="999999" step="any" required value={l.qty} onChange={e=>part(i,{qty:e.target.value})}/>
<select aria-label="Medida" value={l.unit} onChange={e=>part(i,{unit:e.target.value,qty:convert(l.qty,l.unit,e.target.value)})}>{Object.keys(units).filter(u=>base(u)===base(l.unit)).map(u=><option key={u}>{u}</option>)}</select>
<b>{fmt(l.cost)}</b><button type="button" aria-label="Quitar ingrediente" onClick={()=>set('parts',d.parts.filter((_,j)=>j!==i))}><Trash2/></button></div>)}
<div className="tools"><button type="button" disabled={!options.length} onClick={()=>append(options.find(x=>!d.parts.some(l=>l.id===x.id))||options[0])}><Plus/>Agregar artículo</button>{(!mat||!existing)&&<button type="button" onClick={()=>A(true)}>Crear ingrediente o material</button>}</div>
{mat&&<p>Las preparaciones pueden usar ingredientes, materiales y recetas creados antes que ellas.</p>}</>:<p>{mat?'Ejemplo: una bolsa de 2 kg por $12.000.':'Para una caja de 24 cervezas, registra el costo de la caja y 24 unidades. Para ropa, crea una ficha por talla y color.'}</p>}
<div className="duo">{!recipe&&num('buy','Costo actual de la compra ($)',0,!!mat)}{num('amount',recipe?mat?'Cantidad que obtienes al preparar la receta':'Cuántas porciones salen':mat?'Cantidad comprada':'Unidades por compra',mat ? 0.000001 : 1,true,mat?'any':1)}
{mat&&<label>Unidad<select value={d.unit} onChange={e=>{const {unit,pack}=changeUnit({...d,qty:d.amount},e.target.value),same=base(d.unit)===base(unit);S({...d,unit,pack,amount:same?convert(d.amount,d.unit,unit):1,stock:same?d.stock:null})}}>{Object.keys(units).filter(u=>!existing||base(u)===base(obj.unit)).map(u=><option key={u}>{u}</option>)}</select></label>}
{mat&&!recipe&&num('loss','Pérdida o desperdicio (%)',0,false,'any',99.99)}
{num('extra',recipe?'Otros costos del lote ($)':'Transporte u otros costos ($)',0,false)}
</div>
{!recipe&&<CatalogPack d={d} set={S}/>}
{recipe&&!mat&&<DraftRecipe s={s} d={d}/>}
<div className="costbox">
<div className="between">{recipe?'Costo de toda la receta':'Costo total de la compra'} <b>{known?fmt(info.batch):'Pendiente'}</b></div>
{mat&&<div className="between">Cantidad que puedes usar <b>{Number(yieldQty(d).toFixed(5))} {base(d.unit)}</b></div>}
<div className="between">Costo por {mat?base(d.unit):'unidad'} <strong>{known?fmt(cost):'Pendiente'}</strong></div>
{!mat&&known&&<><div className="between">Ganancia bruta <b>{d.price?fmt(d.price-cost):'—'}</b></div><div className="between">Ganancia sobre el precio de venta <b>{d.price?((1-cost/d.price)*100).toFixed(1)+' %':'—'}</b></div>
<HelpField name="margin" label="Ganancia deseada sobre la venta (%)"><input type="number" min="0" max="99.99" step="any" value={target} onChange={e=>T(e.target.value)}/></HelpField>
<div className="between">Precio sugerido <b>{target<100?fmt(Math.ceil(cost/(1-target/100))):'—'}</b></div></>}
</div>
</details>
{(!mat||!recipe)&&<details className="fold"><summary>Inventario<small>{d.stock==null||d.stock===''?recipe?'Por receta':'Sin seguimiento':stockLabel({...d,stock:+d.stock})}</small></summary>
{(!mat||!recipe)&&num('stock',recipe?'Límite de porciones que puedes vender (opcional)':'Cantidad en inventario, en '+(mat?base(d.unit):'unidades'),0,false,mat?'any':1)}
{!recipe&&d.stock!=null&&d.stock!==''&&<small>En inventario · {stockLabel({...d,stock:+d.stock})}</small>}
<p>{recipe?'Al cobrar se descuentan los ingredientes. '+(!mat?'Deja el límite vacío para controlar las porciones solo por ingredientes.':''):'Si dejas la cantidad en blanco, el sistema no llevará la cuenta del inventario. Para reponer y registrar la inversión, usa Gastos y compras → Registrar compra.'}{mat&&!recipe?' Anota solo la cantidad que puedes usar después de descontar el desperdicio.':''}</p>
</details>}
{!mat&&<details className="fold otherFields"><summary>Otras opciones<small>{d.hidden?'Oculto en ventas':'Código, presentación y preparación'}</small></summary>
{txt('code','Código del producto')}{txt('variant','Variante (talla, color o presentación)')}
<label>Área de preparación<select value={d.station||''} onChange={e=>set('station',e.target.value)}><option value="">Automática · {station({...d,station:''})}</option><option>Cocina</option><option>Barra</option></select></label><label><input type="checkbox" checked={!!d.hidden} onChange={e=>set('hidden',e.target.checked)}/> Ocultar en ventas</label></details>}
<button disabled={busy} className="primary full submitBar">Guardar {mat?recipe?'preparación':'ingrediente o material':'producto'}</button></form>}
