import assert from 'node:assert/strict'
import {unzipSync,strFromU8} from 'fflate'
import {totals,missingItems} from '../app/finance.js'
import {summary} from '../app/model.js'
import {workbook} from '../app/excel.js'
const lines=[{name:'Café',qty:2,cost:1500},{name:'Pan',qty:1,cost:null}]
const log=[
 {type:'sale',value:20000,lines,method:'Efectivo'},
 {type:'labor',staffUse:true,staffCost:null,lines,recovered:500},
 {type:'labor',value:6000},
 {type:'expense',category:'Personal sin ficha',value:1000},
 {type:'expense',value:2000},
 {type:'purchase',value:30000},
 {type:'expense',payroll:true,kind:'advance',value:500},
 {type:'expense',payroll:true,kind:'pay',value:5500},
 {type:'sale',value:9000,lines,voided:true}
].map((x,i)=>({...x,id:i+2,day:'2026-12-16',shift:1}))
const r=summary({log,shift:1,onDuty:{1:{}}})
assert.equal(r.activeWorkers,1)
assert.equal(r.provisional,5500)
assert.equal(r.profit,null)
assert.equal(r.missing,2)
assert.equal(r.net,-19000)
assert.equal(missingItems(log[0]),'Pan × 1')
assert.equal(totals(log.slice(0,5)).provisional,r.provisional)
const xml=Object.values(unzipSync(workbook('POS','2026-12-16','2026-12-16',log,r))).map(x=>strFromU8(x)).join('')
assert.match(xml,/Ganancia estimada/)
assert.match(xml,/Pan × 1/)
assert.match(xml,/<c r="M2" t="n"><v>3000</)
assert.match(xml,/<c r="R3" t="n"><v>3000</)
assert.doesNotMatch(xml,/<v>9000<\/v>/)
lines[1].cost=4000
log[1].staffCost=7000
const complete=totals(log)
assert.equal(complete.provisional,-2500)
assert.equal(complete.profit,complete.provisional)
assert.equal(complete.missing,0)
assert.equal(totals([]).provisional,0)
