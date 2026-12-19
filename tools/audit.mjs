import {DatabaseSync} from 'node:sqlite'
import {auditEvents} from './financialChecks.mjs'

const db=new DatabaseSync(process.env.DB_PATH||'data/pos.sqlite',{readOnly:true})
try{
 function* events(){
  for(const row of db.prepare('SELECT id,payload FROM events ORDER BY id').iterate())
   yield {...JSON.parse(row.payload),id:row.id}
 }
 const a=auditEvents(events())
 console.log('Eventos',a.events,'· Negocios',a.shops,'· Ventas registradas',a.sales,'· Cierres',a.closes)
 console.log('Costos incompletos',a.missing,'· Cierres sin reporte',a.gaps,'· Diferencias',a.issues.length)
 if(!a.events)console.log('No hay movimientos para contrastar.')
 for(const item of a.pending)console.log(item)
 for(const issue of a.issues)console.log(issue)
 if(a.issues.length||a.gaps)process.exitCode=1
}finally{db.close()}
