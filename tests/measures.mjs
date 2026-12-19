import assert from 'node:assert/strict'
import {initial,apply} from '../app/model.js'
import {purchase,detail} from '../app/finance.js'
import {revision} from '../app/revisions.js'
import {needs,unitCost,costing,shortage} from '../app/cost.js'
import {repeated} from '../app/spendingMath.js'
import {makeSale} from '../app/payments.js'
import {convert,measure,changeUnit,stockLabel,inventoryRows} from '../app/measures.js'
import {auditEvents} from '../tools/financialChecks.mjs'
const root=initial(),s=root.shops[0],day='2026-12-16',time=Date.parse(day+'T21:00Z'),events=[]
function add(data){
 const event={...data,time,shift:s.shift,id:root.rev+1}
 events.push(structuredClone(event))
 apply(root,event)
 return event.id
}
const buy=row=>add({type:'purchase',day,method:'Nequi',...purchase(s,[row])})
const change=(ref,rows)=>add(revision(s,{ref,day,method:'Nequi',version:s.log.find(x=>x.id===ref).changes?.length||0,action:rows?'correct':'cancel',rows,reason:'Factura'},0,time))
const bottle={key:'new',name:'Jarabe',qty:3,value:45000,unit:'ml',pack:{kind:'botella',unit:'ml',size:750}}
assert.equal(convert(1.25,'kg','g'),1250)
assert.throws(()=>convert(1,'kg','ml'))
assert.equal(changeUnit(bottle,'L').pack.size,.75)
assert.equal(measure(bottle,10).received,2025)
assert.throws(()=>measure({...bottle,qty:1.5}))
assert.throws(()=>measure({...bottle,pack:{...bottle.pack,size:0}}))
assert.throws(()=>measure({...bottle,unit:'g',pack:{...bottle.pack,unit:'g'}}))
const first=buy(bottle)
assert.match(detail(s.log[0]),/Botella de 750 ml/)
assert.equal(s.ms[0].stock,2250)
assert.equal(unitCost(s.ms[0],s.ms),20)
assert.deepEqual(repeated(s.log[0])[0],{...bottle,key:'m0'})
const second=buy({...bottle,key:'m0',qty:1,value:30000,pack:{...bottle.pack,size:1000}})
change(first,[{...bottle,key:'m0',qty:2,value:30000}])
assert.equal(s.ms[0].stock,2500)
assert.equal(unitCost(s.ms[0],s.ms),24)
assert.match(stockLabel(s.ms[0]),/2 botellas.*500 ml/)
change(second)
assert.equal(s.ms[0].stock,1500)
assert.equal(s.ms[0].pack.size,750)
buy({key:'new',unit:'kg',name:'Azúcar',qty:2,pack:{kind:'bolsa',size:1.5,unit:'kg'},value:9000})
assert.equal(s.ms[1].stock,3000)
const box={key:'p3',qty:2,unit:'ud',pack:{kind:'caja',size:24,unit:'ud'},value:96000}
assert.throws(()=>buy({...box,pack:{...box.pack,size:1.2}}))
buy(box)
assert.equal(s.items[3].stock,48)
assert.equal(costing(s.items[3],s.ms),2000)
add({type:'item',item:{...s.items[0],amount:1,parts:[{id:0,unit:'L',qty:.05},{id:1,unit:'g',qty:10}]}})
const lines=[{i:0,name:'Bebida',price:10000,qty:2},{i:3,name:'Reventa',price:18000,qty:1}]
assert.deepEqual(needs(lines,s.items,s.ms),{0:100,1:20})
assert.ok(shortage([{i:0,qty:31}],s))
const place='Mesa 1'
add({type:'open',value:0})
add({type:'order',place,lines})
assert.equal(inventoryRows(s).find(x=>x.key==='m0').free,1400)
assert.equal(inventoryRows(s).find(x=>x.key==='p3').free,47)
const sale=makeSale(s,place,[2,1],0,[{method:'Nequi',value:38000}],0,'')
add(sale)
assert.equal(s.ms[0].stock,1400)
assert.equal(s.ms[1].stock,2980)
assert.equal(s.items[3].stock,47)
assert.equal(sale.lines[0].cost,1030)
assert.throws(()=>change(first))
assert.deepEqual(auditEvents(events).issues,[])
console.log('OK medidas, presentaciones, promedio, reservas y consumo')
