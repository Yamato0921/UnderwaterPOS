import {price} from './cost.js'
import {tableName} from './tables.js'
import {pdfLines} from './ticket.js'
import {roundsOf,numberOf,roundTime} from './rounds.js'

export function prebill(s,place,rate=0,discount=0,rounds){
 const lines=(s.orders[place]||[]).filter(l=>!rounds||rounds.includes(numberOf(l))),service=s.service?.[place]
 const staff=(s.servers||s.team).find(w=>w.id===service?.worker)
 const paid=s.log.filter(x=>s.paid[place]?.includes(x.id)&&!x.voided&&x.type==='sale')
 const previous=rounds?0:paid.reduce((a,x)=>a+x.value,0)
 const pending=lines.reduce((a,l)=>a+l.qty*l.price,0)
 const net=pending-discount,tip=Math.round(net*rate/100)
 const details=[tableName(s,place),service?.guests&&service.guests+' personas',staff?.name].filter(Boolean).join(' · ')
 const rows=roundsOf(lines,rounds?[]:paid,service?.since).flatMap(g=>[
  [['Ronda '+g.n,roundTime(g.time),g.status].filter(Boolean).join(' · '),null],
  ...g.settled.map(l=>['Pagado · '+(l.basis?'Parte':l.qty+' ×')+' '+l.name+' '+(l.flavor||''),null]),
  ...g.open.map(({l})=>[(l.basis?'Saldo · ':l.qty+' × ')+l.name+(l.flavor?' · '+l.flavor:''),l.qty*l.price]),
  ...(g.amount?[['Subtotal pendiente',g.amount]]:[])
 ])
 const amounts=[...(previous?[['Consumo total',pending+previous],['Consumo ya pagado',-previous]]:[]),
  ...(discount?[['Descuento',-discount]]:[]),['Saldo sin propina',net],...(rate?[['Propina sugerida ('+rate+' %)',tip],['Total sugerido',net+tip]]:[])]
 return {details,rows,amounts,net,tip,due:net+tip,previous,pending}
}
export function prebillPDF(name,address,date,bill){
 const lines=[]
 function push(text,bold=false){
  for(const t of String(text).replace(/\s+/g,' ').match(/.{1,38}(?:\s|$)|.{1,38}/g)||[''])lines.push([t.trim(),bold])
 }
 push(name,true);if(address)push(address)
 push('PRECUENTA · SIN COBRAR',true);push(date);push(bill.details)
 push('Detalle por ronda',true)
 for(const [label,v] of bill.rows){push(label,v==null);if(v!=null)push(price(v))}
 push('---------------------------------')
 for(const [label,v] of bill.amounts)push(label+'   '+price(v),true)
 push('La propina es voluntaria.')
 push('No acredita pago ni es factura.')
 return pdfLines(lines)
}
