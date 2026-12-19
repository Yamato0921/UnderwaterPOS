import {price} from './cost.js'
import {stamp} from './finance.js'
import {portions,byMethod} from './payments.js'
import {time,ref} from './history.js'
// Narrow printable receipts, with a separate page for each 45 lines.
export function ticket(shop,x){
 const lines=[]
 const push=(t='',bold=false)=>{
 for(const line of String(t).replace(/\s+/g,' ').match(/.{1,39}(?:\s|$)|.{1,39}/g)||[''])lines.push([line.trim(),bold])
 }
 push(shop.name,true);if(shop.address)push(shop.address)
 push('Recibo interno '+ref(x.num),true);push(stamp(x)+'  '+time(x));push((x.tableName||x.place)+'  /  Cuenta '+ref(x.bill))
 if(x.voided)push('ANULADO',true)
 push()
 for(let l of x.lines){push((l.roundNo?'Ronda '+l.roundNo+' · ':'')+(l.basis?'Parte · ':'')+l.name+' '+(l.flavor||''),true);push(l.qty+' x '+price(l.price)+'  =  '+price(l.qty*l.price))}
 if(x.discount)push('Descuento  '+price(x.discount))
 if(x.promoName)push(x.promoName)
 if(x.method==='Cortesía')push('Cortesía',true)
 if(x.tip){push('Consumo  '+price(x.value));push('Propina voluntaria  '+price(x.tip))}
 push('TOTAL  '+price(x.value+(x.tip||0))+' COP',true)
 for(let p of portions(x))push(p.method+'  '+price(p.value))
 if(byMethod(x,'Efectivo')){push('Recibido  '+price(x.received));push('Cambio  '+price(x.received-byMethod(x,'Efectivo')))}
 if(x.note)push(x.note)
 push();push('Control interno. No es factura electrónica ni documento equivalente DIAN.')
 return pdfLines(lines)
}
export function pdfLines(lines){
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','',...['Courier','Courier-Bold'].map(f=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>')]
 const ids=[]
 while(lines.length){
 const chunk=lines.splice(0,45),h=chunk.length*14+42
 const stream=chunk.map(([t,b],j)=>'BT /F'+(b?2:1)+' 10 Tf 14 '+(h-22-j*14)+' Td <'+Array.from(t,c=>(c.charCodeAt(0)>255?63:c.charCodeAt(0)).toString(16).padStart(2,'0')).join('')+'> Tj ET\n').join('')
 const n=objs.length+1;ids.push(n+' 0 R')
 objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 268 '+h+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(n+1)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')
 }
 objs[1]='<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.join(' ')+'] >>'
 let data='%PDF-1.4\n',table='0000000000 65535 f \n'
 objs.forEach((o,i)=>{table+=String(data.length).padStart(10,'0')+' 00000 n \n';data+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
 return data+'xref\n0 '+(objs.length+1)+'\n'+table+'trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R >>\nstartxref\n'+data.length+'\n%%EOF'
}
