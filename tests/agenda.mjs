import assert from 'node:assert/strict'
import {initial,apply} from '../app/model.js'
import {interval,pending,prepare,unpaid,dateOf} from '../app/staff.js'
const root=initial(),s=root.shops[0],day='2026-12-16'
const [enter,exit,minutes]=interval(day,'17:00','01:00')
assert.equal(minutes,480)
assert.equal(exit,dateOf('2026-12-17','01:00'))
assert.equal(interval(day,'17:00','21:00')[2],240)
let time=enter-86400000
function add(kind,data){
 const e={...prepare(s,{kind,worker:1,...data},time),id:root.rev+1,time,shift:0}
 apply(root,JSON.parse(JSON.stringify(e)))
 return e.id
}
add('profile',{profile:{id:1,active:true,since:'2026-12-01',name:'Demo',role:'Barra',mode:1,frequency:0,rate:35000,weekend:40000,festive:50000,fixed:0,percent:0}})
const schedule={day,enter,exit,holiday:false}
const first=add('plan',schedule)
assert.throws(()=>add('plan',schedule))
add('cancel',{planId:first})
assert.equal(pending(s).length,0)
const planId=add('plan',schedule)
assert.equal(pending(s).length,1)
assert.equal(unpaid(s,1),0)
assert.equal(s.log.length,0)
const finish={...schedule,status:'Trabajó',sales:0,special:0,planId}
time=exit-60000
assert.throws(()=>add('finish',finish))
time=exit
add('finish',finish)
assert.equal(unpaid(s,1),280000)
assert.equal(pending(s).length,0)
assert.throws(()=>add('finish',finish))
assert.throws(()=>add('cancel',{planId}))
console.log('OK agenda')
