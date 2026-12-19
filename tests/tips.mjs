import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {makeSale,tipBalance} from '../app/payments.js'
import {prepare} from '../app/staff.js'
import {auditEvents} from '../tools/financialChecks.mjs'
const root=initial(),s=root.shops[0],events=[],place='Mesa 1'
function add(x){
 const e={...x,id:root.rev+1,shift:s.shift,time:Date.now()}
 events.push(structuredClone(e))
 apply(root,e)
}
add({type:'staff',kind:'profile',worker:1,profile:{id:1,name:'Ana',active:true}})
add({type:'open',value:5000})
add({type:'item',item:{...s.items[0],buy:2000}})
add({type:'order',place,lines:[{i:0,name:'A',price:10000,qty:1}]})
const sell=accepted=>makeSale(s,place,[1],1000,[{method:'Efectivo',value:4900},{method:'Nequi',value:5000}],5000,'',{tip:900,tipMethod:'Efectivo',tipWorker:1,accepted})
assert.throws(()=>sell(false))
add(sell(true))
assert.equal(summary(s).profit,7000)
assert.equal(summary(s).expected,9900)
assert.equal(tipBalance(s,1),900)
const pay=value=>prepare(s,{kind:'tip',worker:1,people:[1],method:'Efectivo de caja',source:'account',tipWorker:1,value})
assert.throws(()=>pay(901))
add(pay(900))
assert.equal(summary(s).expected,9000)
assert.equal(summary(s).profit,7000)
assert.equal(tipBalance(s,1),0)
assert.deepEqual(auditEvents(events).issues,[])
