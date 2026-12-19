import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {makeSale} from '../app/payments.js'
import {tableAction,statusOf} from '../app/tables.js'
import {dispatch,serviceStats,unsent,removals} from '../app/service.js'
import {discountFor,promoEvent,authorizeDiscount} from '../app/promos.js'
import {auditEvents} from '../tools/financialChecks.mjs'
const root=initial(),s=root.shops[0],place='Mesa 1',to='Mesa 2',events=[]
let time=Date.parse('2026-12-16T22:00:00-05:00')
function add(x){
 const event={...x,time,actor:'Demo',shift:s.shift,id:root.rev+1}
 events.push(structuredClone(event))
 apply(root,event)
}
const drink={i:0,name:'Granizado',flavor:'Mora',price:10000,qty:2}
const burger={i:3,name:'Hamburguesa',price:18000,qty:1}
const send=()=>add(dispatch(s,{place,action:'send'}))
add({type:'open',value:1000})
add(tableAction(s,{action:'service',place,status:1,guests:2},true))
add({type:'order',place,lines:[drink,burger]})
send()
assert.deepEqual(s.tickets.map(t=>t.station),['Barra','Cocina'])
assert.equal(statusOf(s,place),2)
assert.throws(send)
add({type:'order',place,lines:[{...drink,qty:3},burger]})
assert.equal(unsent(s,place)[0].qty,1)
assert.equal(removals(s,place,[drink,burger]).length,0)
send()
add(tableAction(s,{action:'transfer',place,to,qty:[1,0]},true))
assert.equal(unsent(s,to).length,0)
assert.equal(unsent(s,place).length,0)
assert.equal(s.tickets.filter(t=>t.place===to)[0].qty,1)
const charge=(qty,v)=>add(makeSale(s,place,qty,0,[{method:'Efectivo',value:v}],v,''))
charge([1,0],10000)
assert.equal(unsent(s,place).length,0)
const stats=()=>serviceStats(s,'2026-12-16','2026-12-16')
assert.equal(stats().count,0)
time+=1800000
charge([1,1],28000)
assert.equal(stats().count,1)
assert.equal(stats().perGuest,19000)
assert.equal(stats().minutes,30)
assert.equal(summary(s).expected,39000)
assert.equal(s.tickets.filter(t=>t.open).length,1)
const pair=promoEvent(s,{kind:'pair',name:'Noche',start:'21:00',end:'02:00',item:0}).rule
const lines=[{...drink,price:12000,basePrice:10000},burger]
assert.equal(discountFor(pair,lines,time),10000)
assert.equal(discountFor(pair,lines,time+4*3600000),0)
assert.equal(discountFor({...pair,kind:'combo',other:3,value:24000},lines,time),4000)
assert.equal(discountFor({kind:'percent',item:null,value:10},lines,time),4200)
assert.equal(discountFor({kind:'loyal',item:3,value:25},lines,time),4500)
assert.throws(()=>authorizeDiscount(s,{discount:1},{},true,time))
assert.throws(()=>promoEvent(s,{kind:'combo',name:'X',item:0,other:0,value:3000}))
const replay=initial()
for(const x of structuredClone(events))apply(replay,x)
assert.deepEqual(replay,root)
assert.deepEqual(auditEvents(events).issues,[])
console.log('OK comandas, traslados, cuentas, estadísticas y promociones nocturnas')
