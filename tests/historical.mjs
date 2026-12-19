import assert from 'node:assert/strict'
import {historicalEvent,applyHistorical,previewCosts,pendingGroups} from '../app/historical.js'
import {totals} from '../app/finance.js'

const line={name:'Bebida',i:1,cost:null,qty:1,price:10000}
const sale={type:'sale',value:4000,lines:[{...line,basis:10000,price:4000,partialCost:100,missingNames:['Extra']}]}
const staff={id:3,type:'labor',staffUse:true,staffCost:null,recovered:300,value:-300,lines:[line,{...line,qty:2}]}
const s={log:[{...sale,id:1},{...sale,id:2,voided:true},staff],hr:[{id:3,kind:'consume',cost:null,lines:staff.lines,deduction:300}]}
const changes=[{ref:1,index:0,unit:2000},{ref:3,index:1,unit:4000}]
const start=totals(s.log)
assert.equal(pendingGroups(s.log).length,2)
assert.deepEqual(previewCosts(s,changes),{count:2,completed:1,delta:-8800})
assert.deepEqual(totals(s.log),start)
const build=e=>historicalEvent(s,{reason:'Ficha',...e})
for(const entry of [{ref:2,index:0,unit:1},{ref:3,index:5,unit:1},{...changes[0],unit:-1},{...changes[0],unit:Infinity}])
 assert.throws(()=>build({changes:[entry]}))
assert.throws(()=>build({changes:[...changes,changes[0]]}))
const apply=(id,e)=>applyHistorical(s,{id,...build(e)})
apply(4,{changes})
assert.equal(s.log[0].lines[0].cost,900)
assert.equal(staff.staffCost,null)
assert.throws(()=>build({changes}))
apply(5,{changes:[{ref:3,index:0,unit:1000}]})
assert.equal(staff.staffCost,9000)
assert.equal(s.hr[0].cost,9000)
assert.equal(s.hr[0].deduction,300)
assert.equal(totals(s.log).missing,0)
assert.throws(()=>build({undo:4}))
apply(6,{undo:5})
apply(7,{undo:4})
assert.deepEqual(totals(s.log),start)
assert.equal(s.hr[0].cost,null)
console.log('OK costos históricos, fracciones, consumos y reversión')
