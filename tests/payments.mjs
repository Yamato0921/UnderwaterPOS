import assert from 'node:assert/strict'
import {apply,initial,summary} from '../app/model.js'
import {makeSale,checkPayment} from '../app/payments.js'
import {workbook} from '../app/excel.js'
import {unzipSync,strFromU8} from 'fflate'
const root=initial(),s=root.shops[0],place='Mesa 7',log=[]
function run(event){let e={id:root.rev+1,shift:s.shift,time:Date.now(),...event};log.push(JSON.stringify(e));apply(root,e)}
run({type:'open',value:50000})
run({type:'item',item:{...s.items[1],stock:10,buy:4000,amount:1}})
const line={name:'Granizado',flavor:'Mora',i:1,qty:5,price:14000}
run({type:'order',place,lines:[line]})
const sale=makeSale(s,place,[2],0,[{method:'Nequi',value:28000}],0,'')
run(sale)
assert.equal(s.orders[place][0].qty,3)
assert.equal(s.items[1].stock,8)
assert.equal(summary(s).expected,50000)
assert.throws(()=>makeSale(s,place,[4],0,[],0,''))
assert.equal(checkPayment({...sale,value:1}),false)
run({type:'void',ref:4,lines:sale.lines})
assert.equal(s.items[1].stock,10)
assert.equal(summary(s).sales,0)
run({type:'order',place,lines:[{...line,qty:2}]})
run(makeSale(s,place,[1],0,[{method:'Nequi',value:14000}],0,''))
run(makeSale(s,place,[1],0,[{method:'Efectivo',value:14000}],20000,''))
assert.deepEqual(s.orders[place],[])
assert.deepEqual(summary(s).methods,[14000,14000,0,0])
assert.equal(summary(s).expected,64000)
run({type:'order',place,lines:[line]})
run(makeSale(s,place,[2],1000,[{method:'Efectivo',value:7000},{method:'Nequi',value:15000},{method:'Tarjeta',value:5000}],10000,''))
assert.deepEqual(summary(s).methods,[21000,29000,0,5000])
assert.equal(summary(s).sales,55000)
assert.equal(summary(s).expected,71000)
assert.equal(s.items[1].stock,6)
const replay=initial();for(let e of log)apply(replay,JSON.parse(e))
assert.deepEqual(replay,root)
const data=workbook('Test','2026','2026',[s.log[0]],summary(s))
assert.match(strFromU8(unzipSync(data)['xl/worksheets/sheet2.xml']),/15000/)
console.log('OK')
