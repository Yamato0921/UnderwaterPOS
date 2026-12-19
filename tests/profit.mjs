import assert from 'node:assert/strict'
import {initial,apply} from '../app/model.js'
import {productProfit,saleParts,catalogProfit,targetPrice,estimateProfit} from '../app/profit.js'
import {totals} from '../app/finance.js'
import {workbook} from '../app/excel.js'
import {unzipSync,strFromU8} from 'fflate'

const a={i:0,name:'Granizado',qty:2,price:10000,cost:4000}
const b={i:1,name:'Cerveza',qty:1,price:6000,cost:3500}
const sale={type:'sale',id:1,day:'2026-12-17',place:'Mesa 1',lines:[a,b],value:23999,discount:2001,tip:2500}
const parts=saleParts(sale)
assert.equal(parts[0].discount,1539)
assert.equal(parts[1].discount,462)
assert.equal(parts[0].net+parts[1].net,23999)
const gift={...sale,id:2,value:0,discount:6000,lines:[b],tip:0}
const log=[sale,gift,{...sale,voided:true},{type:'expense',value:1000,day:sale.day}]
const rows=productProfit(log),t=totals(log)
assert.equal(rows[1].profit,-1462)
assert.equal(rows[0].profit,10461)
assert.equal(rows.reduce((n,r)=>n+r.net,0),t.sales)
assert.equal(rows.reduce((n,r)=>n+r.cost,0),t.cost)
assert.equal(productProfit([gift])[0].margin,null)
const promo={...sale,discountRule:{kind:'percent',item:1},value:23000,discount:3000}
assert.deepEqual(saleParts(promo).map(r=>r.discount),[0,3000])
const c={...a,i:2,qty:1,price:7000}
const combo={...sale,lines:[a,b,c],discountRule:{kind:'combo',item:0,other:1},value:29000,discount:4000}
assert.deepEqual(saleParts(combo).map(r=>r.discount),[2500,1500,0])
const pair={...a,extras:[2],basePrice:10000,price:11000,cost:4300}
const root=initial()
apply(root,{type:'promo',rule:{kind:'pair',item:0,name:'Doble'},id:1})
apply(root,{...sale,id:2,lines:[pair,b],value:18000,discount:10000,promoId:1})
apply(root,{type:'promo',remove:1,id:3})
assert.deepEqual(productProfit(root.shops[0].log).map(r=>r.profit),[3400,2500])
const split=[3000,7000].map((price,i)=>({...sale,id:i+1,value:price,discount:0,lines:[{...a,qty:1,price,basis:10000,part:!i,cost:price*.4}]}))
const one=productProfit(split)[0]
assert.equal(one.units,1)
assert.equal(one.profit,6000)
assert.equal(one.margin,60)
const incomplete=productProfit([...split,{...sale,lines:[{...a,cost:null,partialCost:500}],value:20000,discount:0}])[0]
assert.equal(incomplete.known,5000)
assert.equal(incomplete.profit,null)
assert.equal(incomplete.margin,null)
assert.equal(estimateProfit(incomplete,'3500').profit,18000)
assert.equal(incomplete.profit,null)
assert.equal(catalogProfit({...a,buy:6000},[]).margin,40)
assert.equal(targetPrice(6000,35),9231)
assert.equal(targetPrice(null,35),null)
const book=unzipSync(workbook('Demo',sale.day,sale.day,log,t))
const xml=Object.values(book).map(x=>strFromU8(x)).join(' ')
assert.match(xml,/Ganancia por producto/)
assert.match(xml,/10461/)
console.log('OK utilidad por producto, promociones, pagos parciales, simulación y Excel')
