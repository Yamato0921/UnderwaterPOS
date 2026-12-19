import {Hint,HelpButton} from './help'
import {discountFor} from './promos'
import {useState} from 'react'
import {X,Plus,Minus,CheckCircle2} from 'lucide-react'
import {pays,total} from './model'
import {tableName} from './tables'
import {price} from './cost'
import {roundQty,numberOf} from './rounds'
import {makeSale,divide,divideAmount,equalAmount,methodText,charged} from './payments'
export function Paid({paid,show}){
return paid.length?<div className="paid"><h3><CheckCircle2/> Pagado</h3>{paid.map(x=><button key={x.id} onClick={()=>show('receipt',x)}><span>#{x.num} · {x.note||methodText(x)}<small>{x.lines.map(l=>(l.basis?'Parte · ':l.qty+' × ')+l.name+' '+l.flavor).join(', ')}</small></span><b>{price(charged(x))}{!!x.tip&&<small>Incluye {price(x.tip)} de propina</small>}</b></button>)}</div>:null}
export default function Checkout({s,place,mode,close,save,busy,done,admin,preset={}}){
 const lines=s.orders[place],split=mode==='split'
 const rounds=preset.rounds
 const [qty,Q]=useState(()=>rounds?roundQty(lines,rounds):lines.map(l=>split?0:l.qty)),[mix,M]=useState(mode==='mix'),[method,H]=useState('Efectivo'),[amounts,A]=useState({}),[cash,C]=useState(''),[manual,D]=useState(preset.discount||''),[error,E]=useState('')
 const [rate,setRate]=useState(preset.rate||0),[fixed,setFixed]=useState(''),[worker,setWorker]=useState(0),[via,setVia]=useState('Efectivo'),[accepted,accept]=useState(false)
 const last=s.log.find(x=>s.paid[place]?.includes(x.id)&&x.type==='sale')
 const [part,partSet]=useState(split&&last?.people>2?'Iguales':'Productos')
 const [count,countSet]=useState(last?.people>2?last.people-1:Math.max(2,s.service?.[place]?.guests||2)),[amountCOP,amountSet]=useState('')
 const monetary=split&&part!=='Productos',balance=total(lines)
 const share=part==='Iguales'?equalAmount(balance,+count):+amountCOP
 const {selected,remaining}=monetary?Number.isSafeInteger(share)&&share>0&&share<=balance?divideAmount(lines,share):{selected:[],remaining:lines}:divide(lines,qty)
 const [choice,choose]=useState(preset.choice||(+preset.discount?'manual':'')),[reason,explain]=useState('')
 const sum=total(selected),rule=s.promos?.find(p=>String(p.id)===choice)
 const discount=rule?discountFor(rule,selected):choice==='gift'?sum:choice==='manual'?+manual:0
 const net=sum-discount,gift=sum>0&&net===0
 const needsReason=choice==='manual'||choice==='gift'||rule?.kind==='loyal'
 const tip=gift?0:rate==='COP'?+fixed:Math.max(0,Math.round(net*rate/100)),due=net+tip
 const options={tip,tipWorker:worker,tipMethod:mix?via:method,accepted,...(monetary?{share,people:part==='Iguales'?+count:undefined}:{})}
 function reset(){C('');A({});D('');E('');accept(false);setRate(0);setFixed('')}
 const payments=gift?[]:mix?pays.map(method=>({method,value:Number(amounts[method]||0)})).filter(p=>p.value>0):[{method,value:due}]
 const rest=due-payments.reduce((a,p)=>a+p.value,0),needed=payments.find(p=>p.method==='Efectivo')?.value||0
 function change(i,n){Q(qty.map((v,j)=>i===j?n:v));C('');A({});D('');E('');accept(false)}
 function amount(m,v){A({...amounts,[m]:v});if(m==='Efectivo')C('')}
 function submit(e){
 e.preventDefault()
 try{const sale=makeSale(s,place,qty,+discount,payments,needed?+cash:0,new FormData(e.currentTarget).get('note').trim(),options);save({...sale,qty,rounds,promoId:rule?.id,discountReason:needsReason?reason:''},done)}catch(ex){E(ex.message)}
 }
 return <div className="overlay"><form className="box modal checkout" onSubmit={submit}>
 <div className="between"><h2>{rounds?(rounds.length===1?'Ronda ':'Rondas ')+rounds.join(', '):split?'Dividir cuenta':mix?'Combinar pagos':'Cobrar todo'} · {tableName(s,place)}</h2><HelpButton small/><button type="button" aria-label="Cerrar" onClick={close}><X/></button></div>
 <div className="payScroll">
 {rounds&&<p>Saldo de la mesa después del cobro · {price(total(remaining))}</p>}
 {split&&<><p>Saldo de la cuenta · {price(balance)}</p>
 <div className="tools">{['Productos','Iguales','Valor'].map(v=><button type="button" key={v} aria-pressed={v===part} className={v===part?'chosen':''} onClick={()=>{partSet(v);reset()}}>{v==='Iguales'?'Partes iguales':v}</button>)}</div>
 {part==='Productos'?<p>Marca qué productos paga esta persona o grupo y cuántos de cada uno.</p>:part==='Iguales'?<>
 <label>Personas que faltan por pagar<input type="number" required min="2" max={Math.min(999,balance)} value={count} onChange={e=>{countSet(e.target.value);reset()}}/></label>
 {!!share&&<small>Se cobra una parte ahora. {balance%count?balance%count+' de '+count+' partes llevan un peso adicional.':'Cada parte cuesta '+price(share)+'.'}</small>}</>:
 <label>Consumo de esta persona (COP)<input type="number" min="1" required max={balance} value={amountCOP} onChange={e=>{amountSet(e.target.value);reset()}}/></label>}
 {monetary&&<small>La propina es individual. Si queda un producto a medio pagar, termina de cobrarlo antes de editar el pedido.</small>}</>}
 {!monetary&&lines.map((l,i)=>rounds&&!qty[i]?null:<div className="pick" key={i}><div><b>{split?'':l.qty+' × '}{l.basis?'Saldo · ':''}{l.name}</b><small>Ronda {numberOf(l)} · {l.flavor} {price(l.price)} c/u</small></div>
 {split?<div className="step"><button type="button" aria-label={'Restar '+l.name} disabled={!qty[i]} onClick={()=>change(i,qty[i]-1)}><Minus/></button>
 <span>{qty[i]} de {l.qty}</span>
 <button type="button" aria-label={'Sumar '+l.name} disabled={qty[i]>=l.qty} onClick={()=>change(i,qty[i]+1)}><Plus/></button></div>:<b>{price(l.qty*l.price)}</b>}</div>)}
 {(admin||!!s.promos?.length)&&<details className="fold"><summary>Promoción o descuento{choice?" · Seleccionado":""}</summary><label>Descuento<select value={choice} onChange={e=>{choose(e.target.value);reset();explain('')}}>
 <option value="">Sin descuento</option>
 {(s.promos||[]).map(p=>{const off=discountFor(p,selected);return <option key={p.id} value={p.id} disabled={!off}>{p.name} · {off?'−'+price(off):'No aplica'}</option>})}
 {admin&&<><option value="manual">Descuento manual en pesos</option><option value="gift">Regalar lo seleccionado</option></>}
 </select></label></details>}
 {choice==='manual'&&<label>Descuento en este pago (COP)<input type="number" required min="1" max={Math.max(0,sum-1)} value={manual} onChange={e=>{D(e.target.value);accept(false)}}/></label>}
 {needsReason&&<label>{rule?'Referencia del cliente frecuente':'Motivo del descuento o cortesía'}<input maxLength="120" required value={reason} onChange={e=>explain(e.target.value)}/></label>}
 {!!discount&&<div className="row">Descuento<b>−{price(discount)}</b></div>}
 {rule&&!discount&&<p>Esta promoción no aplica. Revisa los productos o el horario.</p>}
 {gift?<div className="costbox">Cortesía · {price(sum)} de consumo. Se descontará el inventario sin recibir dinero.</div>:<>
 <h3>Propina voluntaria<Hint name="tip" label="Propina voluntaria"/></h3>
 <div className="tools">{[0,5,10,15,20,'COP'].map(v=><button type="button" key={v} className={rate===v?'chosen':''} aria-pressed={rate===v} onClick={()=>{setRate(v);accept(false);C('');A({})}}>{v==='COP'?'Otro valor':v?v+' %':'Sin propina'}</button>)}</div>
 {rate==='COP'&&<label>Propina (COP)<input type="number" required min="1" max="999999999" value={fixed} onChange={e=>{setFixed(e.target.value);accept(false)}}/></label>}
 {tip>0&&<><label>Asignar a<select value={worker} onChange={e=>setWorker(+e.target.value)}><option value={0}>Fondo común</option>{(s.servers||s.team).filter(w=>w.active).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
 {mix&&<label>Cómo se paga la propina<select value={via} onChange={e=>setVia(e.target.value)}>{pays.map(m=><option key={m}>{m}</option>)}</select></label>}
 <label><input type="checkbox" required checked={accepted} onChange={e=>accept(e.target.checked)}/> El cliente aceptó la propina de {price(tip)}</label></>}
 <div className="costbox">{tip>0&&<div className="between">Consumo {price(net)}<span>Propina +{price(tip)}</span></div>}<div className="between"><b>Por cobrar ahora</b><strong>{price(Math.max(0,due))}</strong></div>{split&&<div className="between">Queda en la cuenta <b>{price(total(remaining))}</b></div>}</div>
 <div className="between"><h3>Forma de pago</h3><button type="button" className={mix?'chosen':''} onClick={()=>{M(!mix);C('')}}>{mix?'Usar una sola forma de pago':'Combinar pagos'}</button></div>
 {mix?<><p>Indica cuánto paga con cada forma de pago.</p>{pays.map(m=><div className="mixrow" key={m}><label htmlFor={'part'+m}>{m}</label><input id={'part'+m} type="number" min="0" max={Math.max(0,due)} value={amounts[m]||''} placeholder="0" onChange={e=>amount(m,e.target.value)}/><button type="button" disabled={rest<=0} onClick={()=>amount(m,String(rest+Number(amounts[m]||0)))}>Resto</button></div>)}<div className="row"><span>{rest<0?'Exceso':'Falta asignar'}</span><b>{price(Math.abs(rest))}</b></div></>:<div className="choices">{pays.map(m=><button type="button" className={m===method?'chosen':''} key={m} onClick={()=>{H(m);C('')}}>{m}</button>)}</div>}
 {needed>0&&<><label>Efectivo recibido<input type="number" required min={needed} max="999999999" value={cash} onChange={e=>C(e.target.value)}/></label>
 <div className="cashKeys">{[5000,10000,20000,50000,100000].map(v=><button key={v} type="button" onClick={()=>C(String(+cash+v))}>+{price(v)}</button>)}
 <button type="button" onClick={()=>C(String(needed))}>Valor exacto</button><button type="button" onClick={()=>C('')}>Limpiar</button></div>
 <div className={+cash<needed?"changeDue short":"changeDue"} aria-live="polite">{+cash<needed?'Falta efectivo':'Cambio'}<strong>{price(Math.abs(+cash-needed))}</strong></div></>}
 {payments.some(p=>p.method!=='Efectivo')&&<p>Verifica los pagos electrónicos antes de confirmar.</p>}
 </>}
 <label>{split?'Persona o grupo':'Cliente o nota'} (opcional)<input name="note" maxLength="100"/></label>
 </div>
 {error&&<p className="warn" role="alert">{error}</p>}
 <button className="primary full submitBar" disabled={busy||!sum||net<0||rule&&!discount||needsReason&&!reason.trim()||rest!==0||!gift&&mix&&payments.length<2||needed>+cash}>{gift?'Confirmar cortesía':'Confirmar pago'} · {price(Math.max(0,due))}</button>
 </form></div>
}
