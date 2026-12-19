import {useState} from 'react'
import {base,price,round} from './cost.js'
import {packTypes,availablePacks,measure,formatQty,stockLabel} from './measures.js'

export function PackFields({unit,pack,onChange}){
 return <div className="packFields">
  <label>Presentación<select value={pack?.kind||''} onChange={e=>onChange(e.target.value?{kind:e.target.value,unit,size:pack?.size??''}:undefined)}>
   <option value="">A granel o por unidad</option>
   {availablePacks(unit).map(k=><option key={k} value={k}>{packTypes[k]}</option>)}
  </select></label>
  {pack&&<label>Contenido por {pack.kind} ({unit})<input type="number" min={unit==='ud'?1:0.000001} max="100000000" step={unit==='ud'?1:'any'} required placeholder={unit==='ud'?'24':unit==='ml'?'750':'1'} value={pack.size} onChange={e=>onChange({...pack,size:e.target.value})}/></label>}
 </div>
}

export function PurchasePreview({line,article,edit}){
 if(!line.qty)return null
 let data
 try{data=measure(line,article?.loss||0)}catch(e){return <small role="alert">{e.message}</small>}
 const {gross,received,pack}=data,u=base(line.unit)
 const value=+line.value
 return <div className="measurePreview">
  <b>{pack?line.qty+' × '+formatQty(pack.size)+' '+line.unit+' = ':''}{formatQty(gross)} {u}</b>
  {!!article?.loss&&<small>Cantidad que puedes usar · {formatQty(received)} {u} tras {article.loss} % de desperdicio</small>}
  {value>0&&<small>{price(value/line.qty)} por {pack?.kind||line.unit} · {price(value/received)} por {u} útil</small>}
  {!edit&&<small>Cantidad después de la compra · {stockLabel({...article,unit:line.unit,pack:pack||article?.pack,stock:round((article?.stock||0)+received)})}</small>}
 </div>
}

export function CatalogPack({d,set}){
 const [count,C]=useState(()=>d.pack&&Number.isInteger(d.amount/d.pack.size)?String(d.amount/d.pack.size):'1')
 const unit=d.unit||'ud',pack=d.pack
 let data
 if(pack&&count)try{data=measure({unit,pack,qty:count},d.loss||0)}catch{}
 return <div className="catalogPack">
  <PackFields unit={unit} pack={pack} onChange={p=>{
   set({...d,pack:p,...(p?.size>0&&+count>0?{amount:p.size*count}:{})})
  }}/>
  {pack&&<>
   <label>Calculadora de lote · Número de {pack.kind}s<input type="number" min="1" step="1" value={count} onChange={e=>{C(e.target.value);if(pack.size>0&&+e.target.value>0)set({...d,amount:pack.size*e.target.value})}}/></label>
   {data&&<div className="measurePreview"><b>{count} × {formatQty(pack.size)} {unit} = {formatQty(data.amount)} {unit}</b>
    <small>Equivale a {formatQty(data.received)} {base(unit)} útiles. La cantidad en inventario se anota aparte.</small>
    {+d.amount!==data.amount&&<button type="button" onClick={()=>set({...d,amount:data.amount})}>Usar como cantidad comprada</button>}
    <button type="button" onClick={()=>set({...d,stock:data.received})}>Usar como cantidad en inventario</button></div>}
  </>}
 </div>
}
