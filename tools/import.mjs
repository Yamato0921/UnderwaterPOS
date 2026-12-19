import {db,catchUp,tx,audit,demand} from '../server/db.mjs'
import {readFileSync} from 'node:fs'
const rows=process.argv.slice(2).flatMap(f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,'')))
demand(Array.isArray(rows)&&rows.length,'Se requiere un arreglo de eventos.')
tx(()=>{
 demand(!db.prepare('SELECT 1 FROM events LIMIT 1').get(),'Destino con datos. Usa una base vacía.')
 const insert=db.prepare('INSERT INTO events(id,payload) VALUES(?,?)')
 for(const [i,row] of rows.entries()){
 const e=typeof row.payload==='string'?JSON.parse(row.payload):row.payload||row
 demand(row.id===i+1&&e&&['historical','kitchen','promo','table','revise','staff','open','close','order','sale','item','expense','void','material','example','shop','purchase','supplier'].includes(e.type),'Secuencia incorrecta')
 insert.run(row.id,JSON.stringify({...e,id:row.id}))
 }
 const state=catchUp()
 audit('consola','import',state.rev)
 console.log(state.rev,'eventos verificados en',state.shops.length,'negocios')
})
