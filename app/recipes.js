import {base,breakdown,needs,round,stockLines,unitCost} from './cost.js'

// Keep measured ingredients proportional. Packaging counted in units stays per serving.
export function copyFormula(source,factor=1){
 if(!source.parts?.length||!Number.isFinite(factor)||factor<=0)throw Error('Revisa el tamaño de la receta.')
 return {
  parts:source.parts.map(({id,unit,qty})=>({id,unit,qty:round(qty*(unit==='ud'?1:factor))})),
  amount:source.amount,extra:source.extra||0
 }
}

export function reservations(s){
 const lines=Object.values(s.orders).flat().filter(l=>!l.part),items={}
 for(const l of stockLines(lines))items[l.i]=(items[l.i]||0)+l.qty
 return {items,materials:needs(lines,s.items,s.ms)}
}

export function recipeCapacity(p,ms,reserved){
 const quantities=needs([{i:0,qty:1}],[p],ms,true)
 let available=p.stock==null||p.stock===''?null:Math.max(0,Math.floor(+p.stock-(reserved.items[p.i]||0)))
 let limiting=available==null?[]:[p.name]
 const ingredients=Object.entries(quantities).map(([id,qty])=>{
  const m=ms[id],free=m.stock==null?null:round(m.stock-(reserved.materials[id]||0))
  const count=free==null||!qty?null:Math.max(0,Math.floor(round(free/qty)))
  if(count!=null){
   if(available==null||count<available){available=count;limiting=[m.name]}
   else if(count===available)limiting.push(m.name)
  }
  return {id,name:m.name,unit:base(m.unit),qty,free}
 })
 return {ingredients,available,limiting,untracked:ingredients.filter(l=>l.free==null).length}
}

export function recipeReport(p,s,reserved=reservations(s)){
 const info=breakdown({...p,unit:'ud'},s.ms)
 const capacity=recipeCapacity(p,s.ms,reserved)
 const ingredients=capacity.ingredients.map(l=>({...l,cost:l.qty*unitCost(s.ms[l.id],s.ms)}))
 const other=round(info.cost-ingredients.reduce((sum,l)=>sum+l.cost,0))
 return {...capacity,ingredients,cost:info.cost,batch:info.batch,other}
}
