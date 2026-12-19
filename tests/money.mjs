import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {totals,purchase,stamp,movementName} from '../app/finance.js'
import {prepare,dateOf} from '../app/staff.js'
import {makeSale} from '../app/payments.js'
import {selectRows,spending} from '../app/spendingMath.js'
import {stats} from '../app/history.js'
import {workbook} from '../app/excel.js'
import {unzipSync,strFromU8} from 'fflate'
const root=initial(),s=root.shops[0],today='2026-12-16',prev='2026-12-15'
let time=dateOf(prev,'20:00')
const run=e=>apply(root,{shift:s.shift,...e,time,id:root.rev+1})
const hr=(kind,data)=>run(prepare(s,{kind,worker:1,...data},time))
hr('profile',{profile:{id:1,name:'Demo',role:'Caja',rate:35000,weekend:40000,festive:55000,fixed:0,mode:0,frequency:0,since:prev,percent:0,active:true}})
hr('finish',{day:prev,enter:dateOf(prev,'10:00'),exit:time,status:'Trabajó',special:0,sales:0,holiday:false})
time=dateOf(today,'18:00')
run({type:'open',value:100000})
run({type:'purchase',method:'Transferencia',...purchase(s,[{key:'p0',unit:'ud',qty:20,value:80000}])})
run({type:'order',place:'Mesa',lines:[{i:0,name:'Granizado',qty:10,price:10000}]})
run(makeSale(s,'Mesa',[10],0,[{method:'Efectivo',value:60000},{method:'Nequi',value:40000}],60000,''))
run({type:'expense',method:'Efectivo de caja',category:'Transporte',value:10000})
assert.equal(summary(s).profit,50000)
hr('pay',{method:'Nequi',value:35000})
hr('advance',{method:'Efectivo de caja',value:5000})
assert.equal(summary(s).profit,50000)
assert.equal(summary(s).net,-30000)
hr('finish',{day:today,enter:dateOf(today,'10:00'),exit:time,status:'Trabajó',special:0,sales:0,holiday:false})
run({type:'expense',method:'Tarjeta',category:'Personal sin ficha',value:10000})
const r=summary(s)
assert.equal(r.expected,145000)
assert.equal(r.expense,10000)
assert.equal(r.pay,45000)
assert.equal(r.advance,5000)
assert.equal(r.outflow,140000)
assert.equal(r.labor,35000)
assert.equal(r.personnel,45000)
assert.equal(r.cost,40000)
assert.equal(r.profit,5000)
assert.equal(r.net,-40000)
assert.equal(totals(s.log).profit,-30000)
const rows=s.log.filter(x=>stamp(x)===today)
const out=spending(rows)
for(const k of ['expense','pay','advance','purchase','cash'])assert.equal(out[k],r[k])
assert.equal(out.total,r.outflow)
for(const k of ['expense','pay','advance','purchase']){
 assert.equal(stats(rows)[k][0],r[k])
 assert.equal(selectRows(rows,{type:k}).reduce((n,x)=>n+x.value,0),r[k])
}
assert.equal(movementName({type:'expense',category:'Pago a trabajadores'}),'Pagos al personal')
assert.equal(totals([{type:'expense',category:'Personal sin ficha',voided:true,value:5000}]).manual,0)
const file=workbook('Prueba',today,today,rows.filter(x=>x.type!=='open'),r)
const data=Object.values(unzipSync(file)).map(x=>strFromU8(x)).join('')
assert.ok(!data.includes('Personal sin ficha'))
for(const name of ['Gastos del negocio','Pagos al personal','Ganado por el personal','Adelantos','Inversión en inventario','-40000'])assert.ok(data.includes(name),name)
const legacy={...r,expense:60000,settled:40000}
delete legacy.pay
run({type:'close',report:legacy,value:r.expected,diff:0})
assert.equal(s.log[0].report.breakdown.pay,45000)
assert.equal(s.log[0].report.expense,60000)
console.log('OK operación, nómina, adelantos e inventario')
