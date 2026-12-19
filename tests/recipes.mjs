import assert from 'node:assert/strict'
import {initial,apply} from '../app/model.js'
import {configuredLine,availability} from '../app/sales.js'
import {recipeReport,copyFormula} from '../app/recipes.js'
import {purchase} from '../app/finance.js'
import {makeSale} from '../app/payments.js'
import {costing} from '../app/cost.js'

const root=initial(),s=root.shops[0],place='Mesa 1'
const add=data=>apply(root,{...data,id:root.rev+1,time:1700000000000+root.rev,shift:s.shift})
const part=(id,qty,unit='ml')=>({id,qty,unit})
const material=m=>add({type:'material',m:{id:s.ms.length,...m}})
material({name:'Pulpa',unit:'kg',amount:1,buy:9000,stock:900,loss:10})
material({name:'Licor',unit:'ml',amount:750,buy:45000,stock:750})
material({name:'Vaso',unit:'ud',amount:20,buy:8000,stock:20})
material({name:'Mezcla',unit:'L',amount:1,parts:[part(0,500,'g')],extra:1000,stock:null})
const p={...s.items[0],unit:'ud',amount:2,parts:[part(3,360),part(1,60),part(2,2,'ud')],extra:200}
add({type:'item',item:p})
const big=copyFormula(p,2)
assert.deepEqual(big.parts.map(l=>l.qty),[720,120,2])
assert.deepEqual(p.parts.map(l=>l.qty),[360,60,2])
assert.equal(big.extra,200)
const report=recipeReport(p,s)
assert.equal(report.other,280)
assert.equal(report.cost,3380)
assert.equal(report.batch,6760)
assert.equal(report.available,10)
assert.deepEqual(report.limiting,['Pulpa'])
assert.equal(report.ingredients[0].qty,90)
assert.equal(availability(s)[0],10)
add({type:'open',value:0})
add({type:'order',place,lines:[configuredLine(s,0,2,'Mango')]})
assert.equal(availability(s)[0],8)
const sale=makeSale(s,place,[2],0,[{method:'Nequi',value:20000}],0,'')
add(sale)
const ref=root.rev
assert.equal(s.log[0].lines[0].cost,3380)
assert.deepEqual(sale.used,{0:180,1:60,2:2})
assert.equal(availability(s)[0],8)
add({type:'purchase',method:'Nequi',...purchase(s,[{key:'m1',qty:690,unit:'ml',value:55200}])})
assert.equal(recipeReport(p,s).cost,3680)
assert.equal(costing(p,s.ms),3680)
assert.equal(s.log.find(x=>x.id===ref).lines[0].cost,3380)
add({type:'void',ref,lines:sale.lines,used:sale.used,value:sale.value})
assert.equal(s.ms[0].stock,900)
assert.equal(s.ms[1].stock,1440)
assert.equal(s.ms[2].stock,20)
assert.equal(availability(s)[0],10)
const nested={...p,parts:[...p.parts,part(0,20,'g')]}
assert.equal(recipeReport(nested,s).ingredients[0].qty,100)
assert.equal(recipeReport(nested,s).available,9)
const untracked={...s,ms:s.ms.map(m=>({...m,stock:null}))}
assert.equal(recipeReport(p,untracked).available,null)
assert.equal(recipeReport(p,untracked).untracked,3)
console.log('OK recetas por tamaño, preparaciones, reservas, recálculo y devolución')
