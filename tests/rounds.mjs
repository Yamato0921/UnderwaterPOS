import assert from 'node:assert/strict'
import {initial,apply} from '../app/model.js'
import {currentRounds,roundQty,roundFields} from '../app/rounds.js'
import {configuredLine,combine} from '../app/sales.js'
import {makeSale} from '../app/payments.js'
import {dispatch,unsent,removals} from '../app/service.js'
import {tableAction} from '../app/tables.js'
import {prebill,prebillPDF} from '../app/prebill.js'
const root=initial(),s=root.shops[0],place='Mesa 1',to='Mesa 2'
const add=x=>apply(root,{...x,id:root.rev+1,shift:s.shift,time:1700000000000+root.rev})
add({type:'open',value:0})
const first=configuredLine(s,0,1,'Mora'),second={...first,roundNo:2,roundAt:1700000000100}
const lines=combine([first],second)
assert.equal(lines.length,2)
add({type:'order',place,lines})
add(dispatch(s,{place,action:'send'}))
assert.deepEqual(removals(s,place,[first]),[{id:s.tickets[1].id,qty:1}])
const qty=roundQty(lines,[2])
assert.deepEqual(qty,[0,1])
assert.throws(()=>roundQty(lines,[1,1]))
assert.equal(prebill(s,place,10,0,[2]).due,11000)
const payment=makeSale(s,place,qty,0,[{method:'Nequi',value:10000}],0,'')
add(payment)
const id=root.rev
const groups=currentRounds(s,place)
assert.deepEqual(groups.map(g=>g.status),['Pendiente','Pagada'])
assert.throws(()=>roundFields(groups,second,Date.now()))
assert.equal(s.tickets[0].open,1)
assert.equal(s.tickets[1].open,0)
const bill=prebill(s,place)
assert.equal(bill.due,10000)
assert.equal(bill.previous,10000)
assert.ok(bill.rows.some(([label])=>label.includes('Ronda 2')&&label.includes('Pagada')))
assert.match(prebillPDF('Local','','Hoy',bill),/^%PDF/)
add({type:'void',ref:id,lines:payment.lines,used:payment.used})
assert.equal(currentRounds(s,place)[1].status,'Pendiente')
add({type:'order',place:to,lines:[first]})
add(tableAction(s,{action:'transfer',place,to,qty:[1,1]},true))
assert.deepEqual(currentRounds(s,to).map(g=>g.n),[1,2,3])
assert.deepEqual(unsent(s,to),[first])
console.log('OK rondas, precuenta, comandas, reversión y unión de mesas')
