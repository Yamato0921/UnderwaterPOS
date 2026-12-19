import {pricedLine,needs,shortage} from './cost.js'
export const pays=['Efectivo','Nequi','Transferencia','Tarjeta']
export const portions=x=>x.payments||[{method:x.method,value:x.value}]
export const byMethod=(x,m)=>portions(x).find(p=>p.method===m)?.value||0
export const netMethod=(x,m)=>byMethod(x,m)-(x.tipMethod===m?x.tip:0)
export const charged=x=>x.value+(x.tip||0)
export function tipBalance(s,worker=0){
 return s.log.reduce((a,x)=>x.voided||(+x.tipWorker||0)!==worker?a:
 x.type==='sale'?a+(x.tip||0):x.type==='tipOut'?a-x.value:a,0)
}
export const methodText=x=>x.payments?.length>1?x.payments.map(p=>p.method+' $'+p.value.toLocaleString('es-CO')).join(' + '):x.method
export function divide(lines,qty){
 const selected=[],remaining=[]
 lines.forEach((l,i)=>{
 const n=qty[i]
 if(!Number.isInteger(n)||n<0||n>l.qty)throw Error('Revisa las cantidades.')
 if(n)selected.push({...l,qty:n})
 if(n<l.qty)remaining.push({...l,qty:l.qty-n})
 })
 return {selected,remaining}
}
// Allocate pesos in order. The last part of each unit consumes its stock.
export function divideAmount(lines,amount){
 const selected=[],remaining=[]
 if(!Number.isSafeInteger(amount)||amount<1)throw Error('Escribe un valor válido en pesos.')
 let left=amount
 for(const l of lines){
  const full=Math.min(l.qty,Math.floor(left/l.price))
  if(full)selected.push({...l,qty:full})
  left-=full*l.price
  let rest=l.qty-full
  if(rest&&left){
   const basis=l.basis||l.price
   selected.push({...l,qty:1,price:left,basis,part:true})
   remaining.push({...l,qty:1,price:l.price-left,basis})
   rest--
   left=0
  }
  if(rest)remaining.push({...l,qty:rest})
 }
 if(left)throw Error('El valor supera el saldo.')
 return {selected,remaining}
}
export function equalAmount(total,people){
 if(!Number.isInteger(people)||people<2||people>total||people>999)return 0
 return Math.ceil(total/people)
}
export function checkPayment(x){
 if(!x.lines?.length||!Array.isArray(x.payments)||x.payments.length>4||!Number.isSafeInteger(x.discount)||x.discount<0)return false
 let sum=0
 for(const l of x.lines){
 if(!Number.isSafeInteger(l.qty)||l.qty<=0||!Number.isSafeInteger(l.price)||l.price<=0)return false
 sum+=l.qty*l.price
 }
 if(x.value===0)return x.method==='Cortesía'&&sum===x.discount&&!x.tip&&!x.received&&!x.payments.length
 const seen=new Set()
 for(const p of x.payments){
 if(!pays.includes(p.method)||seen.has(p.method)||!Number.isSafeInteger(p.value)||p.value<=0)return false
 seen.add(p.method)
 }
 if(x.tip!=null&&(!Number.isSafeInteger(x.tip)||x.tip<0||x.tip>999999999||x.tip>byMethod(x,x.tipMethod)))return false
 return Number.isSafeInteger(x.value)&&x.value>0&&x.value===sum-x.discount&&x.payments.reduce((a,p)=>a+p.value,0)===charged(x)&&Number.isSafeInteger(x.received)&&x.received>=byMethod(x,'Efectivo')
}
export function makeSale(s,place,qty,discount,payments,received,note,options={}){
 if(!s.shift)throw Error('Abre la caja antes de cobrar.')
 const order=s.orders[place]
 const {selected,remaining}=options.share!=null?divideAmount(order,options.share):divide(order,qty)
 const physical=selected.filter(l=>!l.part)
 const missing=shortage(physical,s)
 if(missing)throw Error('No hay suficiente inventario. '+missing)
 const lines=selected.map(l=>pricedLine(l,s))
 const value=lines.reduce((v,l)=>v+l.price*l.qty,0)-discount
 const x={type:'sale',place,lines,remaining,used:needs(physical,s.items,s.ms),discount,payments,method:value===0?'Cortesía':payments.length===1?payments[0].method:'Mixto',value,received,note}
 if(options.share!=null){
  x.share=options.share
  if(options.people!=null){
   if(equalAmount(order.reduce((n,l)=>n+l.qty*l.price,0),options.people)!==x.share)throw Error('Revisa el número de personas.')
   x.people=options.people
  }
 }
 if(order.some(l=>l.basis)||lines.some(l=>l.basis))x.beforeSplit=order
 if(options.tip){
 const {tip,tipWorker=0,tipMethod}=options
 if(options.accepted!==true)throw Error('Confirma la propina con el cliente.')
 if(tipWorker!==0&&!(s.servers||s.team).some(w=>w.id===tipWorker&&w.active))throw Error('Selecciona un trabajador activo.')
 if(byMethod(x,tipMethod)<tip)throw Error('Asigna la propina a un medio con valor suficiente.')
 Object.assign(x,{tip,tipWorker,tipMethod,accepted:true})
 }
 if(!checkPayment(x))throw Error('Revisa las cantidades y los valores antes de cobrar.')
 return x
}
