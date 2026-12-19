import {initial,apply,summary} from '../app/model.js'
import {totals,unknownCost,missingItems,movementName} from '../app/finance.js'
import {balance} from '../app/staff.js'

// Compare each original close before later edits are replayed.
export function auditEvents(events){
 const root=initial(),issues=[],pending=[]
 let closes=0,missing=0,sales=0,gaps=0
 const check=(id,label,actual,expected)=>{
  if(!Number.isFinite(actual)||!Number.isFinite(expected)||Math.abs(actual-expected)>0.00001)
   issues.push(id+' · '+label+' ('+actual+' / '+expected+')')
 }
 function checkDrawer(s,id,r){
  let expected=0
  for(const x of s.log){
   if(x.id<s.shift)break
   if(x.id===s.shift&&x.type==='open')expected+=x.value
   if(x.voided||x.shift!==s.shift)continue
   if(x.type==='sale'){
    for(const p of x.payments||[x])if(p.method==='Efectivo')expected+=p.value
   }
   if(x.type==='cashMove')expected+=(x.kind==='deposit'?x.value:-x.value)
   if(['expense','purchase','tipOut'].includes(x.type)&&(!x.method||['Efectivo','Efectivo de caja'].includes(x.method)))expected-=x.value
  }
  check(id,'efectivo esperado',r.expected,expected)
  check(id,'medios del turno',r.sales,r.methods.reduce((a,b)=>a+b,0))
 }
 for(const event of events){
  const s=root.shops[event.shop||0],id='#'+event.id
  if(event.type==='sale'){
   sales++
   const gross=event.lines.reduce((v,l)=>v+l.price*l.qty,0)
   check(id,'venta neta',event.value,gross-(event.discount||0))
   if(event.payments)check(id,'pagos',event.payments.reduce((v,p)=>v+p.value,0),event.value+(event.tip||0))
  }
  if(event.type==='close'){
   closes++
   const r=summary(s),stored=event.report
   checkDrawer(s,id,r)
   if(!stored)gaps++
   else{
    for(const key of ['base','sales','expected','cash','net','provisional','profit','outflow','personnel','recovered']){
     if(stored[key]!=null)check(id,key,stored[key],r[key])
    }
    r.methods.forEach((v,i)=>check(id,'medio '+i,stored.methods?.[i],v))
    check(id,'diferencia',event.diff,event.value-r.expected)
   }
  }
  apply(root,event)
 }
 for(const [index,s] of root.shops.entries()){
  const id='Negocio '+(index+1),r=totals(s.log),hr=balance(s.hr)
  missing+=r.missing
  const rows=s.log.filter(x=>!x.voided)
  let income=0,out=0,cost=0,manual=0,expenses=0
  for(const x of rows){
   if(unknownCost(x))pending.push(id+' · '+movementName(x)+' #'+x.id+' · '+missingItems(x))
   if(x.type==='sale'){
    income+=x.value
    for(const l of x.lines)cost+=l.qty*(l.cost??l.partialCost??0)
   }
   if(['expense','purchase'].includes(x.type))out+=x.value
   if(x.type==='expense'&&!x.payroll){
    if(['Personal sin ficha','Pago a trabajadores'].includes(x.category))manual+=x.value
    else expenses+=x.value
   }
  }
  const consumed=s.hr.filter(x=>x.kind==='consume'&&x.result).reduce((v,x)=>
   v+(x.cost??Math.round(x.lines.reduce((a,l)=>a+l.qty*(l.cost??l.partialCost??0),0))),0)
  check(id,'flujo neto',r.net,income-out)
  check(id,'nómina generada',r.labor,hr.earned)
  check(id,'pagos',r.pay,hr.paid+manual)
  check(id,'adelantos',r.advance,hr.advance)
  check(id,'descuentos de personal',r.recovered,hr.deducted)
  check(id,'utilidad provisional',r.provisional,income-cost-expenses-manual-hr.earned-consumed+hr.deducted)
  if(s.shift)checkDrawer(s,id,summary(s))
 }
 return {events:root.rev,shops:root.shops.length,sales,closes,missing,gaps,issues,pending}
}
