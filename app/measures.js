import {units,base,round,costing,unitCost} from './cost.js'
import {reservations} from './recipes.js'

export const packTypes={botella:'Botella',paquete:'Paquete',caja:'Caja',bolsa:'Bolsa'}
export const availablePacks=unit=>Object.keys(packTypes).filter(k=>k!=='botella'||base(unit)==='ml')
export const formatQty=n=>Number(n).toLocaleString('es-CO',{maximumFractionDigits:8})
export function convert(qty,from,to){
 if(!Object.hasOwn(units,from)||!Object.hasOwn(units,to)||base(from)!==base(to))throw Error('Las medidas no son compatibles.')
 return qty===''?'':Number((qty*units[from]/units[to]).toPrecision(14))
}
export function changeUnit(row,unit){
 const compatible=base(row.unit)===base(unit)
 const pack=row.pack&&compatible?{...row.pack,unit,size:convert(row.pack.size,row.pack.unit,unit)}:undefined
 return {unit,pack,qty:compatible?(pack?row.qty:convert(row.qty,row.unit,unit)):''}
}
export function normalizePack(pack,unit){
 if(pack==null)return undefined
 const size=Number(pack.size)
 if(!Object.hasOwn(units,unit)||!availablePacks(unit).includes(pack.kind)||pack.unit!==unit||
    !Number.isFinite(size)||size<0.000001||size>1e8||unit==='ud'&&!Number.isInteger(size))
  throw Error('Revisa el contenido de cada presentación y su medida.')
 return {kind:pack.kind,size,unit}
}
export function measure(row,loss=0){
 const {unit}=row,qty=Number(row.qty),pack=normalizePack(row.pack,unit)
 const amount=qty*(pack?.size??1)
 if(!Object.hasOwn(units,unit)||!(qty>0&&qty<=1e8&&amount<=1e8&&loss>=0&&loss<100)||
    (pack||unit==='ud')&&!Number.isInteger(qty))throw Error('Revisa las cantidades y medidas. Usa presentaciones y unidades enteras.')
 const gross=round(amount*units[unit]),received=round(amount*units[unit]*(1-loss/100))
 if(!received)throw Error('Cantidad que puedes usar demasiado pequeña.')
 return {amount,gross,received,...(pack?{pack}:{})}
}
export function packLabel(p){
 return packTypes[p.kind]+' de '+formatQty(p.size)+' '+p.unit
}
export const measureLabel=l=>l.pack?packLabel(l.pack):l.unit
export function inventoryRows(s){
 const {materials,items}=reservations(s)
 return [...s.ms.filter(m=>!m.parts),...s.items.filter(p=>!p.parts)].map(a=>{
  const mat=a.i==null,key=mat?'m'+a.id:'p'+a.i
  const reserved=(mat?materials[a.id]:items[a.i])||0
  const free=a.stock==null?null:round(a.stock-reserved)
  const cost=mat?unitCost(a,s.ms):costing(a,s.ms)
  return {key,a,mat,reserved,free,cost,unit:mat?base(a.unit):'ud',name:[a.name,a.variant].filter(Boolean).join(' · ')}
 })
}
export function stockLabel(a){
 const u=base(a.unit||'ud'),stock=a.stock
 if(stock==null)return 'Sin seguimiento de inventario'
 const raw=formatQty(stock)+' '+u
 const pack=a.pack
 if(!pack||!stock)return raw
 const size=round(pack.size*units[pack.unit]*(1-(a.loss||0)/100))
 if(!(size>0))return raw
 const full=Math.floor(round(stock/size)),rest=round(stock-full*size)
 return raw+' · ≈ '+full+' '+pack.kind+(full===1?'':'s')+(rest>0?' + '+formatQty(rest)+' '+u:'')
}
