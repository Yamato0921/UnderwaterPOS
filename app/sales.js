import {reservations,recipeCapacity} from './recipes.js'

export const title=p=>[p.name,p.variant].filter(Boolean).join(' · ')
export const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function popularity(s){
 const counts={}
 for(const sale of s.log)if(sale.type==='sale'&&!sale.voided)
 for(const l of sale.lines)if(!l.part)counts[l.i]=(counts[l.i]||0)+l.qty
 return counts
}
export function availability(s){
 const reserved=reservations(s)
 return s.items.map(p=>p.parts?recipeCapacity(p,s.ms,reserved).available:
  p.stock==null?null:Math.max(0,p.stock-(reserved.items[p.i]||0)))
}
export function configuredLine(s,i,qty,flavor='',extras=[],note=''){
 const p=s.items[i]
 if(!p||p.hidden||!Number.isSafeInteger(p.price)||p.price<=0)throw Error('Revisa el precio y la disponibilidad del producto.')
 if(!Array.isArray(extras)||new Set(extras).size!==extras.length)throw Error('Revisa los extras.')
 const products=extras.map(id=>{
  const a=s.items[id]
  if(!Number.isInteger(id)||!p.addons?.includes(id)||id===i||!a||a.hidden||!Number.isSafeInteger(a.price)||a.price<=0)throw Error('Una adición ya no está disponible.')
  return a
 })
 const observation=String(note||'').trim().slice(0,120)
 return {i,qty,basePrice:p.price,price:p.price+products.reduce((v,a)=>v+a.price,0),
  name:[title(p),...products.map(title)].join(' + ')+(observation?' · '+observation:''),
  flavor:String(flavor||'').trim().slice(0,60),...(extras.length?{extras}:{ }),...(observation?{note:observation}:{})}
}
export const sameLine=(a,b)=>a.i===b.i&&a.price===b.price&&a.flavor===b.flavor&&(a.note||'')===(b.note||'')&&JSON.stringify(a.extras||[])===JSON.stringify(b.extras||[])
export function combine(lines,line){
 const i=lines.findIndex(l=>(l.roundNo??1)===(line.roundNo??1)&&sameLine(l,line))
 return i<0?[...lines,line]:lines.map((l,j)=>i===j?{...l,qty:l.qty+line.qty}:l)
}
