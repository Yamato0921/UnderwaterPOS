import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {configuredLine,combine,availability,popularity,normalize} from '../app/sales.js'
import {prebill,prebillPDF} from '../app/prebill.js'
import {makeSale} from '../app/payments.js'
import {shortage,lineCost} from '../app/cost.js'
const root=initial(),s=root.shops[0],place='Mesa 2'
function run(x){
 const event={...x,id:root.rev+1,shift:s.shift,time:Date.now()}
 apply(root,event)
 return event
}
run({type:'open',value:50000})
run({type:'material',m:{id:0,name:'Queso',amount:1000,unit:'g',stock:100,buy:20000}})
run({type:'item',item:{...s.items[0],buy:4000,stock:4,addons:[1,2]}})
run({type:'item',item:{i:1,name:'Porción',price:1500,amount:1,stock:null,parts:[{id:0,unit:'g',qty:40}]}})
run({type:'item',item:{i:2,name:'Adición',price:2000,buy:1000,stock:2}})
const a=configuredLine(s,0,1,'Mora',[1,2],'Sin hielo')
assert.equal(a.price,13500)
assert.equal(lineCost(a,s),5800)
assert.equal(normalize('PORCIÓN'),'porcion')
assert.throws(()=>configuredLine(s,0,1,'',[1,1]))
assert.throws(()=>configuredLine(s,0,1,'',[3]))
assert.equal(combine([a],{...a,note:'Otra'}).length,2)
assert.equal(combine([a],a)[0].qty,2)
assert.ok(shortage([{...a,qty:3}],s))
run({type:'order',place,lines:[{...a,qty:2}]})
assert.equal(availability(s)[2],0)
const first=run(makeSale(s,place,[1],0,[{method:'Efectivo',value:13500}],20000,''))
assert.equal(s.items[2].stock,1)
assert.equal(s.ms[0].stock,60)
assert.equal(summary(s).profit,7700)
assert.equal(popularity(s)[0],1)
const before=JSON.stringify(s)
const bill=prebill(s,place,10,500)
assert.equal(bill.previous,13500)
assert.equal(bill.due,14300)
assert.equal(bill.tip,1300)
assert.match(prebillPDF(s.name,s.address,'Hoy',bill),/^%PDF-1.4/)
assert.equal(JSON.stringify(s),before)
run({type:'void',ref:first.id,lines:first.lines,used:first.used})
assert.equal(s.items[0].stock,4)
assert.equal(s.items[2].stock,2)
assert.equal(s.ms[0].stock,100)
assert.equal(summary(s).profit,0)
assert.deepEqual(popularity(s),{})
run({type:'item',item:{...s.items[0],buy:null}})
run(makeSale(s,place,s.orders[place].map(l=>l.qty),0,[{method:'Nequi',value:27000}],0,''))
assert.equal(summary(s).profit,null)
assert.equal(summary(s).provisional,23400)
assert.equal(summary(s).missing,1)
