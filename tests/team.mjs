import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {estimate,prepare,unpaid,receiptText,dateOf,balance,rowsFor,deadline,dueDate} from '../app/staff.js'
import {totals,stamp} from '../app/finance.js'
import {pdfLines} from '../app/ticket.js'
import fs from 'node:fs'
const root=initial(),s=root.shops[0],d='2026-12-15',next='2026-12-16'
let time=dateOf(d,'18:00')
const log=[]
function run(e){const x={...e,shift:s.shift,id:root.rev+1,time};log.push(JSON.stringify(x));apply(root,x);return x}
function hr(kind,o={}){return run(prepare(s,{worker:1,kind,...o},time))}
const profile={id:1,name:'Mateo',role:'Servicio',rate:35000,weekend:40000,festive:55000,fixed:0,mode:0,frequency:2,since:'2026-11-01',percent:0,active:true}
hr('profile',{profile})
hr('profile',{worker:2,profile:{...profile,id:2,name:'Luisa',mode:5,fixed:1000000,percent:5}})
run({type:'open',value:100000,staff:[1]})
assert.equal(s.onDuty[1].enter,time)
assert.equal(estimate(profile,'2026-12-19'),40000)
assert.equal(estimate(profile,d,'Medio turno'),17500)
assert.equal(estimate(profile,d,'Doble turno'),70000)
assert.equal(estimate({...profile,mode:1,rate:4000},d,'Trabajó',90),6000)
assert.equal(estimate(profile,d,'Trabajó',0,true),55000)
assert.equal(estimate(s.team[1],d,'Trabajó',90,false,100000),5000)
assert.equal(deadline('2026-12-16',2),'2026-12-31')
hr('profile',{profile:{...profile,rate:50000},note:'Cambio acordado'})
hr('advance',{value:10000,method:'Efectivo de caja'})
time=dateOf(next,'01:00')
const work={day:d,status:'Trabajó',enter:dateOf(d,'18:00'),exit:time,holiday:false,special:0,sales:0}
const done=hr('finish',work)
assert.equal(done.value,35000)
assert.equal(done.minutes,420);assert.equal(unpaid(s,1),25000)
assert.throws(()=>hr('finish',work))
assert.equal(summary(s).expected,90000)
assert.equal(summary(s).profit,-35000)
hr('bonus',{value:5000})
hr('pay',{value:10000,method:'Nequi'})
assert.equal(summary(s).profit,-40000)
assert.throws(()=>hr('pay',{value:10000,method:'Nequi'}))
const slip=hr('pay',{value:20000,method:'Efectivo de caja'})
assert.equal(unpaid(s,1),0)
assert.equal(summary(s).expected,70000)
assert.equal(summary(s).net,-40000)
assert.equal(summary(s).profit,-40000)
assert.equal(totals(s.log.filter(x=>stamp(x)===d)).profit,-35000)
assert.equal(totals(s.log.filter(x=>stamp(x)===next)).profit,-5000)
assert.throws(()=>hr('pay',{value:1,method:'Nequi'}))
hr('tip',{people:[1,2],value:5001})
assert.equal(balance(rowsFor(s,1)).tips,2501)
assert.equal(balance(rowsFor(s,2)).tips,2500)
run({type:'item',item:{...s.items[0],stock:12}})
run({type:'order',place:'Mesa 2',lines:[{i:0,name:'Granizado',qty:2,price:10000}]})
hr('consume',{place:'Mesa 2'})
assert.equal(s.items[0].stock,10);assert.equal(summary(s).sales,0)
assert.equal(unpaid(s,1),0)
assert.equal(balance(rowsFor(s,1)).consumption,20000)
hr('salary',{worker:2,month:'2026-12'})
assert.throws(()=>hr('salary',{worker:2,month:'2026-12'}))
assert.equal(unpaid(s,2),1000000)
const replay=initial();for(const row of log)apply(replay,JSON.parse(row))
assert.deepEqual(root,replay)
if(process.argv.includes('--sample'))fs.writeFileSync('/tmp/worker.pdf',pdfLines(receiptText(s,slip).split('\n').map(v=>[v,false])))
console.log('OK personal')

const periodsTest={hr:[{kind:'pay',value:35000,worker:1},{kind:'finish',worker:1,value:35000,day:next},{kind:'finish',worker:1,value:35000,day:d}]}
assert.equal(dueDate(periodsTest,profile),'2026-12-31')
periodsTest.hr[0].value=34000
assert.equal(dueDate(periodsTest,profile),'2026-12-15')
periodsTest.hr[0].value=70000
assert.equal(dueDate(periodsTest,profile),null)
