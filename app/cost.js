export const units={g:1,kg:1000,ml:1,L:1000,ud:1}
export const base=u=>({kg:'g',L:'ml'}[u]||u)
export const round=x=>Math.round(x*1e8)/1e8
export const yieldQty=m=>m.amount*units[m.unit]*(1-(m.loss||0)/100)
export const price=x=>'$'+x.toLocaleString('es-CO',{maximumFractionDigits:2})
export function breakdown(m,materials){
 const parts=(m.parts||[]).map(l=>{
 const a=materials[l.id],qty=l.qty*units[l.unit]
 if(!a||base(a.unit)!==base(l.unit))throw Error('Revisa las unidades de la receta')
 return {...l,name:a.name,cost:qty*unitCost(a,materials)}
 })
 const batch=parts.reduce((x,l)=>x+l.cost,0)+Number(m.extra||0)+(m.parts?0:Number(m.buy||0))
 return {parts,batch,cost:batch/yieldQty(m)}
}
export const unitCost=(m,ms)=>breakdown(m,ms).cost
export function costing(p,ms){
 if(!p.parts&&p.buy==null)return null
 return breakdown({...p,unit:'ud',amount:p.amount||1},ms).cost
}
export function stockLines(lines){
 return lines.flatMap(l=>[l,...(l.extras||[]).map(i=>({i,qty:l.qty}))])
}
export function pricedLine(l,s){
 const parts=stockLines([l]).map(x=>s.items[x.i])
 const costs=parts.map(p=>costing(p,s.ms))
 const factor=l.basis?l.price/l.basis:1
 const known=costs.reduce((n,c)=>n+(c??0),0)*factor
 if(!costs.includes(null))return {...l,cost:known}
 if(!l.extras?.length)return {...l,cost:null}
 return {...l,cost:null,partialCost:known,missingNames:parts.filter((_,i)=>costs[i]==null).map(p=>p.name)}
}
export const lineCost=(l,s)=>pricedLine(l,s).cost
export function needs(lines,items,ms,exact=false){
 const result={}
 function use(l,f){
 const m=ms[l.id],n=f*l.qty*units[l.unit]
 if(m.parts)m.parts.forEach(x=>use(x,n/yieldQty(m)))
 else result[l.id]=(result[l.id]||0)+n
 }
 for(let l of stockLines(lines)){let p=items[l.i];p.parts?.forEach(x=>use(x,l.qty/p.amount))}
 return exact?result:Object.fromEntries(Object.entries(result).map(([i,n])=>[i,round(n)]))
}
export function shortage(lines,s){
 const sums={}
 for(let l of stockLines(lines))sums[l.i]=(sums[l.i]||0)+l.qty
 for(let [i,n] of Object.entries(sums)){let p=s.items[i];if(p.stock!=null&&p.stock<n)return p.name}
 for(let [i,n] of Object.entries(needs(lines,s.items,s.ms))){let m=s.ms[i];if(m.stock!=null&&m.stock<n)return m.name+' (necesitas '+n+' '+base(m.unit)+', tienes '+m.stock+')'}
}
export const types=['Restaurante','Bar o licorera','Tienda de ropa','Comercio general']
export const category=(p,cats)=>p.group||cats[p.c]||'Otros'
export const starters=[['Platos','Bebidas','Entradas'],['Cervezas','Licores','Bebidas'],['Camisetas','Pantalones','Calzado'],['General','Accesorios','Servicios']]
export function example(start,i){
const ms=[['Papa','kg',1,4000],['Salchicha','g',500,9000],['Lechuga','kg',1,6000],['Mayonesa','L',1,18000],['Salsa de tomate','ml',500,6000],['Bandeja','ud',50,25000]].map(([name,unit,amount,buy],j)=>({name:name+' · Ejemplo',unit,amount,buy,id:start+j,stock:null}))
const part=(id,qty,unit)=>({id:id+start,qty,unit})
ms.push({id:start+6,name:'Salsa rosada · Ejemplo',unit:'ml',amount:100,parts:[part(3,60,'ml'),part(4,40,'ml')],stock:null})
return {ms,item:{name:'Picada · Ejemplo',i,group:'Picadas',c:4,price:20000,amount:1,stock:null,extra:1000,hidden:true,parts:[part(0,300,'g'),part(1,150,'g'),part(2,40,'g'),part(6,50,'ml'),part(5,1,'ud')]}}
}
