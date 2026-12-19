import {categoryLabel,bucket,movementName,stamp,day,detail,saleCost} from './finance.js'
import {methodText,pays,byMethod} from './payments.js'
import {packSheets} from './excel.js'
import {measureLabel} from './measures.js'
export const kinds={labor:'Personal',sale:'Venta',purchase:'Compra',expense:'Gasto',void:'Anulación',open:'Apertura',close:'Cierre',cashMove:'Movimiento de caja'}
export const state=x=>x.type==='cashMove'?(x.kind==='deposit'?'Entrada':'Retiro'):x.type==='tipOut'?'Entregada':x.voided&&x.type!=='sale'?'Anulado':x.changes?.length?'Corregido':x.staffUse?'Consumo':bucket(x)==='pay'?'Pagos al personal':bucket(x)==='advance'?'Adelanto':x.type==='sale'?x.voided?'Anulada':'Pagada':x.type==='close'?x.diff===0?'Cuadrada':x.diff>0?'Sobrante':'Faltante':({labor:'Ganado',open:'Abierta',void:'Anulación',expense:'Gasto',purchase:'Compra'})[x.type]
export const number=x=>x.num||x.reference
export const ref=n=>'#'+String(n).padStart(4,'0')
export const medium=x=>methodText(x)||(['expense','purchase','cashMove'].includes(x.type)?'Efectivo':'—')
export const time=x=>new Date(x.time).toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'})
export const label=x=>x.type==='cashMove'?(x.kind==='deposit'?'Entrada a caja':'Retiro de caja'):x.type==='sale'?x.tableName||x.place:x.type==='close'?'Turno '+x.shift:x.type==='open'?'Efectivo inicial':x.type==='void'?x.note||'Anulación':x.category==='Inventario'?x.vendor||x.goods?.[0]?.name:categoryLabel(x.category)||x.note
export const shift=x=>x.type==='open'?x.id:x.shift||'—'
export const range=(period,today)=>{
 const t=Date.parse(today+'T12:00Z'),ago=n=>day(t-n*86400000)
 if(period==='Ayer')return [ago(1),ago(1)]
 if(period==='Hoy')return [today,today]
 if(period==='Esta semana')return [ago((new Date(t).getUTCDay()+6)%7),today]
 if(period==='Este mes')return [today.slice(0,8)+'01',today]
 return ['','']
}
const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function match(x,f){
 const date=stamp(x)
 if(f.from&&date<f.from||f.to&&date>f.to||f.place&&(x.tableName||x.place)!==f.place||f.status&&state(x)!==f.status)return false
 if(f.method){
 const method=x.method||medium(x)
 if(method!==f.method&&!(f.method==='Efectivo'&&method.startsWith('Efectivo'))&&!x.payments?.some(p=>p.method===f.method))return false
 }
 const q=norm(f.q)
 if(!q)return true
 if(/^#?\d+$/.test(q))return (number(x)??x.id)===Number(q.replace('#',''))
 return norm([detail(x),x.tableName,x.id,x.changes?.map(c=>c.reason).join(' '),x.reason,x.customer,movementName(x)||kinds[x.type],medium(x),state(x),x.bill?'cuenta '+ref(x.bill):''].join(' ')).includes(q)
}
export function stats(rows){
 const data={pay:[0,0],advance:[0,0],labor:[0,0],staffUse:[0,0],sale:[0,0],expense:[0,0],purchase:[0,0],void:[0,0]}
 for(const x of rows){
 const kind=x.voided&&['purchase','expense'].includes(x.type)?'void':x.voided?null:bucket(x)
 if(data[kind]){data[kind][0]+=x.value;data[kind][1]++}
 }
 return data
}
export function sortRows(rows,order){
 const chrono=(x,y)=>stamp(x).localeCompare(stamp(y))||x.time-y.time||x.id-y.id
 return [...rows].sort((a,b)=>order==='asc'?chrono(a,b):order==='max'?b.value-a.value||chrono(b,a):order==='min'?a.value-b.value||chrono(b,a):chrono(b,a))
}
export function historyCSV(rows){
 const cell=v=>typeof v==='number'?String(v).replace('.',','):'"'+String(v??'').replaceAll('"','""').replace(/^[\s=+@-]/,"'$&")+'"'
 const header='Movimiento;Fecha del informe;Jornada comercial;Fecha calendario;Registro;Turno;Recibo;Pedido;Medio;Valor COP;Estado;Detalle;Diferencia;Propina;Costo;Ganancia bruta'
 return [header,...rows.map(x=>{
 const c=saleCost(x)
 const registration=new Date(x.time).toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bogota'})
 return [movementName(x)||kinds[x.type],stamp(x),x.businessDay,x.calendarDay,registration,shift(x),number(x),x.tableName||x.place,medium(x),x.value,state(x),detail(x),x.diff,x.type==='sale'&&!x.voided?x.tip||0:null,c,c==null?null:x.value-c].map(cell).join(';')
 })].join('\r\n')
}
export function historyBook(rows){
 const sheets={Historial:[['Fecha del informe','Hora','Tipo','Recibo','Cuenta','Turno','Puesto','Estado','Medio','Valor COP','Descripción','Motivo de anulación','Costo','Ganancia bruta',...pays,'Ventas del turno','Esperado','Contado','Diferencia','Fecha de registro','Jornada comercial','Fecha calendario','Propina recibida'],...rows.map(x=>{
 const c=saleCost(x)
 return [stamp(x),time(x),movementName(x)||kinds[x.type],number(x),x.bill,shift(x),x.tableName||x.place,state(x),medium(x),x.value,detail(x),x.reason||(x.type==='void'?x.note:''),c,c!=null&&!x.voided?x.value-c:null,...pays.map(m=>x.type==='sale'&&!x.voided?byMethod(x,m):null),x.report?.sales,x.report?.expected,x.report?x.value:null,x.diff,day(x.time),x.businessDay,x.calendarDay,x.type==='sale'&&!x.voided?x.tip||0:null]
 })],Cambios:[['Movimiento','Cambio','Acción','Fecha','Hora','Motivo','Valor anterior','Medio anterior','Factura anterior','Detalle anterior'],...rows.flatMap(x=>(x.changes||[]).map(c=>[x.id,c.id,c.action==='cancel'?'Anulación':'Corrección',day(c.time),time(c),c.reason,c.before.value,c.before.method,c.before.invoice,detail(c.before)]))],Inventario:[['Compra','Cambio','Fecha','Artículo','Unidad','Antes','Después','Costo anterior','Costo nuevo','Compras recalculadas'],...rows.flatMap(x=>(x.changes||[]).flatMap(c=>(c.before.inventory||[]).map(g=>[x.id,c.id,day(c.time),g.name,g.unit,g.from,g.to,g.oldCost,g.newCost,g.count])))],Productos:[['Fecha','Movimiento','Recibo','Estado','Artículo','Cantidad','Medida','Precio unitario','Subtotal'],...rows.flatMap(x=>(x.lines||x.goods||[]).map(l=>[stamp(x),x.id,number(x),state(x),[l.basis?'Parte ·':'',l.name,l.flavor].filter(Boolean).join(' '),l.part?0:l.qty,measureLabel(l)||'ud',l.price??l.value/l.qty,l.value??l.price*l.qty]))]}
 return packSheets(sheets)
}
export function saveFile(bytes,name,type){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
