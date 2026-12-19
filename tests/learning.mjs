import assert from 'node:assert/strict'
import {forRole,paths,searchGuides} from '../app/guides.js'
import {correct,drills} from '../app/practice.js'
const all=forRole('admin')
for(const [q,id] of [
 ['¿Cómo borro una cerveza?','remove'],['¿Cómo le pago a un mesero?','staff'],
 ['¿Dónde veo cuánto gané ayer?','profit'],['¿Cómo cambio el precio de un producto?','product'],
 ['inventaro','stock'],['repetir ronda','round'],['abrir caja','cash']
])assert.equal(searchGuides(all,q)[0]?.id,id,q)
for(const role of ['admin','cajero','mesero']){
 const list=forRole(role)
 assert.ok(paths[role].slice(1).every(id=>list.some(g=>g.id===id)))
 if(role!=='admin')assert.ok(list.every(g=>g.tab===1||g.tab===0))
 if(role==='mesero')assert.ok(!list.some(g=>g.id==='pay'))
 for(const item of drills(role)){
  assert.ok(item.steps.length>=3)
  for(const step of item.steps){
   assert.ok(correct(step,String(step.answer)))
   assert.ok(!correct(step,''))
   if(step.choices)assert.ok(step.choices.includes(step.answer))
  }
 }
}
assert.equal(drills('admin').length,6)
assert.equal(drills('cajero').length,5)
assert.equal(drills('mesero').length,3)
console.log('OK guías por cargo, búsquedas y ejercicios')
