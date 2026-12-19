import {Hint,HelpButton} from './help'
import StockImpact from './stockImpact'
import {PackFields,PurchasePreview} from './packFields'
import {changeUnit,measureLabel} from './measures'
import {revision,stockPlan} from './revisions.js'
import {repeated,duplicate} from './spendingMath.js'
import {useState} from 'react'
import {X,Plus,Trash2} from 'lucide-react'
import {price,units,base} from './cost'
import {categoryLabel,methods,purchase,day,stamp,drawer} from './finance'
const categories=['Personal sin ficha','Energía eléctrica','Arriendo','Agua','Gas','Internet','Transporte','Mantenimiento','Publicidad','Otros']
const blank=()=>({key:'new',name:'',qty:'',unit:'ml',value:''})
export default function Movement({preset={},mode,s,busy,save,close,today,expected}){
 const edit=preset.edit?s.log.find(x=>x.id===preset.edit):null,copy=edit||preset.copy
 const cancel=preset.cancel,closed=!!edit?.shift&&edit.shift!==s.shift
 const available=expected+(edit?.shift&&edit.shift===s.shift&&drawer(edit)?edit.value:0)

 const buying=mode==='purchase',supplier=mode==='supplier'
 const [rows,R]=useState(()=>copy&&buying?repeated(copy):[blank()]),[date,D]=useState(edit?stamp(edit):today),[method,H]=useState(edit&&drawer(edit)?'Efectivo de caja':edit?.method||''),[error,E]=useState(''),[amount,A]=useState(copy&&!buying?copy.value:'')
 let preview=null,warning=''
 if(edit?.goods)try{preview=stockPlan(s,edit,cancel?[]:rows)}catch(err){warning=err.message}
 const vendors=[...new Set([...(s.suppliers||[]).map(v=>v.name),...s.log.map(x=>x.vendor).filter(Boolean)])]
 const sum=buying?rows.reduce((a,l)=>a+Number(l.value),0):+amount
 const change=(i,v)=>{E('');R(rows.map((l,j)=>i===j?{...l,...v}:l))}
 const cash=method===methods[0],inShift=edit?!!edit.shift:s.shift&&date===today
 const options=[...s.ms.filter(m=>!m.parts).map(m=>({key:'m'+m.id,name:m.name,unit:m.unit,stock:m.stock,loss:m.loss,pack:m.pack})),...s.items.filter(p=>!p.parts&&(!p.hidden||edit)).map(p=>({key:'p'+p.i,name:[p.name,p.variant].filter(Boolean).join(' · '),unit:'ud',stock:p.stock,pack:p.pack}))]
 function submit(e){
 e.preventDefault()
 const d=Object.fromEntries(new FormData(e.currentTarget)),vendor=d.vendor?.trim()||''
 if(edit){
 const a={type:'revise',action:cancel?'cancel':'correct',ref:edit.id,version:edit.changes?.length||0,reason:d.reason,day:date,method,value:sum,category:d.category,vendor,invoice:d.invoice,note:d.note,...(buying&&!cancel?{rows}:{} )}
 try{revision(s,a,expected);save(a)}catch(err){E(err.message)}
 return
 }
 if(supplier){
 if(!vendor||vendors.some(v=>vendor.toLowerCase()===v.toLowerCase()&&(s.suppliers||[]).some(a=>a.name===v)))return E('Escribe un proveedor nuevo.')
 return save({type:'supplier',vendor:{id:s.suppliers?.length||0,name:vendor,contact:d.contact}})
 }
 if(!methods.includes(method))return E('Selecciona cómo pagaste.')
 const invoice=d.invoice.trim()
 const previous=duplicate(s.log,vendor,invoice)
 if(previous)return E('Ya existe esta factura para el mismo proveedor o beneficiario. Revisa el registro #'+previous.id+' antes de continuar.')
 if(buying&&rows.some(l=>l.key!=='new'&&!options.some(o=>o.key===l.key)))return E('Reemplaza los artículos que ya no están disponibles.')
 if(cash&&(!inShift||sum>expected))return E('Revisa el turno y el efectivo disponible en caja.')
 try{const items=buying?purchase(s,rows):{value:sum}
 save({type:mode,invoice,day:date,method,vendor,category:d.category||'Inventario',note:d.note.trim(),shift:inShift?s.shift:0,...items})}catch(ex){E(ex.message)}
 }
 return <div className="overlay"><form className="box modal wide" onSubmit={submit} onChange={()=>E('')}>
 <div className="between"><h2>{edit?(cancel?'Anular ':'Corregir ')+(buying?'compra':'gasto')+' #'+edit.id:supplier?'Nuevo proveedor':buying?'Compra de inventario':'Registrar gasto'}</h2><HelpButton small/><button type="button" onClick={close} aria-label="Cerrar"><X/></button></div>
 {edit&&<><div className="costbox"><div className="between"><b>{stamp(edit)} · {edit.vendor||categoryLabel(edit.category)}</b><strong>{price(edit.value)}</strong></div><small>{edit.method||'Efectivo de caja'} {edit.invoice&&' · Factura '+edit.invoice}</small>
 {cancel&&edit.goods?.map(l=><div key={l.name}>{l.qty} {measureLabel(l)} · {l.name}</div>)}</div>
 {closed&&<p className="warn">Turno cerrado. El informe se actualizará, pero el cierre original y el dinero de la caja actual se mantienen.</p>}
 </>}
 {cancel?<p>Se excluirá de los totales y se conservará en Historial.{buying?' Se retirarán las cantidades de esta compra del inventario.':''} Esta acción no devuelve dinero por el banco.</p>:<>
 {copy&&!edit&&<p className="warn">Borrador del registro #{copy.id}. Revisa la fecha, el pago y los valores. Ingresa el nuevo número de factura si aplica.</p>}{!supplier&&<>
 <label>Fecha<input disabled={!!edit?.shift} type="date" value={date} required max={today} onChange={e=>{D(e.target.value);if(e.target.value!==today&&cash)H('')}}/></label>
 <fieldset className="paySource"><legend>¿Cómo pagaste?<Hint name="source" label="De dónde salió el dinero"/></legend>
 <div>{methods.map(m=><button key={m} type="button" aria-pressed={method===m} className={method===m?'chosen':''} disabled={m===methods[0]&&!inShift} onClick={()=>{H(m);E('')}}>{m}</button>)}</div>
 <small>{closed?'Se conserva el turno original.':cash?'Se descuenta del efectivo del turno abierto.':method==='Efectivo externo'?'Dinero de tu bolsillo o de otro fondo. No afecta el cajón.':method?'Se registra en '+method+' sin descontar efectivo de caja.':inShift?'Elige efectivo de caja solo si sacaste el dinero del cajón.':'Efectivo de caja requiere un turno abierto y la fecha de hoy.'}</small>
 </fieldset></>}
 <label>{supplier?'Nombre del proveedor':buying?'Proveedor (opcional)':'Beneficiario (opcional)'}<input defaultValue={copy?.vendor} list="vendors" name="vendor" required={supplier} maxLength={70} placeholder={buying?'Selecciona o escribe un nombre':''}/><datalist id="vendors">{vendors.map(v=><option key={v}>{v}</option>)}</datalist></label>
 {supplier?<label>Teléfono o contacto<input name="contact" maxLength={90}/></label>:<>
 {buying?<><p>{edit?'Revisa las cantidades y los totales que reemplazarán la compra anterior.':'Escribe el total de cada artículo con transporte incluido. Al guardar se actualizan las cantidades y el costo promedio.'}</p><fieldset className="revLines">
 {rows.map((l,i)=>{
 const a=options.find(x=>x.key===l.key)
 return <div className="buyline" key={i}>
 <div className="between"><select aria-label="Artículo" value={l.key} onChange={e=>{const o=options.find(x=>x.key===e.target.value);change(i,{key:e.target.value,unit:o?.pack?.unit||o?.unit||'ml',pack:o?.pack,qty:''})}}>
 {!a&&l.key!=='new'&&<option disabled value={l.key}>Artículo no disponible</option>}<option value="new">+ Crear ingrediente o material al comprar</option>
 <optgroup label="Ingredientes y materiales">{options.filter(x=>x.key[0]==='m').map(o=><option key={o.key} value={o.key}>{o.name}</option>)}</optgroup>
 <optgroup label="Productos sin receta">{options.filter(x=>x.key[0]==='p').map(o=><option key={o.key} value={o.key}>{o.name}</option>)}</optgroup></select>
 {rows.length>1&&<button type="button" aria-label="Quitar línea" onClick={()=>R(rows.filter((_,j)=>i!==j))}><Trash2/></button>}</div>
 {!a&&<label>Nombre del ingrediente o material<input required maxLength={64} placeholder="Ej. Líquido de granizado" value={l.name} onChange={e=>change(i,{name:e.target.value})}/></label>}
 <PackFields unit={l.unit} pack={l.pack} onChange={pack=>change(i,{pack,qty:!!pack===!!l.pack?l.qty:''})}/>
 <div className="trip"><label>{l.pack?'N.º de '+l.pack.kind+'s':'Cantidad'}<input type="number" required min={l.pack||l.unit==='ud'?1:0.000001} step={l.pack||l.unit==='ud'?1:'any'} value={l.qty} onChange={e=>change(i,{qty:e.target.value})}/></label>
 <label>Medida<select value={l.unit} onChange={e=>change(i,changeUnit(l,e.target.value))}>{Object.keys(units).filter(u=>!a||base(u)===base(a.unit)).map(u=><option key={u}>{u}</option>)}</select></label>
 <label>Total COP<input type="number" required min="1" max="999999999" value={l.value} onChange={e=>change(i,{value:e.target.value})}/></label></div>
 <PurchasePreview line={l} article={a} edit={edit}/>
 {a&&a.stock==null&&<small>Se activará el seguimiento del inventario desde cero. Si ya tienes unidades, registra primero el saldo en Productos.</small>}
 </div>})}
 <button type="button" disabled={rows.length>=30} onClick={()=>R([...rows,blank()])}><Plus/>Otro artículo</button></fieldset>
 </>:<div className="duo"><small className="staffNotice">Registra sueldos y adelantos en Personal. Usa «Pago a personal sin registrar» solo si el trabajador no está registrado. Este pago también cuenta como costo de personal.</small><label>Categoría<select name="category" required defaultValue={preset.category||copy?.category||''}><option value="" disabled>Selecciona la categoría</option>{[...new Set([...categories,...(copy?.category?[copy.category]:[])])].map(c=><option key={c} value={c}>{categoryLabel(c)}</option>)}</select></label><label>Valor COP<input required type="number" min="1" max="999999999" value={amount} onChange={e=>A(e.target.value)}/></label></div>}
 <details className="fold" open={!!(edit?.invoice||edit?.note)}><summary>Factura y detalle (opcional)</summary><div className="duo"><label>N.º de factura (opcional)<input name="invoice" defaultValue={edit?.invoice} maxLength={60}/></label><label>Detalle<input name="note" defaultValue={edit?.note} maxLength={140}/></label></div></details>
 <div className="costbox"><div className="between">Total <strong>{price(sum)}</strong></div><small>{!method?'Selecciona un medio de pago.':closed?'No modifica el cierre guardado.':cash?'Efectivo restante en caja · '+price(available-sum):'No modifica el efectivo de caja.'} {!inShift?'Se registra fuera de turno.':''}</small></div>
 </>}
 </>}
 {warning&&<p className="warn" role="alert">{warning}</p>}
 <StockImpact impact={preview?.impact}/>
 {edit&&<><label>Motivo de la {cancel?'anulación':'corrección'}<input name="reason" required maxLength={240} placeholder="Ej. Error al digitar el valor"/></label>
 {edit.shift===s.shift&&!!s.shift&&<div className="between"><span>Efectivo esperado después</span><b>{price(available-(!cancel&&cash?sum:0))}</b></div>}
 <label className="revisionCheck"><input key={JSON.stringify([rows,method,date,amount])} type="checkbox" required/> Confirmo {cancel?'la anulación':'los nuevos datos'} del registro #{edit.id}.</label></>}
 {error&&<p role="alert" className="warn">{error}</p>}
 <button className={cancel?'danger full':'primary full'} disabled={busy||!!warning||(!cancel&&!supplier&&!method)}>{edit?cancel?'Confirmar anulación':'Guardar corrección':supplier?'Guardar proveedor':buying?'Registrar compra':'Guardar gasto'}</button>
 </form></div>
}
