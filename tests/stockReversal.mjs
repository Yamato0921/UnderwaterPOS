import assert from 'node:assert/strict'
import {initial,apply,summary} from '../app/model.js'
import {revision,stockPlan} from '../app/revisions.js'
import {prepare} from '../app/staff.js'
import {makeSale} from '../app/payments.js'
import {costing,unitCost} from '../app/cost.js'
import {purchase} from '../app/finance.js'
import {historyBook} from '../app/history.js'
import {unzipSync,strFromU8} from 'fflate'
const root=initial(),s=root.shops[0],time=Date.parse('2026-12-16T20:00Z'),day='2026-12-16'
const events=[]
function run(data){
 const row={shift:s.shift,...data,time,id:root.rev+1}
 events.push(JSON.stringify(row));apply(root,JSON.parse(events.at(-1)));return row.id
}
const get=id=>s.log.find(e=>e.id===id)
const line=(key,qty,value,unit='ud')=>({key,qty,value,unit})
const buy=rows=>run({type:'purchase',day,method:'Nequi',...purchase(s,rows)})
function edit(ref,rows){
 const before=JSON.stringify(root)
 const event=revision(s,{ref,day,method:'Nequi',version:get(ref).changes?.length||0,action:rows?'correct':'cancel',rows,reason:'Factura incorrecta'},summary(s).expected,time)
 assert.equal(JSON.stringify(root),before)
 return run(event)
}
function sell(i,qty){
 run({type:'order',place:'Mesa 1',lines:[{i,qty,name:'Prueba',price:10000}]})
 return run(makeSale(s,'Mesa 1',[qty],0,[{method:'Nequi',value:qty*10000}],0,''))
}
const hr=(kind,data)=>run(prepare(s,{kind,worker:1,...data},time))
hr('profile',{profile:{id:1,name:'Demo',role:'Equipo',since:day,mode:0,frequency:0,rate:35000,weekend:40000,festive:50000,percent:0,fixed:0,active:true}})
run({type:'open',value:100000})
run({type:'item',item:{...s.items[0],stock:10,buy:1000}})
const first=buy([line('p0',10,30000)])
assert.throws(()=>edit(first,[line('p0',10,30000),line('p0',2,3000)]),/Agrupa/)
const sale=sell(0,3)
hr('consume',{result:'gift',lines:[{i:0,qty:2}]})
const second=buy([line('p0',5,25000)])
sell(0,2)
assert.equal(s.items[0].stock,18)
assert.equal(costing(s.items[0],[]),2750)
const preview=stockPlan(s,get(first),[])
assert.deepEqual(preview.impact[0],{name:s.items[0].name,unit:'ud',from:18,to:8,oldCost:2750,newCost:3000,count:1})
edit(first)
assert.equal(get(second).goods[0].before.stock,5)
assert.equal(get(second).goods[0].avg,3000)
assert.equal(s.items[0].stock,8)
assert.equal(costing(s.items[0],[]),3000)
assert.equal(get(sale).lines[0].cost,2000)
assert.equal(summary(s).purchase,25000)
assert.throws(()=>edit(first))
edit(second,[line('p0',7,35000)])
assert.equal(s.items[0].stock,10)
edit(second)
assert.equal(s.items[0].stock,3)
assert.equal(costing(s.items[0],[]),1000)
run({type:'material',m:{id:0,unit:'kg',name:'Papa',amount:1,stock:2000,loss:20,buy:4000}})
run({type:'item',item:{...s.items[1],amount:1,parts:[{id:0,unit:'g',qty:200}],stock:null}})
const potato=buy([line('m0',2,16000,'kg')])
sell(1,3)
hr('consume',{result:'pending',lines:[{i:1,qty:1}]})
assert.equal(s.ms[0].stock,2800)
edit(potato,[line('m0',500,4000,'g')])
assert.equal(s.ms[0].stock,1600)
assert.ok(Math.abs(unitCost(s.ms[0],s.ms)-14000/2400)<1e-7)
run({type:'order',place:'Mesa 1',lines:[{i:1,qty:7}]})
assert.throws(()=>edit(potato),/pedidos abiertos/)
run({type:'order',place:'Mesa 1',lines:[]})
edit(potato)
assert.equal(s.ms[0].stock,1200)
assert.equal(unitCost(s.ms[0],s.ms),5)
const mixed=buy([line('p0',4,8000),line('m0',1,4000,'kg')])
const sold=sell(0,5)
assert.throws(()=>edit(mixed),/faltante/)
assert.equal(s.ms[0].stock,2000)
assert.equal(get(mixed).voided,undefined)
const record=get(sold)
run({type:'void',ref:sold,lines:record.lines,used:record.used,value:record.value})
edit(mixed)
assert.equal(s.ms[0].stock,1200)
assert.equal(s.items[0].stock,3)
const third=buy([line('p0',2,8000)])
edit(third,[line('p0',3,12000),{...line('new',3,6000,'L'),name:'Mora'}])
sell(0,1)
edit(third)
assert.equal(s.ms[1].stock,0)
assert.equal(s.items[0].stock,2)
const file=historyBook(s.log)
assert.ok(Object.values(unzipSync(file)).map(x=>strFromU8(x)).join('').includes('Compras recalculadas'))
const copy=initial()
for(const event of events)apply(copy,JSON.parse(event))
assert.deepEqual(copy,root)
console.log('OK reversión de inventario')
