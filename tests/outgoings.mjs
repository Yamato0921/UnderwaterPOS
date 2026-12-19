import assert from 'node:assert/strict'
import {selectRows,spending,duplicate,repeated} from '../app/spendingMath.js'
import {purchase} from '../app/finance.js'
import {apply,initial,summary} from '../app/model.js'
const root=initial(),s=root.shops[0]
const run=e=>apply(root,{time:Date.now(),id:root.rev+1,shift:s.shift,...e})
run({type:'open',value:100000})
run({type:'expense',value:35000,category:'Pago a trabajadores',method:'Efectivo de caja'})
const first=purchase(s,[{key:'new',name:'Líquido',qty:5,unit:'L',value:85000}])
run({type:'purchase',vendor:'Distribuidor',method:'Transferencia',invoice:'F-002',...first})
assert.ok(duplicate(s.log,'distribuidor ','f002'))
assert.ok(!duplicate(s.log,'otro','f002'))
assert.equal(selectRows(s.log,{q:'liquido'}).length,1)
const rows=selectRows(s.log,{})
assert.equal(spending(rows).total,120000)
assert.equal(spending(rows).cash,35000)
assert.equal(summary(s).expected,65000)
const next=purchase(s,repeated(first))
assert.equal(s.ms[0].stock,5000)
run({type:'purchase',method:'Nequi',...next})
assert.equal(s.ms[0].stock,10000)
assert.equal(summary(s).expected,65000)
console.log('OK')
import {methodTotals} from '../app/spendingMath.js'
run({type:'expense',method:'Tarjeta',value:6000})
run({type:'expense',method:'Efectivo externo',value:3000})
assert.deepEqual(Object.fromEntries(methodTotals(s.log)),{'Efectivo de caja':35000,'Efectivo externo':3000,Nequi:85000,Transferencia:85000,Tarjeta:6000})
assert.equal(summary(s).expected,65000)
assert.equal(selectRows(s.log,{method:'Nequi'}).length,1)
assert.equal(selectRows([{type:'expense',time:1,value:5000}],{method:'Efectivo de caja'}).length,1)
