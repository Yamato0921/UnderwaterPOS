import assert from 'node:assert/strict'
import {initial,apply,summary,total} from '../app/model.js'
import {makeSale,equalAmount,divideAmount} from '../app/payments.js'
import {auditEvents} from '../tools/financialChecks.mjs'
for(const people of [2,3,7,19]){
 const root=initial(),s=root.shops[0],place='Mesa 1',events=[]
 function run(x){
  const e={...x,time:Date.now(),shift:s.shift,id:root.rev+1}
  events.push(structuredClone(e))
  apply(root,e)
 }
 run({type:'open',value:1000})
 run({type:'item',item:{...s.items[0],stock:3,buy:4100}})
 run({type:'order',place,lines:[{i:0,qty:3,price:10001,name:'Prueba'}]})
 const values=[]
 for(let n=people;n>0;n--){
  const sum=total(s.orders[place]),value=n>1?equalAmount(sum,n):sum
  const tip=n===1?500:0
  const options={share:value,tip,tipMethod:'Efectivo',accepted:true,people:n>1?n:undefined}
  run(makeSale(s,place,[],0,[{method:'Efectivo',value:value+tip}],value+tip,'',options))
  assert.equal(total(s.orders[place]),sum-value)
  values.push(value)
 }
 assert.ok(Math.max(...values)-Math.min(...values)<=1)
 assert.equal(s.items[0].stock,0)
 assert.equal(summary(s).expected,31503)
 assert.equal(summary(s).sales,30003)
 assert.ok(Math.abs(summary(s).profit-17703)<0.0001)
 assert.deepEqual(auditEvents(events).issues,[])
}
assert.throws(()=>divideAmount([{price:100,qty:1}],101))
assert.throws(()=>divideAmount([],0))
