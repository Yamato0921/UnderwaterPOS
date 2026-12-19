import {bucket,movementName,totals,stamp,detail,drawer,methods} from './finance.js'
export const paidVia=x=>drawer(x)?methods[0]:x.method
export function methodTotals(rows){
 const amounts=new Map(methods.map(m=>[m,0]))
 for(const x of rows.filter(outgoing)){
 const m=paidVia(x)
 amounts.set(m,(amounts.get(m)||0)+x.value)
 }
 return [...amounts]
}
const clean=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ')
export const outgoing=x=>!x.voided&&(x.type==='expense'||x.type==='purchase')
export const repeated=x=>x.goods.map(g=>({key:(g.mat?'m':'p')+g.id,name:g.name,unit:g.unit,qty:g.qty,value:g.value,...(g.pack?{pack:g.pack}:{})}))
export function duplicate(log,vendor,invoice){
 const n=clean(invoice).replace(/[\s#-]/g,'')
 return n&&log.find(x=>outgoing(x)&&clean(x.vendor)===clean(vendor)&&clean(x.invoice).replace(/[\s#-]/g,'')===n)
}
export function selectRows(log,f){
 return log.filter(x=>outgoing(x)&&(!f.from||stamp(x)>=f.from)&&(!f.to||stamp(x)<=f.to)&&(!f.type||bucket(x)===f.type)&&(!f.method||f.method===paidVia(x))&&(!f.vendor||x.vendor===f.vendor)&&(!f.category||x.category===f.category)&&(!f.q||clean([movementName(x),detail(x),paidVia(x)].join(' ')).includes(clean(f.q)))).sort((a,b)=>stamp(b).localeCompare(stamp(a))||b.id-a.id)
}
export function spending(rows){
 const {expense,purchase,pay,advance,cash,outflow:total}=totals(rows.filter(outgoing))
 const groups=new Map()
 for(const x of rows.filter(outgoing)){
 const k=bucket(x)
 const key=k==='purchase'?'Compras · '+(x.vendor||'Sin proveedor'):k==='expense'?x.category||'Otros gastos':movementName(x)
 groups.set(key,(groups.get(key)||0)+x.value)
 }
 return {expense,purchase,pay,advance,cash,total,groups:[...groups].sort((a,b)=>b[1]-a[1])}
}
