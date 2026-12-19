import {totals} from '../app/finance.js'
import {auditEvents} from '../tools/financialChecks.mjs'
import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {prepare,payReview,outcome,unpaid,dateOf,receiptText,dueDate} from '../app/staff.js'
const root=initial(),s=root.shops[0],events=[]
let time=dateOf('2026-12-16','12:00')
const add=e=>{
 const row={...e,id:root.rev+1,shift:s.shift,time}
 events.push(JSON.stringify(row))
 apply(root,JSON.parse(events.at(-1)))
 return row
}
const hr=(kind,data)=>add(prepare(s,{kind,worker:1,...data},time))
const profile={id:1,name:'Prueba',role:'Servicio',rate:35000,weekend:40000,festive:55000,fixed:0,mode:0,frequency:0,since:'2026-11-01',percent:0,active:true}
hr('profile',{profile})
for(const day of ['2026-12-14','2026-12-15','2026-12-16']){
 hr('finish',{day,enter:dateOf(day,'07:00'),exit:dateOf(day,'11:00'),status:'Trabajó',sales:0,special:0,holiday:false})
}
add({type:'open',value:100000})
hr('advance',{value:20000,method:'Nequi'})
for(const i of [0,3])add({type:'item',item:{...s.items[i],stock:10,buy:4000}})
const use=(i,extra={})=>hr('consume',{lines:[{i,qty:1}],result:'pending',...extra}).id
const a=use(0),b=use(3),c=use(0),d=use(0,{tariff:'discount',percent:50})
const choices={[a]:'deduct',[b]:'deduct',[c]:'gift',[d]:'pending'}
const payment={method:'Efectivo de caja',value:57000,choices,authorized:true}
const preview=payReview(s,1,choices)
assert.equal(preview.period.days,3)
assert.equal(preview.before,85000)
assert.equal(preview.net,57000)
assert.throws(()=>hr('pay',{...payment,choices:{}}))
assert.throws(()=>hr('pay',{...payment,authorized:false}))
assert.throws(()=>hr('pay',{...payment,value:57001}))
assert.throws(()=>hr('pay',{...payment,choices:{...choices,777:'gift'}}))
assert.equal(unpaid(s,1),85000)
const slip=hr('pay',payment)
assert.equal(slip.after,0)
assert.match(receiptText(s,slip),/Descontado ahora: .*28.000/)
assert.equal(summary(s).expected,43000)
assert.equal(summary(s).recovered,28000)
assert.equal(summary(s).profit,12000)
assert.equal(totals(s.log).profit,-93000)
assert.equal(s.items[0].stock,7)
assert.equal(outcome(s.hr.find(x=>x.id===c)),'gift')
assert.deepEqual(payReview(s,1).uses.map(u=>u.ref),[d])
assert.throws(()=>hr('pay',payment))
assert.throws(()=>hr('resolve',{ref:b,result:'deduct',confirmed:true}))
hr('bonus',{value:5000})
const cashless=hr('pay',{choices:{[d]:'deduct'},value:0,authorized:true})
assert.equal(cashless.after,0)
assert.equal(summary(s).expected,43000)
assert.equal(summary(s).recovered,33000)
assert.equal(dueDate(s,profile),null)
hr('bonus',{value:20000})
const g=use(0),h=use(0)
hr('pay',{choices:{[g]:'previous',[h]:'paid'},value:5000,method:'Nequi'})
assert.equal(unpaid(s,1),15000)
assert.equal(summary(s).recovered,33000)
assert.equal(payReview(s,1).uses.length,0)
const replay=initial()
for(const row of events)apply(replay,JSON.parse(row))
assert.deepEqual(root,replay)
assert.deepEqual(auditEvents(events.map(JSON.parse)).issues,[])
console.log('OK liquidación')
