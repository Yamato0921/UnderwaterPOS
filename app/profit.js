import {costing,round} from './cost.js'

// Distribute whole pesos by largest remainder, including discounts on split bills.
function allocate(amount,weights){
 if(!amount)return weights.map(()=>0)
 const total=weights.reduce((a,w)=>a+BigInt(w),0n)
 if(!total)throw Error('Falta la base del descuento.')
 const parts=weights.map((w,i)=>{
  const value=BigInt(w)*BigInt(amount)
  return {i,n:Number(value/total),rest:value%total}
 })
 const left=amount-parts.reduce((a,x)=>a+x.n,0)
 const priority=[...parts].sort((a,b)=>Number(b.rest-a.rest)||a.i-b.i)
 for(let j=0;j<left;j++)priority[j].n++
 return parts.map(x=>x.n)
}

function discountWeights(lines,rule,gross){
 if(!rule||rule.item==null)return gross
 const {kind,item,other}=rule
 if(kind!=='combo'&&kind!=='pair')return lines.map((l,i)=>l.i===item?gross[i]:0)
 const weights=lines.map(()=>0)
 const eligible=id=>lines.map((l,i)=>({i,l,base:l.basePrice??l.price})).filter(x=>x.l.i===id&&!x.l.basis).sort((a,b)=>a.base-b.base)
 const count=list=>list.reduce((n,x)=>n+x.l.qty,0)
 function take(list,n){
  for(const {i,l,base} of list){
   const qty=Math.min(n,l.qty)
   weights[i]=qty*base
   n-=qty
  }
 }
 const a=eligible(item)
 if(kind==='pair')take(a,Math.floor(count(a)/2))
 else{
  const b=eligible(other),pairs=Math.min(count(a),count(b))
  take(a,pairs);take(b,pairs)
 }
 return weights
}

export function saleParts(x){
 const gross=x.lines.map(l=>l.price*l.qty)
 const discount=gross.reduce((a,b)=>a+b,0)-x.value
 if(!Number.isSafeInteger(discount)||discount<0||gross.some(v=>!Number.isSafeInteger(v)||v<=0)){
  return [{id:'legacy',name:'Venta sin detalle de precios',units:0,net:x.value,discount:0,known:x.lines.reduce((a,l)=>a+l.qty*(l.cost??l.partialCost??0),0),pending:true}]
 }
 const weights=discountWeights(x.lines,x.discountRule,gross)
 const cuts=allocate(discount,weights.reduce((a,b)=>a+b,0)>=discount?weights:gross)
 return x.lines.map((l,i)=>({
  id:l.i??'name:'+l.name,name:l.name,units:l.qty*(l.basis?l.price/l.basis:1),
  net:gross[i]-cuts[i],discount:cuts[i],known:l.qty*(l.cost??l.partialCost??0),pending:l.cost==null
 }))
}
export const margin=(profit,net)=>profit!=null&&net>0?100*profit/net:null
export const targetPrice=(cost,goal)=>cost==null||!Number.isFinite(goal)||goal<0||goal>=100?null:Math.ceil(cost*100/(100-goal))
export function catalogProfit(p,ms){
 const cost=costing(p,ms),net=p.price||0
 const profit=cost==null||!net?null:round(net-cost)
 return {id:p.i,name:[p.name,p.variant].filter(Boolean).join(' · '),cost,net,profit,margin:margin(profit,net)}
}
export function productProfit(entries){
 const groups=new Map()
 for(const x of entries){
  if(x.type!=='sale'||x.voided)continue
  for(const part of saleParts(x)){
   const {id,name}=part
   if(!groups.has(id))groups.set(id,{id,name,units:0,net:0,discount:0,known:0,pending:0,details:[]})
   const row=groups.get(id)
   for(const k of ['units','net','discount','known'])row[k]+=part[k]
   if(part.pending)row.pending++
   row.details.push({...part,sale:x})
  }
 }
 return [...groups.values()].map(row=>{
  const cost=row.pending?null:round(row.known),profit=cost==null?null:round(row.net-cost)
  return {...row,units:round(row.units),known:round(row.known),cost,profit,margin:margin(profit,row.net)}
 })
}
// Estimate only the missing component. Posted amounts and known partial costs stay intact.
export function estimateProfit(row,text){
 if(!row.pending||row.id==='legacy'||text==null||text===''||!(+text>0&&+text<=999999999))return row
 const missingUnits=row.details.reduce((n,l)=>n+(l.pending?l.units:0),0)
 const cost=round(row.known+missingUnits*Number(text)),profit=round(row.net-cost)
 return {...row,cost,profit,margin:margin(profit,row.net),estimated:true}
}
export function profitSheet(rows){
 return [['Producto','ID','Unidades equivalentes','Venta bruta COP','Descuentos COP','Venta neta COP','Costo conocido COP','Ganancia bruta COP','Ganancia sobre ventas (%)','Productos con costos pendientes'],
  ...rows.map(r=>[r.name,r.id,r.units,r.net+r.discount,r.discount,r.net,r.known,r.profit,r.margin==null?null:round(r.margin),r.pending])]
}
