import {day,methods} from './finance.js'
import {tipBalance} from './payments.js'
import {shortage,needs,costing,price,pricedLine,stockLines} from './cost.js'
export const modes=['Por turno','Por hora','Por día','Sueldo fijo mensual','Comisión','Fijo + comisión']
export const periods=['Diario','Semanal','Quincenal','Mensual']
export const statuses=['Trabajó','Llegada tarde','Medio turno','Doble turno','Especial','Faltó','Descanso']
export const labels={resolve:'Cierre de consumo',plan:'Jornada programada',cancel:'Programación cancelada',profile:'Perfil',start:'Entrada',finish:'Jornada',bonus:'Bonificación',advance:'Adelanto',pay:'Pago',tip:'Propina entregada',consume:'Consumo',salary:'Sueldo mensual',adjust:'Ajuste'}
export const clock=t=>new Date(t-18000000).toISOString().slice(11,16)
export const dateOf=(date,time)=>Date.parse(date+'T'+time+':00-05:00')
export const nowDay=()=>day(Date.now())
export const workDay=s=>s.shift?day(s.log.find(x=>x.id===s.shift).time):nowDay()
export const fixed=w=>[3,5].includes(w.mode)
export const earns=['finish','bonus','salary','adjust']
export const disbursed=['advance','pay']
export const sum=(a,fn=x=>x.value)=>a.reduce((n,x)=>n+fn(x),0)
export const worked=x=>x.kind==='finish'&&statuses.indexOf(x.status)<5
export const rowsFor=(s,id)=>s.hr.filter(x=>x.worker===id)
export const unpaid=(s,id)=>balance(rowsFor(s,id)).due
export function balance(rows){
 const total=k=>sum(rows.filter(x=>x.kind===k))
 const earned=sum(rows.filter(x=>earns.includes(x.kind))),paid=total('pay'),advance=total('advance')
 const deducted=sum(rows,x=>x.deduction||0)
 return {earned,paid,advance,deducted,bonus:total('bonus'),tips:total('tip'),consumption:total('consume'),days:rows.filter(worked).length,due:earned-paid-advance-deducted}
}
export function deadline(d,p){
 const dt=new Date(d+'T12:00Z'),n=dt.getUTCDate()
 if(p===1)dt.setUTCDate(n+(7-dt.getUTCDay())%7)
 if(p===2&&n<=15)dt.setUTCDate(15)
 else if(p>=2)dt.setUTCMonth(dt.getUTCMonth()+1,0)
 return dt.toISOString().slice(0,10)
}
export function dueDate(s,w){
 const rows=rowsFor(s,w.id)
 let credit=sum(rows,x=>x.deduction||0)+sum(rows,x=>disbursed.includes(x.kind)?x.value:earns.includes(x.kind)&&x.value<0?-x.value:0)
 const charges=rows.filter(x=>earns.includes(x.kind)&&x.value>0)
  .map(x=>({due:deadline(x.day,x.frequency??w.frequency),value:x.value}))
  .sort((a,b)=>a.due.localeCompare(b.due))
 for(const charge of charges){
  credit-=charge.value
  if(credit<0)return charge.due
 }
 return null
}
export function estimate(w,d,status='Trabajó',minutes=0,holiday=false,sales=0,special=0){
 const dow=new Date(d+'T12:00Z').getUTCDay()
 const rate=holiday?w.festive:dow===0||dow===6?w.weekend:w.rate
 const factor=status==='Doble turno'?2:status==='Medio turno'?0.5:1
 const base=status==='Especial'?special:w.mode===1?rate*minutes/60:w.mode<3?rate*factor:0
 const commission=w.mode>=4?Math.round(sales*w.percent/100):0
 return statuses.indexOf(status)>=5?0:Math.round(base+commission)
}
function assert(ok,msg){if(!ok)throw Error(msg)}
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999
export function pending(s){
 const closed=new Set(s.hr.map(x=>x.planId).filter(Boolean))
 return s.hr.filter(x=>x.kind==='plan'&&!closed.has(x.id)).sort((a,b)=>a.enter-b.enter)
}
export function interval(date,enter,end){
 const from=dateOf(date,enter),to=dateOf(date,end)+(end<enter?86400000:0)
 return [from,to,Math.round((to-from)/60000)]
}
export const outcomes={pending:'Pendiente',gift:'Cortesía',deduct:'Descontado del saldo',previous:'Ya descontado antes',paid:'Pagado aparte'}
export const tariffs={retail:'Precio de venta',cost:'Al costo',discount:'Con descuento'}
export function productLine(s,l){
 const p=s.items[l.i]
 assert(p&&!p.hidden&&valid(l.qty)&&l.qty>0,'Revisa el producto y la cantidad.')
 return {i:p.i,name:[p.name,p.variant].filter(Boolean).join(' · '),price:p.price,qty:l.qty,flavor:String(l.flavor||'').slice(0,60),cost:costing(p,s.ms)}
}
export function quote(lines,tariff,percent){
 const retail=sum(lines,l=>l.price*l.qty),cost=lines.every(l=>Number.isFinite(l.cost))?Math.round(sum(lines,l=>l.cost*l.qty)):null
 return {retail,cost,amount:tariff==='cost'?cost:tariff==='discount'?Math.round(retail*(100-percent)/100):retail}
}
export function outcome(x){return x.closed?.result||x.result||'pending'}
export function payReview(s,id,choices={},today=nowDay()){
 const history=rowsFor(s,id),last=history.findIndex(x=>x.after===0)
 const period=last<0?history:history.slice(0,last)
 const uses=history.filter(x=>x.kind==='consume'&&outcome(x)==='pending').map(x=>({
 ref:x.id,day:x.day,amount:x.charge??x.value,result:choices[x.id]||'',
 description:x.lines.map(l=>l.qty+' × '+[l.name,l.flavor].filter(Boolean).join(' ')).join(', '),
 tariff:x.tariff||'retail',percent:x.percent||0
 }))
 const deduction=sum(uses,x=>x.result==='deduct'?x.amount:0)
 const before=balance(history).due
 return {uses,deduction,before,net:before-deduction,period:balance(period),from:period.reduce((d,x)=>d<x.day?d:x.day,today)}
}
export function prepare(s,a,t=Date.now()){
 const today=day(t),w=s.team.find(v=>v.id===a.worker),d=a.day||today
 const e={type:'staff',kind:a.kind,worker:a.worker,day:d,note:(a.note||'').trim().slice(0,200),value:0}
 assert(labels[a.kind]&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dateOf(d,'00:00'))&&day(dateOf(d,'00:00'))===d&&(a.kind==='plan'||d<=today),'Revisa la fecha.')
 if(a.kind==='profile'){
 const p=a.profile
 assert(p.name.trim()&&p.role.trim()&&modes[p.mode]&&periods[p.frequency]&&p.since&&p.since<=today,'Completa el perfil y la fecha de ingreso.')
 assert([p.rate,p.weekend,p.festive,p.fixed].every(valid)&&Number.isFinite(p.percent)&&p.percent>=0&&p.percent<=100,'Revisa las tarifas y la comisión.')
 assert((p.mode>=3||p.rate>0)&&(!fixed(p)||p.fixed>0)&&(p.mode<4||p.percent>0),'Ingresa los valores acordados para esta modalidad.')
 assert(!s.team.some(b=>b.id!==p.id&&b.name.toLowerCase()===p.name.toLowerCase()),'Ya existe ese nombre. Agrega el apellido.')
 assert(p.id===a.worker&&(w||p.id===s.team.length+1),'Perfil desactualizado.')
 assert(!s.onDuty[p.id]||p.active,'Finaliza su turno antes de desactivarlo.')
 assert(!w||e.note,'Escribe el motivo del cambio.')
 return {...e,profile:p,previous:w||null,name:p.name}
 }
 assert(w,'Selecciona un trabajador.')
 e.name=w.name;e.frequency=w.frequency
 if(a.kind==='cancel'){
 const plan=pending(s).find(x=>x.id===a.planId&&x.worker===w.id)
 assert(plan,'La programación ya se resolvió.')
 return {...e,planId:plan.id,note:[plan.day,clock(plan.enter)+' – '+clock(plan.exit),e.note].filter(Boolean).join(' · ')}
 }
 if(a.kind==='plan'){
 const minutes=(a.exit-a.enter)/60000
 assert(w.active&&d>=w.since&&Number.isFinite(a.enter)&&day(a.enter)===d&&minutes>0&&minutes<1440&&a.exit>t,'Revisa el horario. La salida programada debe ser futura y distinta de la entrada.')
 assert(!pending(s).some(x=>x.worker===w.id&&(x.day===d||a.enter<x.exit&&a.exit>x.enter)),'Ya hay una programación para esa jornada o ese horario. Cancélala antes de reemplazarla.')
 assert(!rowsFor(s,w.id).some(x=>x.kind==='finish'&&(x.day===d||worked(x)&&a.enter<x.exit&&a.exit>x.enter)),'Ya hay una jornada registrada en esa fecha u horario.')
 return {...e,enter:a.enter,exit:a.exit,minutes,status:'Pendiente',holiday:!!a.holiday}
 }
 if(a.kind==='start'){
 assert(s.shift&&w.active&&!s.onDuty[w.id]&&d>=w.since&&d===workDay(s),'Revisa la jornada y el trabajador.')
 assert(Number.isFinite(a.enter)&&a.enter<=t+60000&&a.enter>=dateOf(d,'00:00'),'Revisa la hora de entrada.')
 return {...e,enter:a.enter,profile:w}
 }
 if(a.kind==='finish'){
 const planned=pending(s).find(x=>x.worker===w.id&&x.day===d)
 assert(!a.planId||planned?.id===a.planId,'Esta programación ya cambió.')
 assert(!planned||planned.enter<=t,'Todavía no empieza la jornada programada.')
 if(planned)e.planId=planned.id
 const active=s.onDuty[w.id],p=active?.profile||w
 assert(!active||active.day===d,'Finaliza primero la jornada abierta.')
 assert(d>=p.since&&statuses.includes(a.status),'Revisa la fecha y asistencia.')
 const off=statuses.indexOf(a.status)>=5
 const minutes=off?0:Math.round((a.exit-a.enter)/60000)
 assert(off||minutes>0&&minutes<=1440&&a.exit<=t&&a.enter>=dateOf(d,'00:00'),'Revisa entrada y salida. La duración debe ser de hasta 24 horas y la salida no puede ser futura.')
 const past=rowsFor(s,w.id).filter(x=>x.kind==='finish')
 assert(!past.some(x=>x.day===d&&(p.mode===2||off||!worked(x))||!off&&worked(x)&&a.enter<x.exit&&a.exit>x.enter),'Hay una jornada duplicada o con horarios superpuestos.')
 assert(valid(a.sales)&&valid(a.special),'Revisa los valores.')
 const value=estimate(p,d,a.status,minutes,a.holiday,a.sales,a.special)
 assert(valid(value),'Valor de turno inválido.')
 return {...e,value,status:a.status,enter:off?null:a.enter,exit:off?null:a.exit,minutes,holiday:a.holiday,sales:a.sales,special:a.special,profile:p,frequency:p.frequency,entered:!!active}
 }
 if(a.kind==='consume'||a.kind==='resolve'){
 const existing=a.kind==='resolve',old=existing&&rowsFor(s,w.id).find(x=>x.id===a.ref&&x.kind==='consume')
 let lines
 if(existing){
 assert(old&&outcome(old)==='pending','Este consumo ya fue resuelto o no corresponde a la persona.')
 lines=old.lines
 }else{
 assert(w.active,'Selecciona un trabajador activo.')
 if(a.place){
 assert(s.orders[a.place]?.length&&!s.paid[a.place]?.length,'Usa un pedido separado sin pagos previos.')
 lines=s.orders[a.place].map(l=>pricedLine(l,s))
 }else{
 assert(Array.isArray(a.lines)&&a.lines.length,'Agrega un producto.')
 lines=a.lines.map(l=>productLine(s,l))
 }
 const reserved=Object.entries(s.orders).filter(([k])=>k!==a.place).flatMap(([,v])=>v)
 assert(!shortage([...lines,...reserved],s),'No hay suficiente inventario. Revisa también los pedidos abiertos.')
 }
 const result=a.result||'pending',tariff=a.tariff||'retail',percent=tariff==='discount'?a.percent:0
 assert(Object.hasOwn(outcomes,result)&&Object.hasOwn(tariffs,tariff)&&(!existing||result!=='pending'),'Elige cómo registrar el consumo.')
 assert(tariff!=='discount'||Number.isFinite(percent)&&percent>0&&percent<100,'Usa un descuento entre 0 y 100 %, o elige cortesía.')
 const {retail,cost,amount}=quote(lines,tariff,percent)
 const charge=result==='gift'?0:amount
 assert(valid(charge)&&valid(retail),'Falta el costo de algún producto. Revisa su ficha o usa otra tarifa.')
 const deduction=result==='deduct'?charge:0
 if(result==='deduct'){
 assert(a.confirmed&&deduction>0,'Confirma el descuento acordado con el trabajador.')
 assert(deduction<=unpaid(s,w.id),'El saldo no alcanza. Deja este consumo pendiente hasta que haya saldo.')
 }
 const data={...e,result,tariff,percent,charge,deduction,retail,cost,status:outcomes[result]}
 return existing?{...data,ref:old.id,value:0}:{...data,place:a.place||null,lines,used:needs(lines,s.items,s.ms),value:retail}
 }
 if(a.kind==='salary'){
 assert(fixed(w)&&a.month>=w.since.slice(0,7)&&a.month<=today.slice(0,7)&&!rowsFor(s,w.id).some(x=>x.kind==='salary'&&x.month===a.month),'Revisa el mes. El fijo solo se registra una vez por mes.')
 return {...e,value:w.fixed,month:a.month,day:a.month===today.slice(0,7)?today:deadline(a.month+'-01',3)}
 }
 if(a.kind==='tip'){
 const ids=[...new Set(a.people)]
 assert(valid(a.value)&&ids.length&&a.value>=ids.length&&ids.every(id=>s.team.some(p=>p.id===id&&(p.active||a.source==='account'&&a.tipWorker===id))),'Indica el valor y las personas.')
 if(a.source==='account'){
 const worker=a.tipWorker||0
 assert(!worker||ids.length===1&&ids[0]===worker,'La propina asignada corresponde a esa persona.')
 assert(a.value<=tipBalance(s,worker),'El valor supera las propinas pendientes.')
 assert(methods.includes(a.method)&&(a.method!==methods[0]||s.shift),'Revisa la caja y el medio de entrega.')
 return {...e,value:a.value,people:ids,source:'account',tipWorker:worker,method:a.method}
 }
 return {...e,value:a.value,people:ids}
 }
 if(disbursed.includes(a.kind)){
 const pay=a.kind==='pay',choices=pay?a.choices||{}:{}
 const {before,uses,period,from,deduction:discount}=payReview(s,w.id,choices,today)
 const deduction=pay?discount:0,net=before-deduction
 if(pay){
 assert(Object.keys(choices).length===uses.length&&uses.every(u=>Object.hasOwn(outcomes,u.result)),'Decide qué hacer con cada consumo pendiente antes de pagar.')
 assert(!deduction||a.authorized===true,'Confirma la autorización de los descuentos.')
 assert(net>=0,'Los descuentos superan el saldo. Deja algún consumo pendiente.')
 assert(a.value<=net,'El pago supera el saldo pendiente después de descuentos.')
 }
 const zero=pay&&deduction>0&&net===0&&a.value===0
 assert(valid(a.value)&&(zero||a.value>0),'Revisa el monto.')
 if(!zero){
 assert(methods.includes(a.method),'Selecciona el medio de pago.')
 assert(a.method!==methods[0]||s.shift,'Para retirar efectivo abre caja.')
 assert(!rowsFor(s,w.id).some(x=>disbursed.includes(x.kind)&&x.value===a.value&&x.method===a.method&&t-x.time<60000),'Ya registraste este valor en el último minuto. Verifica el historial.')
 }
 return {...e,value:a.value,before,after:net-a.value,method:zero?'Sin entrega de dinero':a.method,period,from,...(pay&&uses.length?{uses,deduction,authorized:!!deduction}:{})}
 }
 assert(valid(Math.abs(a.value))&&a.value!==0&&(a.kind==='adjust'||a.value>0),'Revisa el monto.')
 e.value=a.value
 if(a.kind==='adjust')assert(e.note&&unpaid(s,w.id)+a.value>=0,'Indica el motivo y revisa el saldo resultante.')
 return e
}
export function applyStaff(s,e){
 const x={...e,actor:e.actor||'Titular'}
 if(s.shift&&(x.kind==='salary'||x.kind==='finish'&&!x.entered)&&x.day!==workDay(s))x.shift=0
 if(['plan','cancel'].includes(x.kind))x.shift=0
 if(x.kind==='profile')s.team[x.worker-1]=x.profile
 if(x.kind==='start')s.onDuty[x.worker]=x
 if(x.kind==='finish')delete s.onDuty[x.worker]
 if(x.kind==='tip'){
 if(x.source==='account')s.log.unshift({...x,type:'tipOut',category:'Entrega de propinas',vendor:x.people.map(i=>s.team[i-1].name).join(', ')})
 x.people.forEach((id,i)=>s.hr.unshift({...x,worker:id,name:s.team[id-1].name,value:Math.floor(x.value/x.people.length)+(i<x.value%x.people.length?1:0)}));return
 }
 if(x.kind==='consume'){
 if(x.place){s.orders[x.place]=[];delete s.bills[x.place]}
 for(const l of stockLines(x.lines)){const p=s.items[l.i];if(p.stock!=null)p.stock-=l.qty}
 for(const [i,n] of Object.entries(x.used)){const m=s.ms[i];if(m.stock!=null)m.stock=Number((m.stock-n).toFixed(8))}
 }
 if(x.kind==='pay'&&x.uses){
 for(const u of x.uses){
 if(u.result==='pending')continue
 const original=s.hr.find(r=>r.id===u.ref&&r.kind==='consume')
 original.closed={id:x.id,result:u.result,charge:u.result==='gift'?0:u.amount,tariff:u.tariff,percent:u.percent}
 }
 }
 if(x.kind==='resolve'){
 const original=s.hr.find(r=>r.id===x.ref&&r.kind==='consume')
 original.closed={id:x.id,result:x.result,charge:x.charge,tariff:x.tariff,percent:x.percent}
 }
 if((x.kind==='consume'&&x.result)||x.kind==='resolve'&&x.deduction){
 const cost=x.kind==='consume'?x.cost:0
 s.log.unshift({id:x.id,shift:x.shift,day:x.day,time:x.time,type:'labor',staffUse:true,...(cost==null?{lines:x.lines}:{}),staffCost:cost,recovered:x.deduction,value:(cost||0)-x.deduction,method:'Sin caja',vendor:x.name,category:'Consumo de personal',note:x.status+' · #'+(x.ref||x.id)})
 }
 s.hr.unshift(x)
 if(x.kind==='pay'&&x.value===0&&x.deduction){
 s.log.unshift({id:x.id,shift:x.shift,day:x.day,time:x.time,type:'labor',staffUse:true,staffCost:0,recovered:x.deduction,value:-x.deduction,method:'Sin caja',vendor:x.name,category:'Consumo de personal',note:'Pago de personal #'+x.id})
 return
 }
 const payout=disbursed.includes(x.kind)
 if(payout||earns.includes(x.kind)&&x.value){
 s.log.unshift({...x,type:payout?'expense':'labor',payroll:true,method:x.method||'Acumulado',category:payout?x.kind==='pay'?'Pago de personal':'Adelanto de personal':'Costo de personal',vendor:x.name,note:[labels[x.kind],x.status,x.month,x.note].filter(Boolean).join(' · ')})
 }
}
export function receiptText(s,x){
 return [s.name,'Comprobante interno #'+x.id,x.name+' · '+labels[x.kind],x.day+' · '+x.method,'Periodo de registro '+x.from+' a '+x.day,'Turnos: '+x.period.days,'Generado: '+price(x.period.earned),'Bonificaciones incluidas: '+price(x.period.bonus),(x.uses?'Consumos descontados antes: ':'Consumos descontados: ')+price(x.period.deducted||0),'Adelantos previos: '+price(x.period.advance),'Pagos previos: '+price(x.period.paid),'Saldo anterior: '+price(x.before),...(x.uses?[...x.uses.map(u=>'#'+u.ref+' '+u.day+' '+u.description+' · '+outcomes[u.result]+' · '+(u.result==='deduct'?'Descuento ':'Referencia ')+price(u.amount)),'Descontado ahora: '+price(x.deduction),'Total por pagar: '+price(x.before-x.deduction)]:[]),'Entregado: '+price(x.value),x.after<0?'Adelanto a favor del negocio: '+price(-x.after):'Saldo pendiente: '+price(x.after),x.note].filter(Boolean).join('\n')
}
