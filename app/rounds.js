export const numberOf=l=>l.roundNo??1
export const roundTime=t=>t?new Date(t).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit'}):''
export const subtotal=lines=>lines.reduce((v,l)=>v+l.price*l.qty,0)

export function roundsOf(lines,paid=[],since){
 const groups=new Map()
 function group(l){
  const n=numberOf(l)
  if(!groups.has(n))groups.set(n,{n,time:l.roundAt||since,open:[],settled:[],receipts:[]})
  return groups.get(n)
 }
 lines.forEach((l,index)=>group(l).open.push({l,index}))
 for(const x of paid)if(!x.voided)for(const l of x.lines){
  const g=group(l)
  g.settled.push(l)
  if(!g.receipts.includes(x))g.receipts.push(x)
 }
 return [...groups.values()].sort((a,b)=>a.n-b.n).map(g=>{
  const pending=g.open.map(o=>o.l)
  const products=[...pending,...g.settled].filter(l=>!l.part)
  return {...g,products,amount:subtotal(pending),gross:subtotal(pending)+subtotal(g.settled),
   status:!pending.length?'Pagada':g.settled.length?'Pago parcial':'Pendiente'}
 })
}
export function currentRounds(s,p){
 const ids=new Set(s.paid[p]||[])
 return roundsOf(s.orders[p]||[],ids.size?s.log.filter(x=>ids.has(x.id)):[],s.service?.[p]?.since)
}
export const nextRound=groups=>(groups.at(-1)?.n||0)+1
export function roundQty(lines,numbers){
 if(!Array.isArray(numbers)||!numbers.length||new Set(numbers).size!==numbers.length||
  numbers.some(n=>!lines.some(l=>numberOf(l)===n)))throw Error('Revisa las rondas pendientes.')
 return lines.map(l=>numbers.includes(numberOf(l))?l.qty:0)
}
export function roundFields(groups,l,time){
 const roundNo=numberOf(l)
 const current=groups.find(g=>g.n===roundNo)
 if(current?!current.open.length:roundNo!==nextRound(groups))throw Error('Esta ronda ya no está disponible. Vuelve a abrir la mesa para ver los cambios.')
 return {roundNo,roundAt:current?.time||time}
}
