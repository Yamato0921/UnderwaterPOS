import {initial,apply,summary} from '../app/model.js'
import {makeSale} from '../app/payments.js'
import {match,stats,historyBook,sortRows,range} from '../app/history.js'
import {ticket} from '../app/ticket.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {auditEvents} from '../tools/financialChecks.mjs'
import {historyCSV} from '../app/history.js'
import {unzipSync,strFromU8} from 'fflate'
const root=initial(),s=root.shops[0],place='Mesa 7',events=[]
function run(event){
const e={time:Date.parse('2026-12-15T17:00Z')+root.rev*60000,id:root.rev+1,shift:s.shift,...event}
events.push(JSON.stringify(e));apply(root,e);return e}
const line={i:1,name:'Granizado 12 oz',price:14000,qty:2,flavor:'Limón'}
run({type:'open',value:100000})
run({type:'item',item:{...s.items[1],buy:3000,amount:1}})
run({type:'order',place,lines:[line]})
const first=run(makeSale(s,place,[1],0,[{method:'Nequi',value:14000}],0,'José'))
const second=run(makeSale(s,place,[1],0,[{method:'Efectivo',value:14000}],20000,'Ana'))
run({type:'order',place,lines:[line]})
const third=run(makeSale(s,place,[2],0,[{method:'Efectivo',value:20000},{method:'Tarjeta',value:8000}],20000,'Luis'))
assert.equal(first.bill,second.bill);assert.notEqual(first.bill,third.bill)
run({type:'void',ref:third.id,reference:third.num,method:third.method,payments:third.payments,value:third.value,note:'Duplicado',lines:third.lines})
run({type:'expense',category:'Energía',method:'Efectivo de caja',value:10000})
run({type:'close',report:summary(s),value:103000,diff:-1000})
assert.deepEqual(stats(s.log).sale,[28000,2]);assert.equal(stats(s.log).void[0],28000)
assert.equal(s.log[0].report.expected,104000)
assert.deepEqual(auditEvents(events.map(JSON.parse)).issues,[])
const altered=events.map(JSON.parse)
altered.at(-1).report.expected+=100
altered.find(x=>x.type==='sale').payments[0].value++
const audit=auditEvents(altered)
assert.ok(audit.issues.some(x=>x.includes('expected')))
assert.ok(audit.issues.some(x=>x.includes('pagos')))
const csv=historyCSV([third,first]).split('\r\n')
assert.match(csv[1],/Anulada.*;"";""$/)
assert.match(csv[2],/;3000;11000$/)
const sheet=strFromU8(unzipSync(historyBook([third,first]))['xl/worksheets/sheet1.xml'])
assert.doesNotMatch(sheet,/<c r="[MN]2" t="n"/)
assert.match(sheet,/<c r="N3" t="n"><v>11000</)
assert.equal(s.log.filter(x=>match(x,{q:'jose'})).length,1)
assert.equal(s.log.filter(x=>match(x,{q:'#0003',method:'Tarjeta'})).length,2)
assert.equal(match(first,{place:'Mesa 7',q:'limon'}),true)
assert.equal(sortRows(s.log,'asc')[0].type,'open')
assert.deepEqual(range('Esta semana','2026-12-15'),['2026-12-14','2026-12-15'])
if(process.argv.includes('--sample')){
fs.writeFileSync('/tmp/check.pdf',ticket(s,first));fs.writeFileSync('/tmp/check.xlsx',historyBook(s.log))
fs.writeFileSync('/tmp/sample.sql',events.map((v,i)=>"INSERT INTO events VALUES ("+(i+1)+",'"+v.replaceAll("'","''")+"');").join('\n'))
}
console.log('OK')
