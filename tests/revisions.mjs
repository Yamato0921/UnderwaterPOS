import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {revision} from '../app/revisions.js'
import {purchase,totals} from '../app/finance.js'
import {duplicate,selectRows,spending,repeated} from '../app/spendingMath.js'
import {state,historyBook} from '../app/history.js'
import {unzipSync,strFromU8} from 'fflate'
import {auditEvents} from '../tools/financialChecks.mjs'
const root=initial(),s=root.shops[0],time=Date.parse('2026-12-16T20:00Z'),day='2026-12-16'
const events=[]
function run(e){
 const row={shift:s.shift,...e,time,id:root.rev+1}
 events.push(JSON.stringify(row));apply(root,JSON.parse(events.at(-1)));return row.id
}
const find=id=>s.log.find(x=>x.id===id)
const changes=(id,v={})=>revision(s,{ref:id,reason:'Error de captura',version:find(id).changes?.length||0,action:'correct',day,method:'Nequi',category:'Arriendo',vendor:'Demo',invoice:'A-10',value:50000,...v},summary(s).expected,time)
const cancel=id=>run(changes(id,{action:'cancel'}))
run({type:'open',value:600000})
const exp=run({type:'expense',day,category:'Arriendo',method:'Efectivo de caja',value:500000,invoice:'A-10',vendor:'Demo'})
assert.equal(summary(s).expected,100000)
assert.throws(()=>changes(exp,{reason:' '}))
assert.throws(()=>changes(exp,{method:'Efectivo de caja',value:600001}))
run(changes(exp,{method:'Efectivo de caja'}))
assert.equal(summary(s).expected,550000)
assert.equal(find(exp).changes[0].before.value,500000)
assert.equal(state(find(exp)),'Corregido')
assert.throws(()=>changes(exp,{version:0}))
run(changes(exp))
assert.equal(summary(s).expected,600000)
assert.equal(totals(s.log).expense,50000)
const row={key:'new',name:'Líquido',unit:'L',qty:5,value:500000}
const buy=run({type:'purchase',day,method:'Nequi',vendor:'Demo',invoice:'B12',...purchase(s,[row])})
assert.throws(()=>changes(buy,{rows:repeated(find(buy))}))
run(changes(buy,{invoice:'B12',rows:[{...row,key:'m0',qty:2,value:50000}]}))
assert.equal(s.ms[0].stock,2000)
assert.equal(totals(s.log).purchase,50000)
assert.equal(s.ms[0].buy,50000)
run({type:'close',value:600000,report:summary(s),diff:0})
run({type:'open',value:100000})
cancel(exp)
assert.equal(summary(s).expected,100000)
assert.equal(s.log.find(x=>x.type==='close').report.expense,50000)
assert.equal(state(find(exp)),'Anulado')
assert.equal(totals(s.log).expense,0)
assert.ok(!duplicate(s.log,'Demo','A10'))
assert.throws(()=>cancel(exp))
cancel(buy)
assert.equal(s.ms[0].stock,0)
assert.equal(totals(s.log).purchase,0)
assert.equal(spending(selectRows(s.log,{})).total,0)
const before={...s.items[0],stock:2,buy:1200}
run({type:'item',item:before})
const stock=run({type:'purchase',day,method:'Efectivo de caja',...purchase(s,[{key:'p0',unit:'ud',qty:3,value:6000}])})
assert.equal(s.items[0].stock,5)
run({type:'order',place:'Mesa',lines:[{i:0,qty:3}]})
assert.throws(()=>cancel(stock))
run({type:'order',place:'Mesa',lines:[]})
cancel(stock)
assert.deepEqual(s.items[0],before)
assert.equal(summary(s).expected,100000)
const item=run({type:'purchase',day,method:'Nequi',...purchase(s,[{key:'p0',unit:'ud',qty:3,value:6000}])})
run({type:'item',item:{...s.items[0],stock:4}})
assert.throws(()=>cancel(item))
run(changes(item,{rows:repeated(find(item)),invoice:'NEW'}))
assert.equal(s.items[0].stock,4)
assert.equal(find(item).value,6000)
assert.deepEqual(auditEvents(events.map(JSON.parse)).issues,[])
const pay=run({type:'expense',payroll:true,method:'Nequi',value:10000})
assert.ok(auditEvents(events.map(JSON.parse)).issues.some(x=>x.includes('pagos')))
assert.throws(()=>cancel(pay))
const replay=initial()
for(const e of events)apply(replay,JSON.parse(e))
assert.deepEqual(root,replay)
assert.ok(Object.values(unzipSync(historyBook(s.log))).map(x=>strFromU8(x)).join('').includes('Error de captura'))
console.log('OK correcciones y anulaciones')
