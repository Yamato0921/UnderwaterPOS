import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {dateOf,prepare} from '../app/staff.js'
import {makeSale} from '../app/payments.js'
import {reportView,periodLog,recent} from '../app/reportDays.js'
import {totals,stamp} from '../app/finance.js'
import {match,sortRows,range,historyBook} from '../app/history.js'
import {selectRows} from '../app/spendingMath.js'
import {workbook} from '../app/excel.js'
import {unzipSync,strFromU8} from 'fflate'
const root=initial(),s=root.shops[0],d='2026-12-31',next='2027-01-01'
let time=dateOf(d,'17:00')
const run=e=>apply(root,{shift:s.shift,...e,id:root.rev+1,time})
const hr=(kind,v)=>run(prepare(s,{kind,worker:1,...v},time))
hr('profile',{profile:{id:1,name:'Demo',role:'Servicio',rate:35000,weekend:40000,festive:50000,fixed:0,mode:0,frequency:0,since:d,percent:0,active:true}})
run({type:'item',item:{...s.items[0],buy:4000,stock:20}})
run({type:'open',value:50000})
run({type:'expense',day:d,value:1000,method:'Nequi'})
run({type:'close',value:50000,report:summary(s),diff:0})
time=dateOf(d,'18:00')
run({type:'open',staff:[1],value:100000})
const sell=()=>{run({type:'order',place:'Mesa 7',lines:[{i:0,name:'Granizado',qty:1,price:10000}]});run(makeSale(s,'Mesa 7',[1],0,[{method:'Nequi',value:10000}],0,''))}
sell()
time=dateOf(next,'00:00')
sell()
run({type:'expense',day:next,value:2000,method:'Efectivo de caja'})
run({type:'purchase',day:next,value:9000,method:'Nequi',goods:[]})
run({type:'expense',day:'2026-12-21',shift:0,value:5000,method:'Transferencia'})
time=dateOf(next,'01:00')
hr('finish',{day:d,enter:dateOf(d,'18:00'),exit:time,status:'Trabajó',sales:0,special:0,holiday:false})
hr('pay',{value:35000,method:'Nequi'})
const close=summary(s)
assert.equal(close.expected,98000)
assert.equal(close.profit,-25000)
const active=reportView(s)
assert.equal(totals(periodLog(active,recent(active))).profit,close.profit)
run({type:'close',value:98000,report:close,diff:0})
const before=JSON.stringify(s),business=reportView(s),calendar=reportView(s,false)
const night=periodLog(business,recent(business))
assert.equal(totals(night).profit,close.profit)
assert.equal(totals(night).sales,20000)
assert.equal(night.filter(x=>x.type==='open').length,1)
assert.ok(night.every(x=>stamp(x)===d))
assert.equal(business.log.find(x=>x.shift===0&&x.type==='expense').reportDay,'2026-12-21')
const on=(view,date)=>view.log.filter(x=>match(x,{from:date,to:date}))
assert.equal(totals(on(business,d)).profit,-26000)
assert.equal(totals(on(calendar,next)).sales,10000)
assert.equal(totals(on(calendar,next)).labor,35000)
assert.equal(totals(on(business,next)).sales,0)
assert.equal(totals(business.log).profit,totals(calendar.log).profit)
assert.equal(selectRows(business.log,{from:d,to:d}).length,4)
assert.equal(sortRows(night,'asc').at(-1).type,'close')
assert.deepEqual(range('Ayer',next),[d,d])
assert.equal(JSON.stringify(s),before)
for(const file of [historyBook(night),workbook('Test',d,d,night,totals(night))]){
 const content=Object.values(unzipSync(file)).map(x=>strFromU8(x)).join('')
 for(const field of ['Jornada comercial','Fecha calendario',next,d])assert.ok(content.includes(field),field)
}
console.log('OK jornada comercial')
