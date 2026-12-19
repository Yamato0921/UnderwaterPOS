import {HelpField} from './help'
import {tipBalance} from './payments'
import {useState,useEffect} from 'react'
import {Users,UserPlus,Clock,Wallet,CalendarDays,X,Plus,Download,Printer,Share2,Pencil,ChevronRight,Check} from 'lucide-react'
import {day,methods} from './finance'
import {price} from './cost'
import {summary} from './model'
import {Consumption,Uses} from './consumption'
import {payReview,outcomes,tariffs,outcome,pending,interval,clock,nowDay,dateOf,workDay,estimate,modes,periods,statuses,fixed,labels,balance,rowsFor,unpaid,sum,dueDate,receiptText,prepare,disbursed,worked,deadline} from './staff'
import {pdfLines} from './ticket'
import {saveFile} from './history'
import {packSheets} from './excel'
const fmt=n=>n<0?'−'+price(-n):price(n)
const pretty=d=>d.split('-').reverse().join('/')
const elapsed=m=>Math.floor(m/60)+' h '+m%60+' min'
const teamTabs=['Resumen','Trabajadores','Turnos','Calendario','Calcular pagos','Adelantos y consumos','Pagos','Historial']
const active=s=>s.team.filter(w=>w.active)
function val(k,v){return <div className="row" key={k}><span>{k}</span><b>{v}</b></div>}
function portrait(w){return <span className="portrait">{w.name.split(' ').filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase()}</span>}
function amount(name,title,value,min=0,max=999999999,step=1){return <HelpField name={name} label={title}><input type="number" name={name} min={min} max={max} step={step} required defaultValue={value}/></HelpField>}
function PersonChoice({s,person,set,all=false}){
 return <label>Trabajador<select required={!all} value={person} onChange={e=>set(+e.target.value)}><option value={0}>{all?'Todo el personal':'Seleccionar'}</option>{s.team.map(w=><option value={w.id} key={w.id}>{w.name}{!w.active?' · Inactivo':''}</option>)}</select></label>
}
export function OpenTeam({s}){
 const [ids,S]=useState([]),[holiday,H]=useState(false)
 if(!active(s).length)return <p>Para elegir quién trabaja al abrir caja, registra a tus trabajadores en Personal. También podrás agregar personas durante el turno.</p>
 const d=nowDay(),agenda=pending(s).filter(x=>x.day===d)
 return <div className="hr"><h3>¿Quién trabaja hoy?</h3><label><input type="checkbox" name="holiday" checked={holiday} onChange={e=>H(e.target.checked)}/> Usar tarifas de festivo</label>{active(s).map(w=><label className="checkPerson" key={w.id}><input type="checkbox" name="staff" value={w.id} onChange={e=>S(e.target.checked?[...ids,w.id]:ids.filter(i=>i!==w.id))}/><span>{w.name}<small>{w.role}</small>{agenda.filter(x=>x.worker===w.id).map(x=><small key={x.id}>Programado · {clock(x.enter)} – {clock(x.exit)} {day(x.exit)!==d?'(+1 día)':''}</small>)}</span><b>{w.mode===1?price(holiday?w.festive:[0,6].includes(new Date(d).getUTCDay())?w.weekend:w.rate)+'/h':w.mode>=3?modes[w.mode]:price(estimate(w,d,'Trabajó',0,holiday))}</b></label>)}
 {val('Pago base estimado por los turnos',price(sum(ids,id=>estimate(s.team[id-1],d,'Trabajó',0,holiday))))}<small>Las horas, las comisiones y el sueldo fijo mensual se calculan por separado.</small></div>
}
export function ShiftTeam({s,show,shift=s.shift,read=false}){
 const rows=s.hr.filter(x=>x.shift===shift)
 const staff=s.team.filter(w=>rows.some(x=>x.worker===w.id))
 const pending=Object.values(s.onDuty).filter(x=>x.shift===shift)
 if(!staff.length&&read)return null
 const b=balance(rows)
 return <div className="hr shiftTeam"><h3>Personal de la jornada</h3>
 {staff.map(w=>{
 const record=balance(rows.filter(x=>x.worker===w.id)),entry=pending.find(x=>x.worker===w.id)
 return <div className="shiftPerson" key={w.id}><div className="between"><b>{w.name}</b><span className="badge green">{entry?'Desde '+clock(entry.enter):'Registrado'}</span></div>
 <small>Ganado {price(record.earned)} · Entregado {price(record.paid+record.advance)} · Consumos descontados {price(record.deducted)}</small>
 {!read&&<div className="between"><small>Saldo acumulado {fmt(unpaid(s,w.id))}</small>{entry?<button onClick={()=>show('finish',w.id)}>Finalizar</button>:unpaid(s,w.id)>0&&<button onClick={()=>show('pay',w.id)}>Abonar o pagar</button>}</div>}</div>})}
 {!read&&<div className="tools"><button onClick={()=>show('start')}><Plus/>Agregar al turno</button><button onClick={()=>show('manage')}>Ver Personal</button></div>}
 {val('Ganado en el turno',price(b.earned))}{val('Pagos y adelantos',price(b.paid+b.advance))}
 {!read&&<small>{pending.length?'Finaliza cada jornada antes del cierre.':'Los saldos sin pagar se acumulan automáticamente.'}</small>}
 </div>
}
function Profile({w,mode,change}){
 return <><div className="duo"><label>Nombre<input name="name" required maxLength={55} defaultValue={w?.name}/></label><label>Cargo<input name="role" required maxLength={40} defaultValue={w?.role}/></label>
 <label>Ingreso<input type="date" required name="since" max={nowDay()} defaultValue={w?.since||nowDay()}/></label>
 <label>Cada cuánto se paga<select name="frequency" defaultValue={w?.frequency??2}>{periods.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label></div>
 <label>Cómo se calcula el pago<select value={mode} onChange={e=>change(+e.target.value)}>{modes.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
 {mode<3&&<><p>Valor en pesos por {['turno','hora','día'][mode]}. Puedes marcar festivos al registrar la jornada.</p><div className="trip">{amount('rate','Lun a vie',w?.rate,1)}{amount('weekend','Sáb y dom',w?.weekend,1)}{amount('festive','Festivo',w?.festive,1)}</div></>}
 {fixed({mode})&&<>{amount('fixed','Sueldo por mes',w?.fixed,1)}<small>Se registra una vez por mes en «Calcular pagos». Las asistencias no repiten el sueldo.</small></>}
 {mode>=4&&amount('percent','Comisión sobre las ventas asignadas (%)',w?.percent,0.01,100,0.01)}
 {w&&<label><input name="active" type="checkbox" defaultChecked={w.active}/> Activo</label>}
 <p>Los cambios de tarifa se aplican a nuevas jornadas.</p></>
}
function Slip({s,x,close}){
 const text=receiptText(s,x)
 const [msg,M]=useState('')
 function pdf(){const rows=text.split('\n').flatMap((t,i)=>(t.match(/.{1,39}(?:\s|$)|.{1,39}/g)||['']).map(v=>[v,i<2||v.startsWith('Entregado')]))
 saveFile(pdfLines(rows),'Pago-'+x.id+'.pdf','application/pdf')}
 return <div className="overlay hr"><div className="box modal"><div className="between"><h2>Comprobante</h2><button onClick={close}><X/></button></div><div className="paySlip">{text}</div><div className="tools"><button onClick={pdf}><Download/>PDF</button><button onClick={()=>window.print()}><Printer/>Imprimir</button><button onClick={()=>window.open('https://wa.me/?text='+encodeURIComponent(text),'_blank','noopener,noreferrer')}><Share2/>WhatsApp</button><button onClick={async()=>{try{await navigator.clipboard.writeText(text);M('Copiado')}catch{M('Selecciona el texto para copiarlo.')}}}>Copiar</button></div><small>{msg} Elige el destinatario y confirma en WhatsApp.</small></div></div>
}
function PayForm({s,id,save,show,busy,close}){
 const [person,W]=useState(id),[choices,C]=useState({}),[amount,A]=useState(''),[method,M]=useState(''),[error,E]=useState('')
 const {uses,period,before,net,deduction}=payReview(s,person,choices)
 const needsReview=uses.some(u=>!u.result),zero=net===0&&deduction>0
 const held=uses.filter(u=>u.result==='pending')
 const key=JSON.stringify([person,choices,amount,method,before])
 function choose(next){C(next);A('');E('')}
 function submit(e){
 e.preventDefault()
 const f=new FormData(e.currentTarget)
 const a={type:'staff',kind:'pay',worker:person,choices,authorized:f.has('authorized'),method:zero?'':method,value:zero?0:+amount,note:f.get('note')}
 try{
 prepare(s,a)
 if(a.method===methods[0]&&a.value>summary(s).expected)throw Error('Efectivo insuficiente en caja.')
 save(a,x=>show('slip',person,x))
 }catch(err){E(err.message)}
 }
 return <div className="overlay hr"><form className="box modal wide" onSubmit={submit} onChange={()=>E('')}>
 <div className="between"><h2>Revisar y pagar</h2><button type="button" aria-label="Cerrar" onClick={()=>close()}><X/></button></div>
 {id?<b>{s.team[id-1].name} · {s.team[id-1].role}</b>:<PersonChoice s={s} person={person} set={i=>{W(i);choose({});M('')}}/>}
 {!!person&&<div key={person}>
 <div className="costbox">{val('Ganado · '+period.days+' turnos',fmt(period.earned))}
 {val('Adelantos y pagos previos',fmt(-period.advance-period.paid))}
 {val('Consumos ya descontados',fmt(-period.deducted))}
 {val('Saldo acumulado',fmt(before))}</div>
 {before<=0?<p>No hay saldo por pagar. Puedes revisar los consumos en Adelantos y consumos.</p>:<>
 {!!uses.length&&<section className="reviewUses">
 <h3>Consumos pendientes · {uses.length}</h3><small>Elige una opción por registro. Solo «Descontar ahora» reduce este pago.</small>
 {uses.length>1&&<div className="tools">{[['pending','Dejar todos pendientes'],['gift','Regalar todos'],['deduct','Descontar todos']].map(([k,label])=><button type="button" key={k} onClick={()=>choose(Object.fromEntries(uses.map(u=>[u.ref,k])))}>{label}</button>)}</div>}
 {uses.map(u=><div className="reviewItem" key={u.ref}><div><b>{u.description}</b><small>#{u.ref} · {pretty(u.day)} · {tariffs[u.tariff]} {u.percent?u.percent+' %':''}</small><b>{price(u.amount)}</b></div>
 <select aria-label={'Consumo #'+u.ref} required value={u.result} onChange={e=>choose({...choices,[u.ref]:e.target.value})}>
 <option value="">Elegir acción</option><option value="deduct">Descontar ahora</option><option value="gift">Regalar</option><option value="pending">Dejar pendiente</option><option value="previous">Ya lo desconté</option><option value="paid">Pagado aparte</option></select></div>)}
 {!!held.length&&<p className="warn">Quedarán {held.length} sin resolver por {price(sum(held,u=>u.amount))}. Si pagas todo, necesitarás saldo nuevo para descontarlos.</p>}
 </section>}
 <div className="costbox" aria-live="polite">{val('Descontar ahora',fmt(-deduction))}{val(needsReview?'Pago estimado':'Total por pagar',fmt(net))}{net>0&&val('Saldo después del pago',fmt(net-Number(amount)))}</div>
 {net<0?<p className="warn">Los descuentos superan el saldo en {price(-net)}. Deja algún consumo pendiente.</p>:zero?<p>El descuento cubre el saldo completo. No se registrará salida de dinero.</p>:<>
 <div className="duo"><label>Forma de pago<select required value={method} onChange={e=>M(e.target.value)}><option value="">Selecciona</option>{methods.map((m,i)=><option key={m} disabled={!i&&!s.shift}>{m}</option>)}</select></label>
 <label>Valor en pesos<input type="number" min="1" max={net} required value={amount} onChange={e=>A(e.target.value)}/></label></div>
 <button type="button" disabled={needsReview} onClick={()=>A(String(net))}>Pagar saldo completo</button></>}
 <label>Nota o referencia<input name="note" maxLength={180}/></label>
 <div key={key}>{deduction>0&&<label><input name="authorized" type="checkbox" required/> Confirmo que el trabajador autorizó descontar {price(deduction)} y que no lo desconté antes.</label>}
 {net>0&&<label><input type="checkbox" required/> Confirmo que entregué el dinero y no registré esta salida antes.</label>}</div>
 {error&&<p role="alert" className="warn">{error}</p>}
 <button className="primary full" disabled={busy||needsReview||net<0}>{zero?'Confirmar sin entregar dinero':'Registrar pago'}</button>
 </>}</div>}
 </form></div>
}

export function StaffForm({s,action,save,close,busy,place,show}){
 const {kind,id=0,record}=action
 const [source,sourceSet]=useState('0')
 const [person,W]=useState(id),w=s.team[person-1],start=kind==='plan'?null:s.onDuty[person],p=start?.profile||w
 const today=nowDay(),d=workDay(s),now=clock(Date.now())
 const plan=kind==='finish'?record:null
 const [tick,update]=useState(Date.now)
 useEffect(()=>{const timer=setInterval(()=>update(Date.now()),10000);return ()=>clearInterval(timer)},[])
 const [mode,M]=useState(w?.mode??0),[status,S]=useState('Trabajó'),[holiday,H]=useState(plan?.holiday||start?.holiday||false),[sales,B]=useState(''),[special,Z]=useState(''),[date,D]=useState(plan?.day||start?.day||today),[enter,A]=useState(start?clock(start.enter):plan?clock(plan.enter):kind==='start'?now:kind==='finish'&&now<'08:00'?'00:00':'08:00'),[end,F]=useState(plan?clock(plan.exit):kind==='plan'?'17:00':now),[value,V]=useState(''),[method,Y]=useState(''),[err,E]=useState(''),[people,R]=useState(id?[id]:[]),[payNow,P]=useState(false)
 const [t1,t2,mins]=interval(kind==='finish'&&start?day(start.enter):date,enter,end)
 const next=end<enter
 const [openedAt]=useState(Date.now)
 const planning=kind==='plan'||(kind==='finish'&&!start&&!plan&&statuses.indexOf(status)<5&&(date>today||t2>openedAt))
 const hourly=p?.mode===1&&(planning||status!=='Especial')
 const due=w?unpaid(s,w.id):0,earned=p?estimate(p,date,status,Math.max(0,mins),holiday,+sales,+special):0
 const payout=kind==='advance',off=statuses.indexOf(status)>=5
 if(kind==='pay')return <PayForm {...{s,id,save,show,busy,close}}/>
 if(['direct','resolve','consume'].includes(kind))return <Consumption {...{s,action,place,save,busy,close}}/>
 if(kind==='slip')return <Slip s={s} x={record} close={close}/>
 function changePerson(i){
 W(i);const a=kind==='plan'?null:s.onDuty[i];if(kind!=='plan'){D(a?.day||today);A(a?clock(a.enter):kind==='start'?now:kind==='finish'&&now<'08:00'?'00:00':'08:00')}H(a?.holiday||false);V('');P(false)
 }
 function submit(e){
 e.preventDefault()
 const f=Object.fromEntries(new FormData(e.currentTarget))
 let a={type:'staff',kind,worker:person,note:f.note||'',value:+value,method,day:today}
 if(kind==='profile'){
 a.worker=id||s.team.length+1
 a.profile={id:a.worker,name:f.name.trim(),role:f.role.trim(),since:f.since,frequency:+f.frequency,mode,rate:+f.rate||0,weekend:+f.weekend||0,festive:+f.festive||0,fixed:+f.fixed||0,percent:+f.percent||0,active:!w||!!f.active}
 }
 if(kind==='start')Object.assign(a,{day:d,enter:t1,holiday})
 if(kind==='finish')Object.assign(a,{day:start?.day||date,enter:t1,exit:t2,status,holiday,sales:off?0:+sales,special:+special})
 if(planning)Object.assign(a,{kind:'plan',day:date,enter:t1,exit:t2,holiday})
 if(plan||kind==='cancel')a.planId=record.id
 if(kind==='tip'){a.people=people;a.worker=people[0];if(source!=='direct'){a.source='account';a.tipWorker=+source}}
 if(kind==='salary')a.month=f.month

 try{
 prepare(s,a)
 if(payout&&method===methods[0]&&+value>summary(s).expected)throw Error('Efectivo insuficiente en caja.')
 save(a,x=>{if(payout)show('slip',person,x);else if(!planning&&payNow&&kind==='finish'&&due+earned>0)show('pay',person);else close(false)})
 }catch(ex){E(ex.message)}
 }
 return <div className="overlay hr"><form className="box modal wide" onSubmit={submit}>
 <div className="between"><h2>{kind==='profile'?w?'Editar trabajador':'Nuevo trabajador':planning?'Programar jornada':kind==='cancel'?'Cancelar programación':kind==='finish'?'Confirmar jornada':kind==='start'?'Agregar al turno':labels[kind]}</h2><button type="button" aria-label="Cerrar" onClick={()=>close()}><X/></button></div>
 {kind==='profile'?<Profile w={w} mode={mode} change={M}/>:kind==='tip'?<><label>Origen de la propina<select value={source} onChange={e=>{const v=e.target.value;sourceSet(v);R(+v?[+v]:[]);V('')}}><option value="0">Fondo común · {price(tipBalance(s))}</option>{s.team.filter(v=>tipBalance(s,v.id)>0).map(v=><option key={v.id} value={v.id}>{v.name} · {price(tipBalance(s,v.id))}</option>)}<option value="direct">Entrega directa fuera de la cuenta</option></select></label>
 {source!=='direct'?<label>Medio de entrega<select required value={method} onChange={e=>Y(e.target.value)}><option value="">Seleccionar</option>{methods.map(m=><option key={m}>{m}</option>)}</select></label>:<p>Solo registro, sin descontar del fondo ni de caja.</p>}
 <p>El valor se reparte entre las personas seleccionadas.</p>{!+source&&active(s).map(v=><label key={v.id}><input type="checkbox" checked={people.includes(v.id)} onChange={e=>R(e.target.checked?[...people,v.id]:people.filter(i=>i!==v.id))}/> {v.name}</label>)}</>:id?<p>{w.name} · {w.role}</p>:<PersonChoice s={s} person={person} set={changePerson}/>}
 {kind==='start'&&<><p>Jornada del {pretty(d)}</p><label>Día de entrada<input type="date" required min={d} max={today} value={date} onChange={e=>D(e.target.value)}/></label><label>Entrada<input type="time" required value={enter} onChange={e=>A(e.target.value)}/></label><label><input type="checkbox" checked={holiday} onChange={e=>H(e.target.checked)}/> Festivo</label></>}
 {kind==='cancel'&&<p>{pretty(record.day)} · {clock(record.enter)} – {clock(record.exit)}. Se conservará el historial de la programación.</p>}
 {(kind==='finish'||kind==='plan')&&p&&<>
 <div className="duo"><label>Jornada<input type="date" disabled={!!start||!!plan} min={p.since} max={off?today:undefined} required value={date} onChange={e=>D(e.target.value)}/></label>{planning?<label>Estado<b>Pendiente de asistencia</b></label>:<label>Asistencia<select value={status} onChange={e=>S(e.target.value)}>{statuses.map(v=><option key={v}>{v}</option>)}</select></label>}</div>
 {!off&&<><div className="duo"><label>Entrada {start&&day(start.enter)!==date?'('+pretty(day(start.enter))+')':''}<input type="time" required value={enter} onChange={e=>A(e.target.value)}/></label>
 <label>Salida<input type="time" required value={end} onChange={e=>F(e.target.value)}/></label></div>
 <div className="duo"><small>{Number.isFinite(t2)&&mins>0?(next?'Día siguiente · ':'Mismo día · ')+pretty(day(t2))+' · '+end:'Elige horas distintas'}</small>
 <label><input type="checkbox" checked={holiday} onChange={e=>H(e.target.checked)}/> Tarifa festiva</label></div>
 {!planning&&status==='Especial'&&<label>Base especial acordada<input type="number" min="1" required value={special} onChange={e=>Z(e.target.value)}/></label>}
 {!planning&&p.mode>=4&&<label>Ventas atribuidas a esta persona · {p.percent} %<input type="number" required min="0" value={sales} onChange={e=>B(e.target.value)}/><small>Revisa el valor individual. Ventas del turno abierto {price(s.shift?summary(s).sales:0)}.</small></label>}
 <small>{modes[p.mode]} · {mins>0?elapsed(mins):'Revisa el horario'} {fixed(p)?'· Sueldo fijo en «Calcular pagos»':''}</small>
 {hourly&&mins>0&&<p className="warn">{price(estimate(p,date,'Trabajó',60,holiday))} por hora × {elapsed(mins)} = {price(estimate(p,date,'Trabajó',mins,holiday))}. Si ese valor corresponde a toda la jornada, revisa la modalidad «Por turno» en Trabajadores.</p>}</>}
 {planning?<div className="costbox">{p.mode<3&&val('Estimado · '+modes[p.mode],price(estimate(p,date,'Trabajó',Math.max(0,mins)||0,holiday)))}<small>Solo se guarda el horario. Confirma la asistencia y las horas reales en Personal → Turnos para generar el pago.</small></div>:<>
 {plan&&start&&start.day!==plan.day&&<p className="warn">Finaliza primero el turno abierto del {pretty(start.day)}.</p>}
 {plan&&<small>Verifica las horas reales antes de confirmar. {plan.note}</small>}
 {!off&&t2>tick&&<p className="warn">La salida aún no ha ocurrido. Si terminó antes, indica la hora real.</p>}
 <div className="costbox">{val('Ganado',price(earned))}{val('Nuevo saldo',fmt(due+earned))}</div>
 {due+earned>0&&<label>Al confirmar<select value={payNow?'now':'later'} onChange={e=>P(e.target.value==='now')}><option value="later">Acumular · {periods[p.frequency]}</option><option value="now">Abrir pago total o parcial</option></select></label>}</>}</>}
 {kind==='salary'&&<><label>Mes remunerado<input name="month" type="month" max={today.slice(0,7)} defaultValue={today.slice(0,7)} required/></label><p>Registrar una vez el fijo acordado de {price(w?.fixed||0)}. No se prorratea automáticamente.</p></>}
 {payout&&<><div className="costbox">{val('Saldo acumulado',fmt(due))}{val('Después del movimiento',fmt(due-value))}</div><label>Forma de pago<select value={method} onChange={e=>Y(e.target.value)} required><option value="">Selecciona</option>{methods.map((m,i)=><option key={m} disabled={!i&&!s.shift}>{m}</option>)}</select></label></>}
 {(payout||['bonus','tip','adjust'].includes(kind))&&<label>{kind==='adjust'?'Ajuste de lo ganado (+ o −)':'Valor en pesos'}<input type="number" required value={value} min={kind==='adjust'?-999999999:1} max={999999999} onChange={e=>V(e.target.value)}/></label>}

 {kind==='tip'&&people.length>0&&<small>Por persona {price(Math.floor(value/people.length))}. El sobrante se distribuye peso a peso en orden de selección.</small>}
 {kind==='adjust'&&<small>Solo para corregir errores de registro. Usa Adelantos y consumos para descontar productos.</small>}
 <label>{kind==='adjust'||kind==='profile'&&w?'Motivo del cambio':'Nota o referencia'}<input name="note" defaultValue={plan?.note||''} maxLength={180} required={kind==='adjust'||kind==='profile'&&!!w}/></label>
 {payout&&<label><input type="checkbox" required/> Confirmo que entregué el dinero y no registré esta salida antes en Gastos y compras.</label>}
 {err&&<p className="warn" role="alert">{err}</p>}
 <button className="primary full" disabled={busy||(plan&&start&&start.day!==plan.day)||((kind==='plan'||kind==='finish')&&!w)||((kind==='finish'||kind==='plan')&&!off&&(!(mins>0)||(!planning&&t2>tick)))}>{kind==='profile'?'Guardar trabajador':planning?'Guardar programación':kind==='cancel'?'Cancelar programación':kind==='finish'?'Confirmar jornada':'Confirmar registro'}</button>
 </form></div>
}
function recordDetail(x){
 if(x.uses)return [x.method,'Descontado ahora '+price(x.deduction),...x.uses.map(u=>'#'+u.ref+' '+outcomes[u.result]+' '+price(u.amount)),x.note].filter(Boolean).join(' · ')
 if(x.kind==='profile'){
 const p=x.profile
 return [p.name,p.role,modes[p.mode],periods[p.frequency],p.active?'Activo':'Inactivo',p.mode<3?[p.rate,p.weekend,p.festive].map(price).join(' / '):'',fixed(p)?price(p.fixed):'',p.mode>=4?p.percent+' %':'',x.note].filter(Boolean).join(' · ')
 }
 if(x.kind==='consume'||x.kind==='resolve'){
 const a=x.closed||x
 return [x.ref?'Consumo #'+x.ref:'',outcomes[outcome(x)],a.result==='gift'?'':tariffs[a.tariff||'retail'],a.percent?a.percent+' %':'',price(a.charge??x.value),x.lines?.map(l=>l.qty+' × '+l.name+' '+(l.flavor||'')).join(', '),x.note].filter(Boolean).join(' · ')
 }
 return [x.status,x.minutes?clock(x.enter)+' – '+clock(x.exit)+' ('+elapsed(x.minutes)+')':'',x.holiday?'Festivo':'',x.sales?'Ventas atribuidas '+price(x.sales):'',x.method,x.month,x.lines?.map(l=>l.qty+' × '+l.name+' '+l.flavor).join(', '),x.note].filter(Boolean).join(' · ')
}
function Events({rows,show}){
 const [limit,L]=useState(30)
 return <div className="box hrEvents"><div className="between"><h3>Registros · {rows.length}</h3><button disabled={!rows.length} onClick={()=>saveFile(packSheets({Personal:[['Fecha','Trabajador','Tipo','Valor COP','Turno','Detalle','Autor','Registro'],...rows.map(x=>[x.day,x.name,labels[x.kind],x.value,x.shift,recordDetail(x),x.actor,day(x.time)+' '+clock(x.time)])]}),'Personal.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}><Download/>Excel</button></div>
 {rows.slice(0,limit).map(x=><div className="hrEvent" key={x.id+'-'+x.worker}><div><b>{x.name} · {labels[x.kind]}</b><small>{pretty(x.day)} · #{x.id} · {recordDetail(x)}</small><small>{x.actor} · {pretty(day(x.time))} {clock(x.time)}</small></div>
 {x.kind==='consume'&&outcome(x)==='pending'&&<button className="primary" onClick={()=>show('resolve',x.worker,x)}>Resolver</button>}
 <b>{x.kind==='consume'?'Lista '+price(x.value):x.kind==='resolve'?price(x.charge):['profile','start','plan','cancel'].includes(x.kind)?'—':fmt(x.value)}</b>
 {disbursed.includes(x.kind)&&<button onClick={()=>show('slip',x.worker,x)}>Comprobante</button>}</div>)}
 {!rows.length&&<p>No hay registros para esta selección.</p>}{rows.length>limit&&<button onClick={()=>L(limit+30)}>Ver más</button>}</div>
}
function Agenda({rows,show}){
 const [now,set]=useState(Date.now)
 useEffect(()=>{const timer=setInterval(()=>set(Date.now()),15000);return ()=>clearInterval(timer)},[])
 if(!rows.length)return null
 return <div className="box"><h3>Por confirmar · {rows.length}</h3>
 {rows.map(x=><div key={x.id} className="hrEvent"><div><b>{x.name} · {pretty(x.day)}</b><small>{clock(x.enter)} – {clock(x.exit)} {day(x.exit)!==x.day?'(+1 día)':''} · {elapsed(x.minutes)}</small><small>{x.enter>now?'Programada':x.exit>now?'En horario previsto':'Pendiente de asistencia'} {x.note}</small></div>
 <div className="tools"><button disabled={now<x.enter} className="primary" onClick={()=>show('finish',x.worker,x)}>Revisar asistencia</button><button onClick={()=>show('cancel',x.worker,x)}>Cancelar</button></div></div>)}</div>
}
function Calendar({s,w,show}){
 const [month,M]=useState(nowDay().slice(0,7)),[selected,S]=useState('')
 const first=month+'-01',days=+deadline(first,3).slice(-2)
 const plans=pending(s).filter(x=>x.worker===w.id&&x.day.startsWith(month)),records=[...plans,...rowsFor(s,w.id).filter(x=>x.kind==='finish'&&x.day.startsWith(month))]
 return <><div className="box"><div className="between"><h3>{w.name}</h3><input type="month" aria-label="Mes" value={month} onChange={e=>{if(e.target.value){M(e.target.value);S('')}}}/></div>
 <div className="hrCalendar">{['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(k=><b key={k}>{k}</b>)}
 {Array.from({length:(new Date(first).getUTCDay()+6)%7},(_,i)=><span key={'p'+i}/>)}
 {Array.from({length:days},(_,i)=>{const d=month+'-'+String(i+1).padStart(2,'0'),a=records.filter(x=>x.day===d)
 return <button key={d} onClick={()=>S(selected===d?'':d)} className={(a.length?'status'+statuses.indexOf(a[0].status):'')+(d===selected?' picked':'')}><b>{i+1}</b>{a.length>0&&<small>{a.length>1?a.length+' turnos':a[0].status}</small>}</button>})}</div>
 {val('Jornadas trabajadas',records.filter(worked).length)}{val('Ganado por turnos',fmt(sum(records)))}</div>
 <Agenda rows={plans.filter(x=>!selected||x.day===selected)} show={show}/>
 <Events rows={records.filter(x=>!selected||x.day===selected)} show={show}/></>
}
export default function Team({s,show,initialTab=0}){
 const [tab,T]=useState(initialTab),[id,I]=useState(0),[from,F]=useState(''),[to,U]=useState(''),[query,Q]=useState('')
 const today=nowDay(),month=(s.commercial&&s.shift?s.latest:today).slice(0,7),w=s.team[id-1]
 const workers=s.team.filter(v=>!id||id===v.id)
 const entries=s.hr.filter(x=>(!id||x.worker===id)&&(!from||x.day>=from)&&(!to||x.day<=to))
 const monthRows=s.hr.filter(x=>(x.reportDay||x.day).startsWith(month)),b=balance(monthRows)
 const owing=s.team.map(p=>({p,v:unpaid(s,p.id),d:dueDate(s,p)})).filter(a=>a.v>0).sort((a,b)=>a.d.localeCompare(b.d))
 const chart=Array.from({length:6},(_,i)=>{const dt=new Date(month+'-01T12:00Z');dt.setUTCMonth(dt.getUTCMonth()-5+i);const m=dt.toISOString().slice(0,7)
 return {m,cost:balance(s.hr.filter(x=>(x.reportDay||x.day).startsWith(m))).earned,sales:sum(s.log.filter(x=>x.type==='sale'&&!x.voided&&(x.reportDay||day(x.time)).startsWith(m)))}})
 const max=Math.max(1,...chart.map(x=>x.cost)),sales=chart[5].sales
 function go(i){T(i);I(0);F('');U('');Q('')}
 return <div className="hr ledger">
 <label className="teamSelect">Sección de personal<select value={tab} onChange={e=>go(+e.target.value)}>{teamTabs.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label><div className="cats teamNav">{teamTabs.map((n,i)=><button key={n} aria-pressed={tab===i} className={tab===i?'chosen':''} onClick={()=>go(i)}>{n}</button>)}</div>
 {!s.team.length?<div className="box empty"><i><Users/></i><h2>Registra a tu primer trabajador</h2><p>Define su tarifa y frecuencia de pago. Podrás elegirlo al abrir la caja o durante una jornada.</p><button className="primary" onClick={()=>show('profile')}><UserPlus/>Registrar trabajador</button></div>:<>
 {tab===0&&<>
 <div className="stats">{[['Personal activo',active(s).length,Users,'Trabajadores'],['En turno',Object.keys(s.onDuty).length,Clock,'En este momento'],['Por pagar',price(sum(owing,x=>x.v)),Wallet,'Saldo acumulado'],['Entregado este mes',price(b.paid+b.advance),CalendarDays,'Personal registrado · Incluye adelantos']].map(([n,v,Icon,t],i)=><button className={'box metric tone'+i} key={n} onClick={()=>go([1,2,4,6][i])}><div className="between">{n}<i><Icon/></i></div><strong>{v}</strong><small>{t}</small></button>)}</div>
 <div className="two"><div className="box"><h3>Próximos pagos</h3><small>Diario al terminar, semanal el domingo, quincenal el 15 y fin de mes, mensual al cierre del mes.</small>
 {owing.map(({p,v,d})=><button key={p.id} className="payPerson" onClick={()=>show('pay',p.id)}>{portrait(p)}<span>{p.name}<small className={d<=today?'bad':''}>{d<=today?'Pago pendiente · ':''}{pretty(d)} · {periods[p.frequency]}</small></span><b>{price(v)}</b><ChevronRight/></button>)}{!owing.length&&<p>No hay saldos pendientes.</p>}</div>
 <div className="box"><h3>Ganado por el personal</h3><small>Personal registrado · {month} · {s.commercial?'Jornada comercial':'Fecha calendario'}</small>{val('Este mes',fmt(b.earned))}{val('Sobre ventas netas',sales?(b.earned*100/sales).toFixed(1)+' %':'Sin ventas')}
 {chart.map(x=><div className="tone0" key={x.m}>{val(x.m,fmt(x.cost))}<div className="track"><div style={{width:Math.max(0,x.cost/max*100)+'%'}}/></div></div>)}</div></div>
 <div className="box"><h3>Propinas por entregar · {price(s.team.reduce((n,w)=>n+tipBalance(s,w.id),tipBalance(s)))}</h3><p>Fondo común · {price(tipBalance(s))}</p>{s.team.filter(w=>tipBalance(s,w.id)>0).map(w=>val(w.name,price(tipBalance(s,w.id))))}<h3>Accesos rápidos</h3><div className="tools"><button onClick={()=>show('plan')}>Programar jornada</button><button onClick={()=>show(s.shift?'start':'finish')}>{s.shift?'Agregar al turno':'Registrar jornada'}</button><button onClick={()=>show('advance')}>Adelanto</button><button onClick={()=>show('bonus')}>Bonificación</button><button onClick={()=>show('tip')}>Repartir propinas</button></div></div></>}
 {tab===0&&<Agenda rows={pending(s)} show={show}/>}
 {tab===1&&<><input placeholder="Buscar por nombre o cargo" value={query} onChange={e=>Q(e.target.value)}/><div className="profiles">{s.team.filter(p=>(p.name+' '+p.role).toLowerCase().includes(query.toLowerCase())).map(p=><div className="box" key={p.id}>
 <div className="between">{portrait(p)}<h3>{p.name}</h3><button aria-label={'Editar '+p.name} onClick={()=>show('profile',p.id)}><Pencil/></button></div><p>{p.role} · {p.active?'Activo':'Inactivo'} · Desde {pretty(p.since)}</p>
 {val(modes[p.mode],periods[p.frequency])}{p.mode<3&&<small>Lun a vie {price(p.rate)} · Fin de semana {price(p.weekend)} · Festivo {price(p.festive)}</small>}{fixed(p)&&val('Sueldo fijo mensual',price(p.fixed))}{p.mode>=4&&val('Comisión',p.percent+' %')}
 {val('Saldo',fmt(unpaid(s,p.id)))}<button className="full" onClick={()=>{go(4);I(p.id)}}>Calcular pago</button></div>)}</div></>}
 {tab>=2&&<div className="hrFilters"><PersonChoice s={s} person={id} set={I} all/>{tab!==3&&<><label>Desde<input type="date" value={from} max={to||undefined} onChange={e=>F(e.target.value)}/></label><label>Hasta<input type="date" value={to} min={from} onChange={e=>U(e.target.value)}/></label><button onClick={()=>{F('');U('')}}>Todo</button></>}</div>}
 {tab===2&&<><div className="box"><h3>Asistencia</h3><div className="tools"><button className="primary" onClick={()=>show('plan',id)}>Programar jornada</button>{!!s.shift&&<button onClick={()=>show('start',id)}>Agregar al turno</button>}<button onClick={()=>show('finish',id)}>Registrar jornada o falta</button></div>
 {Object.values(s.onDuty).filter(a=>!id||a.worker===id).map(a=><div key={a.worker} className="hrEvent"><span>{a.name}<small>Desde {pretty(day(a.enter))} · {clock(a.enter)}</small></span><button className="primary" onClick={()=>show('finish',a.worker)}>Finalizar</button></div>)}</div>
 <Agenda rows={pending(s).filter(x=>entries.includes(x))} show={show}/>
 <Events rows={entries.filter(x=>x.kind==='finish'||x.kind==='start')} show={show}/></>}
 {tab===3&&(w?<Calendar s={s} w={w} show={show}/>:<p>Elige un trabajador para ver su calendario.</p>)}
 {tab===4&&<><p>Las fechas filtran los movimientos. El saldo acumulado incluye todos los periodos.</p><div className="profiles">{workers.map(p=>{const a=balance(entries.filter(x=>x.worker===p.id)),v=unpaid(s,p.id)
 return <div className="box" key={p.id}><h3>{p.name}</h3>{val('Turnos trabajados',a.days)}{val('Ganado',fmt(a.earned))}{val('Bonificaciones incluidas',price(a.bonus))}{val('Adelantos',price(a.advance))}{val('Pagos',price(a.paid))}{val('Consumos a precio de venta',price(a.consumption))}{val('Descontado del saldo',price(a.deducted))}{val('Propinas entregadas',price(a.tips))}
 <div className="costbox">{val(v<0?'Adelanto por cubrir':'Saldo acumulado',price(Math.abs(v)))}</div>
 <div className="tools">{fixed(p)&&<button onClick={()=>show('salary',p.id)}>Registrar sueldo fijo</button>}<button onClick={()=>show('bonus',p.id)}>Bonificar</button><button onClick={()=>show('adjust',p.id)}>Corregir monto</button><button disabled={v<=0} className="primary" onClick={()=>show('pay',p.id)}>Abonar o pagar</button></div></div>})}</div><Events rows={entries} show={show}/></>}
 {tab===5&&<Uses entries={entries} show={show} id={id} Events={Events}/>}
 {tab===6&&<><div className="tools"><button className="primary" onClick={()=>show('pay',id)}>Registrar pago</button></div><Events rows={entries.filter(x=>disbursed.includes(x.kind))} show={show}/></>}
 {tab===7&&<Events rows={entries} show={show}/>}
 </>}
 <p>Control interno en pesos colombianos. Acceso del titular. No calcula prestaciones, aportes ni recargos legales.</p></div>
}
