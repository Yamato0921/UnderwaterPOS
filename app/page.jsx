'use client'
import {measureLabel,stockLabel,packLabel} from './measures'
import {Menu,Customize,RepeatRound} from './selling'
import Inventory from './inventory'
import Dashboard from './dashboard'
import MenuPreview from './menuPreview'
import RecipePanel from './recipePanel'
import ProfitPanel from './profitPanel'
import RoundCart,{RoundPrint,OrderCorrection} from './roundCart'
import {roundsOf,nextRound} from './rounds'
import Prebill from './prebill.jsx'
import {normalize} from './sales'
import Operations,{SendOrder} from './operations'
import {removals,orderChanges} from './service'
import {placesFor,tableName} from './tables'
import Team,{StaffForm,OpenTeam,ShiftTeam} from './team'
import {Users,UserPlus} from 'lucide-react'
import Outgoings from './outgoings.jsx'
import Ledger from './ledger'
import Checkout,{Paid} from './checkout'
import {methodText,byMethod,charged} from './payments'

import {reportView} from './reportDays'
import {useEffect,useState,useRef,useMemo,useCallback} from 'react'
import {Waves,Store,LayoutGrid,Wallet,History,Package,Search,Plus,Trash2,ReceiptText,ArrowRight,X,Printer,Download,ShoppingBag,Pencil,Minus,ChevronDown} from 'lucide-react'
import Editor,{Shop} from './editor'
import {category,types,starters,price,costing,unitCost,base,needs,shortage,example} from './cost'
import {Shirt,Box,Beer,Utensils,Settings,FlaskConical} from 'lucide-react'
import Panel,{Outflows} from './panel'
import Movement from './movement'
import {categoryLabel,day,movementName} from './finance'
import {historyCSV} from './history'
import {CheckCircle2,ChartColumn,ShoppingBasket,Ellipsis,SlidersHorizontal} from 'lucide-react'
import {Help,HelpButton,Learn,useLearning,HelpField,Solution} from './help'
import Art from './art'
import {cats,pays,flavors,initial,total,apply,summary} from './model'
const money=n=>'$'+Number(n).toLocaleString('es-CO'),date=t=>new Date(t).toLocaleString('es-CO',{dateStyle:'short',timeStyle:'short',timeZone:'America/Bogota'})
const tabs=['Venta','Mesas','Caja','Historial','Productos','Finanzas','Gastos y compras','Personal','Resumen'],icons=[Store,LayoutGrid,Wallet,History,Package,ChartColumn,ShoppingBasket,Users,LayoutGrid],allPlaces=['Mostrador','Para llevar',...Array.from({length:16},(_,i)=>'Mesa '+(i+1))]
const titles={labor:'Costo de personal',sale:'Recibo interno',expense:'Gasto',purchase:'Compra',open:'Apertura',close:'Cierre',void:'Anulación'}
function row(a,b){return <div className="row" key={a}><span>{a}</span><b>{b}</b></div>}
function report(r){
 const breakdown=r.pay!=null?r:r.breakdown
 return <>{row('Efectivo inicial',money(r.base))}{pays.map((m,i)=>row(m,money(r.methods[i])))}{row('Ventas netas',money(r.sales))}
 {r.tips&&<><h3>Propinas del turno</h3>{row('Recibidas',money(r.tips.collected))}{row('Entregadas',money(r.tips.distributed))}{row('Entrada en efectivo',money(r.tips.cashIn))}{row('Entrega desde caja',money(r.tips.cashOut))}</>}
 {breakdown?<><h3>Salidas del turno</h3>
 {row('Gastos del negocio',money(breakdown.expense))}
 {row('Inversión en inventario',money(breakdown.purchase))}
 {row('Pagos al personal',money(breakdown.pay))}
 {row('Adelantos',money(breakdown.advance))}
 {row('Total de pagos y gastos',money(breakdown.outflow))}
 {row('Ventas menos pagos y gastos',money(r.net))}
 <h3>Costos y ganancia</h3>
 {row('Ganado por el personal',money(breakdown.labor))}
 {!!breakdown.manual&&row('Pagos a personal sin registrar',money(breakdown.manual))}
 {row('Costo de lo vendido',breakdown.missing&&breakdown.provisional==null?'Incompleto':price(breakdown.cost))}
 {row('Consumos al costo',money(breakdown.staffCost))}
 {row('Descontado por consumos',money(breakdown.recovered))}
 </>:<>{row('Gastos y pagos del cierre original',money(r.expense))}{r.purchase!=null&&row('Compras de inventario',money(r.purchase))}</>}
 {r.purchase!=null&&<>
 {r.provisional!=null?row('Ganancia estimada',price(r.provisional)):row('Ganancia estimada',r.missing?'Pendiente':price(r.profit))}
 {!!r.missing&&<small>Movimientos con costos pendientes de descontar · {r.missing}. Consulta el detalle en Finanzas.</small>}
 {!!r.activeWorkers&&<small>Turnos abiertos que aún faltan por descontar · {r.activeWorkers}.</small>}
 {row('Salidas de efectivo de caja',money(r.cash))}</>}<hr/>{row('Efectivo esperado',money(r.expected))}</>}
function download(log){
const csv=historyCSV(log)
const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv'}));a.download='Movimientos.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
export default function Page({user,home,manage}){
const admin=user.role==='admin', waiter=user.role==='mesero'
const [root,set]=useState(initial),[ready,R]=useState(false),[busy,B]=useState(false),lock=useRef(false),[tab,T]=useState(admin?8:0),[place,P]=useState(allPlaces[0]),[q,Q]=useState(''),[cat,C]=useState(0),[modal,M]=useState(''),[obj,O]=useState({}),[amount,A]=useState(''),[cart,K]=useState(false),[err,E]=useState('')
const [shop,U]=useState(0),[materials,V]=useState(false)
const s=root.shops[shop]||root.shops[0],places=placesFor(s)
const groups=['Todos',...new Set([...(user.shop?starters[s.kind]:cats.slice(1)),...s.items.map(p=>category(p,cats))])],Icon=[Utensils,Beer,Shirt,Box][s.kind]
const [destination,route]=useState('')
const [issue,explain]=useState('')
const [moreNav,more]=useState(false)
const [notice,setNotice]=useState(null)
const noticeSet=text=>setNotice(text?{text}:null)
useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>noticeSet(''),5500);return()=>clearTimeout(timer)},[notice])
const [commercial,setCommercial]=useState(true)
const view=useMemo(()=>[3,5,6,7].includes(tab)?reportView(s,commercial):s,[s,commercial,tab])
function switchTo(i){setCommercial(true);U(i);P(allPlaces[0]);V(false);go(0);localStorage.setItem('pos-shop',String(i))}
const lines=s.orders[place]||[],units=lines.reduce((n,l)=>n+l.qty,0),sum=total(lines),paid=s.log.filter(x=>s.paid[place]?.includes(x.id)),paidTotal=paid.reduce((a,x)=>a+x.value,0),r=summary(s),pending=places.filter(p=>s.orders[p]?.length),selected=s.items.filter(p=>(!cat||groups[cat]===category(p,cats))&&normalize([p.name,p.variant,p.code].join(' ')).includes(normalize(q))&&(tab===4||!p.hidden))
const rounds=roundsOf(lines,paid,s.service?.[place]?.since),next=nextRound(rounds)
const [target,setTarget]=useState(null),[chosen,select]=useState([])
const selectedRounds=rounds.filter(g=>s.shift&&g.amount&&chosen.includes(g.n))
const active=target&&(target===next||rounds.some(g=>g.n===target&&g.amount))?target:rounds.filter(g=>g.amount).at(-1)?.n||1
function activate(n){setTarget(n);K(false)}
async function sync(){
try{const res=await fetch('/api/pos',{cache:'no-store',headers:{'x-shop':user.shop??0,'x-account':user.id,'x-role':user.role}});if(res.status===401||res.status===403&&res.headers.get('x-revoked'))return location.reload();if(!res.ok)throw Error();const state=await res.json();
set(state);const key=Number(localStorage.getItem('pos-shop'));U(state.shops[key]?key:0);R(true)}catch{E('No se pudo verificar la caja. Revisa la conexión con el computador de caja y vuelve a cargar la página.');R(false)}}
useEffect(()=>{sync()},[])
const refresh=useCallback(async()=>{
 if(lock.current||document.querySelector('.overlay'))return
 try{
  const res=await fetch('/api/pos',{cache:'no-store',headers:{'x-shop':user.shop??0,'x-account':user.id,'x-role':user.role}})
  if(res.status===401||res.status===403&&res.headers.get('x-revoked'))return location.reload()
  if(!res.ok)throw Error()
  const data=await res.json()
  if(!lock.current&&!document.querySelector('.overlay'))set(old=>data.rev>old.rev?data:old)
 }catch{E('No se pudieron actualizar los pedidos de cocina y barra.')}
},[])
function show(m,o={}){if(m==='personal')return go(7);O(o);M(m);A('');E('')}
function staff(kind,id=0,record){if(kind==='manage')return go(7);if(!s.team.length&&kind!=='profile'){go(7);show('staff',{kind:'profile'});return}show('staff',{kind,id,record})}
function go(t){route('');more(false);window.scrollTo(0,0);select([]);setTarget(null);V(false);T(t);Q('');C(0);K(false);M('')}
async function save(event,next=()=>M('')){
if(lock.current||!ready)return
lock.current=true;B(true);E('')
try{
const res=await fetch('/api/pos',{method:'POST',headers:{'x-shop':user.shop??0,'x-account':user.id,'x-role':user.role,'content-type':'application/json','x-underwater':'pos','x-pos-mode':document.documentElement.dataset.mode||'local'},body:JSON.stringify({rev:root.rev,event:{shop,shift:s.shift,...event}})})
if(res.status===409){M('');await sync();explain('Otra persona guardó cambios. Ya tienes la información actualizada.');return}
if(res.status===401||res.status===403&&res.headers.get('x-revoked'))return location.reload();if(res.status===422||res.status===403){explain((await res.json()).message);return}
if(!res.ok)throw Error()
const {entry:e,state,backup}=await res.json();set(state)
if(backup===false)alert('Caja cerrada. Falló el respaldo automático. Ejecuta Respaldar caja en el PC. No repitas el cierre.')
const message={sale:'Venta registrada',open:'Caja abierta',item:'Producto guardado',material:'Ingrediente o material guardado',purchase:'Compra registrada',expense:'Gasto registrado',void:'Venta anulada',supplier:'Proveedor guardado',table:'Mesa actualizada',staff:'Cambio guardado en Personal',kitchen:'Pedido actualizado'}[e.type]
if(message)noticeSet(message)
if(backup===true)noticeSet('Cierre guardado · Copia verificada')
if(e.type==='revise')noticeSet('Registro #'+e.ref+(e.action==='cancel'?' anulado':' corregido')+' · Cambio guardado en Historial')
next(e.type==='sale'&&admin?state.shops[shop].log[0]:e)
}catch{M('');await sync();E('Se actualizaron los datos o falló la conexión. Revisa el pedido y el historial antes de repetir la operación.')}
finally{B(false);lock.current=false}}
function order(ls,newTarget,removed){
 const next=ls.filter(l=>l.qty>0)
 const cuts=removals(s,place,next)
 const reductions=orderChanges(lines,next).filter(x=>x.before>x.after)
 const change={next,newTarget,removed,cuts,reductions}
 if(reductions.length||!next.length||cuts.length)return show('correctOrder',change)
 saveOrder(change)
}
function saveOrder({next,newTarget,removed,cuts,reductions},reason=''){
 save({type:'order',place,lines:next,reason},()=>{
  M('');select([])
  if(!reductions.length&&!cuts.length&&next.length){
   const added=next.reduce((n,l)=>n+l.qty,0)-lines.reduce((n,l)=>n+l.qty,0)
   noticeSet(tableName(s,place)+' · '+(added>1?added+' unidades agregadas':added===1?'Producto agregado':'Pedido actualizado'))
  }
  if(!next.length||newTarget)setTarget(newTarget||null)
  if(reductions.length||!next.length||cuts.length)noticeSet(tableName(s,place)+' · '+(!next.length?'Pedido vacío':removed?'Producto retirado':'Pedido corregido'))
 })
}
function adjust(i,qty){order(lines.map((l,j)=>i===j?{...l,qty}:l),undefined,qty===0?lines[i]:null)}

function choose(p){P(p);go(0)}
function submit(e){
e.preventDefault();let data=Object.fromEntries(new FormData(e.currentTarget)),value=Number(amount),note=data.note?.trim()
if(modal==='void'&&!note)return alert('Escribe el motivo de la anulación.')
if(modal==='void')return save({type:'void',payments:obj.payments,used:obj.used,ref:obj.id,reference:obj.num,lines:obj.lines,method:obj.method,value:obj.value,note})
save({type:modal,value,note,...(modal==='open'?{staff:new FormData(e.currentTarget).getAll('staff').map(Number),holiday:!!data.holiday}:{}),...(modal==='close'?{report:r,diff:value-r.expected}:{})})}
const field=(label,name,def='',min=0,required=true)=><label>{label}<input type="number" name={name} defaultValue={def} required={required} min={min} max="999999999" /></label>
const note=label=><label>{label}<input name="note" required={modal!=='pay'} maxLength={100}/></label>
const payInput=label=><HelpField name={modal} label={label}><input type="number" min={0} max="999999999" required value={amount} onChange={e=>A(e.target.value)}/></HelpField>
const action=t=><button className="primary full" disabled={busy}>{t}</button>
const learning=useLearning(user,ready)
function jump(t,id){if(t==='business')return show('business',{...s,id:shop,done:switchTo});if(t===-1)return manage?.();go(t);route(id||'');if(id==='recipe')V('recipes');if(id==='stock')V('inventory')}
const receipt=modal==='receipt'
if(!ready)return <div className="box access">{err||'Conectando…'}{err&&<button onClick={()=>location.reload()}>Recargar</button>}</div>
return <Learn.Provider value={{...learning,explain}}><div className={busy?'saving':''}>
<header className={moreNav?'posHead expanded':'posHead'}><button className="brand" onClick={()=>admin?show('shops'):home?.()}><i><Waves/></i><span>{s.name}</span><ChevronDown/></button>{admin&&<button className="navMore" aria-label={moreNav?'Cerrar menú':'Más secciones'} aria-expanded={moreNav} onClick={()=>more(!moreNav)}><Ellipsis/>{moreNav?'Cerrar':tab>2?tabs[tab]:'Más'}</button>}<nav>{tabs.map((t,i)=>{if(!admin&&i>1)return null;let Icon=icons[i];return <button key={t} aria-current={tab===i?'page':undefined} data-group={i<3?'venta':i<5?'registro':'gestion'} className={tab===i?'active':''} onClick={()=>go(i)}><Icon/>{i===1&&s.kind>=2?'Pedidos':t}</button>})}</nav><button className={'status '+(s.shift?'on':'')} onClick={()=>admin?go(2):sync()}><em/>{!ready?'Conectando':s.shift?'Caja abierta':'Caja cerrada'}</button></header>
{err&&<div className="warn" onClick={()=>location.reload()}>{err} · Recargar</div>}
{notice&&<div className="revisionDone" role="status"><CheckCircle2/>{notice.text}<button aria-label="Cerrar aviso" onClick={()=>noticeSet('')}><X/></button></div>}
<main className={tab===0?'sell':''}>
<section className={'area area'+tab}>
<div className="heading"><h1>{['Punto de venta',s.kind>=2?'Pedidos':'Mesas y pedidos','Control de caja','Historial','Productos','Finanzas','Gastos y compras','Personal','Resumen del negocio'][tab]}</h1><HelpButton/>
{tab===4&&admin&&<button onClick={()=>show('menuPreview')}><Printer/>Vista del men�</button>}{tab===7&&<button className="primary" onClick={()=>staff('profile')}><UserPlus/>Nuevo trabajador</button>}{tab===6&&<div className="tools"><button onClick={()=>show('expense')}><Plus/>Nuevo gasto</button><button className="primary" onClick={()=>show('purchase')}><ShoppingBasket/>Registrar compra</button></div>}
{(tab===0||tab===4)&&<div className="search"><Search/><input placeholder={['recipes','profit'].includes(materials)?'Buscar producto o código':materials==='inventory'?'Buscar artículo o presentación':materials?"Buscar ingrediente o material...":"Buscar producto o código..."} value={q} onChange={e=>Q(e.target.value)}/></div>}

{tab===4&&materials!=='profit'&&<button className="primary" onClick={()=>materials==='recipes'?show('edit',{i:s.items.length,c:7,group:groups[cat||1],parts:[],amount:1,stock:null}):materials?show('material',{id:s.ms.length}):show('edit',{i:s.items.length,c:7,group:groups[cat||1]})}><Plus/>{materials==='recipes'?'Nuevo producto con receta':materials?'Nuevo ingrediente o material':'Nuevo producto'}</button>}</div>
 {[3,5,6].includes(tab)&&<details className="dateBasis box fold"><summary><SlidersHorizontal/>Agrupar por {commercial?'jornada comercial':'fecha calendario'}</summary><div className="tools">{['Jornada comercial','Fecha calendario'].map((t,i)=><button key={t} className={commercial===!i?'chosen':''} aria-pressed={commercial===!i} onClick={()=>setCommercial(!i)}>{t}</button>)}</div>
 <small>{commercial?'Los turnos se agrupan por su fecha de apertura, incluso después de medianoche. Fuera de turno se usa la fecha indicada.':'Cada movimiento se agrupa por su fecha en Colombia. Se respetan las fechas manuales.'}
 {commercial&&view.latest&&<b> {s.shift?'Apertura actual':'Última apertura'} · {view.latest}</b>}</small></details>}
{tab===4&&<><div className="toolbar"><div className="tools"><button className={!materials?'chosen':''} onClick={()=>{V(false);Q('')}}><Package/>Catálogo</button><button className={materials===true?'chosen':''} onClick={()=>{V(true);Q('')}}><FlaskConical/>Ingredientes y materiales</button><button className={materials==='inventory'?'chosen':''} onClick={()=>{V('inventory');Q('')}}>Inventario</button><button className={materials==='recipes'?'chosen':''} onClick={()=>{V('recipes');Q('')}}>Recetas</button><button className={materials==='profit'?'chosen':''} onClick={()=>{V('profit');Q('')}}>Ganancia por producto</button></div>
{!s.items.some(x=>x.name==='Picada · Ejemplo')&&<button onClick={()=>show('sample')}>Ejemplo de picada</button>}</div>
{materials==='profit'&&<ProfitPanel key={shop} {...{s,q,show}}/>}
{materials==='recipes'&&<RecipePanel key={shop} {...{s,q,show}}/>}
{materials==='inventory'&&<Inventory key={shop} {...{s,q,show}}/>}
{materials===true&&<><p>Registra compras por peso, volumen o unidades. Las preparaciones combinan ingredientes que puedes usar en varias recetas.</p>
<div className="list">{s.ms.filter(m=>m.name.toLowerCase().includes(q.toLowerCase())).map(m=><button key={m.id} onClick={()=>show('material',m)}><span>{m.name}<small>{m.parts?'Preparación':'Compra'} · {m.pack?packLabel(m.pack):m.amount+' '+m.unit}</small></span><span>{price(unitCost(m,s.ms))} / {base(m.unit)}<small>{m.stock!=null?'En inventario '+stockLabel(m):m.parts?'Por receta':'Sin seguimiento de inventario'}</small></span><Pencil/></button>)}</div>{!s.ms.length&&<p>Aún no tienes ingredientes ni materiales. Empieza con «Nuevo ingrediente o material».</p>}</>}</>}
{tab===0&&<Menu key={shop} {...{s,shop:user.shop??0,selected,groups,cat,C,Icon,show,place,choose,pending,order,admin,active}}/>}
{tab===4&&!materials&&<><div className="cats">{groups.map((t,i)=><button key={t} className={cat===i?'chosen':''} onClick={()=>C(i)}>{t}</button>)}</div>
<div className="grid">{selected.map(p=><button className="product" key={p.i} onClick={()=>show('edit',p)}><div className={'pic bg'+p.i%6}>{p.photo?<img alt="" src={p.photo}/>:p.c===7?<Icon className="generic"/>:<Art p={p}/>}</div><div className="info"><b>{p.name}</b>{p.variant&&<small>{p.variant}</small>}<div className="between"><strong>{p.price?money(p.price):'Fijar precio'}</strong><i>{tab===4?<Pencil/>:<Plus/>}</i></div> {tab===4&&<small>{p.parts?'Receta':'Producto sin receta'} · {costing(p,s.ms)==null?'Costo pendiente':'Costo '+price(costing(p,s.ms))}</small>}{(p.hidden||p.stock!==null)&&<small>{p.hidden?'Oculto':'En inventario: '+stockLabel(p)}</small>}</div></button>)}</div>{!selected.length&&<p>{s.items.length?'No hay productos con ese nombre en esta categoría.':'Tu catálogo está vacío. Añade productos en la sección Productos.'}</p>}</>}
{tab===8&&admin&&<Dashboard s={s} go={jump} kitchen={()=>jump(1,'kitchen')}/>}
{tab===1&&<Operations key={shop+destination} initialView={destination==='kitchen'?1:0} {...{s,admin,choose,save,sync,busy,refresh}}/>}
{tab===7&&<Team key={shop+destination} initialTab={destination==='staff'&&s.team.length?4:0} s={view} show={staff}/>}{tab===6&&<Outgoings key={shop} s={view} show={show}/>}{tab===5&&<Panel key={shop} cash={s.shift?r.expected:null} s={view} show={show} save={save} busy={busy}/>}{tab===2&&<div className="box summary"><h2>{s.shift?'Turno en curso':'Caja cerrada'}</h2>{s.shift?<><p>Jornada comercial · Apertura {date(s.log.find(x=>x.id===s.shift).time)}</p><div className="cashNow"><span>Efectivo esperado<strong>{money(r.expected)}</strong></span><span>Ventas del turno<strong>{money(r.sales)}</strong></span><span>Pedidos abiertos<strong>{pending.length}</strong></span></div><details className="fold"><summary>Ver movimientos y cálculo del turno</summary>{report(r)}</details><ShiftTeam s={s} show={staff}/><div className="tools"><button className="primary" onClick={()=>Object.keys(s.onDuty).length||pending.length?explain('closing'):show('close')}>Cerrar caja</button></div><Outflows s={s} shift={s.shift}/></>:<><p>Registra el efectivo inicial antes de cobrar la primera venta.</p><button className="primary" onClick={()=>show('open')}>Abrir caja</button></>}</div>}
{tab===3&&<Ledger key={shop} s={view} show={show} report={report} csv={download}/>}
</section>
{!tab&&<><aside className={cart?'visible':''}><div className="between"><h2>Pedido actual <small>{units} {units===1?'unidad':'unidades'}</small></h2><HelpButton small/><button className="icon" aria-label="Vaciar pedido" disabled={!lines.length||lines.some(l=>l.basis)} onClick={()=>order([])}><Trash2/></button><button className="mobile" aria-label="Volver a productos" onClick={()=>K(false)}><X/></button></div>
<div className="placeTools"><button className="select" onClick={()=>go(1)}><Store/>{tableName(s,place)}<ChevronDown/></button>
{!!sum&&<button onClick={()=>show('prebill')}><ReceiptText/>Precuenta</button>}</div>
{!!sum&&s.kind<2&&<SendOrder {...{s,place,save,busy}}/>}
<div className="lines">{!lines.length?<div className="empty"><i><ShoppingBag/></i><h3>Tu pedido está vacío</h3><p>Selecciona un producto del menú<br/>para agregarlo al pedido.</p></div>:<RoundCart key={shop+':'+place+':'+s.service?.[place]?.since} groups={rounds} locked={lines.some(l=>l.basis)} {...{s,active,activate,show,adjust,waiter,busy,chosen,select}}/>}<Paid paid={paid} show={show}/></div>
<div className="foot">{paidTotal?<>{row('Total de la cuenta',money(sum+paidTotal))}{row('Consumo pagado',money(paidTotal))}</>:row('Productos',lines.reduce((a,l)=>a+l.qty,0))}<div className="between"><h2>{paidTotal?'Saldo pendiente':'Total'}</h2><h2>{money(sum)}</h2></div>
{admin&&sum>0&&s.team.some(w=>w.active)&&!paid.length&&<button className="consume" onClick={()=>staff('consume')}><Users/>Consumo de trabajador</button>}{waiter?<small>Los pedidos se guardan al instante. El cajero realiza el cobro.</small>:!admin&&!s.shift?<small>Administración debe abrir caja para cobrar.</small>:selectedRounds.length?<><button className="full" onClick={()=>select([])}>Quitar selección</button>
<button className="primary full" disabled={busy} onClick={()=>show('pay',{rounds:selectedRounds.map(g=>g.n)})}>Pagar {selectedRounds.length===1?'ronda ':'rondas '}{selectedRounds.map(g=>g.n).join(', ')} · {money(selectedRounds.reduce((v,g)=>v+g.amount,0))}</button></>:<><div className="splitbuttons"><button disabled={!sum||!ready} onClick={()=>show(s.shift?'split':'open')}>Dividir cuenta</button><button disabled={!sum||!ready} onClick={()=>show(s.shift?'mix':'open')}>Combinar pagos</button></div>
<button disabled={!sum||!ready} className="primary full" onClick={()=>show(s.shift?'pay':'open')}>{s.shift||!sum?paidTotal?'Cobrar saldo':'Cobrar todo':'Abrir caja para cobrar'}<ArrowRight/></button></>}</div></aside><button className="mobile bar primary" onClick={()=>K(true)}><ShoppingBag/>Ver pedido ({units}) · {tableName(s,place)} <b>{money(sum)}</b></button></>}
</main>
{modal==='menuPreview'&&<MenuPreview s={s} close={()=>M('')}/>}
{modal==='correctOrder'&&<OrderCorrection {...{s,place,admin,busy}} change={obj} close={()=>M('')} accept={reason=>saveOrder(obj,reason)}/>}
{modal==='roundPrint'&&<RoundPrint {...{s,obj}} close={()=>M('')}/>}
{modal==='round'&&<RepeatRound lines={obj.lines} source={obj.source} next={next} busy={busy} order={added=>order([...lines,...added],next)} close={()=>M('')}/>}
 {modal==='custom'?<Customize {...{s,shop:user.shop??0,obj,lines,order,busy,active}} close={()=>M('')}/>:modal==='prebill'?<Prebill rounds={obj.rounds} {...{s,place,waiter,admin}} close={()=>M('')} charge={preset=>show('pay',preset)}/>:modal==='staff'?<StaffForm key={obj.kind+obj.id} s={s} action={obj} show={staff} save={save} busy={busy} place={place} close={consumed=>{M('');if(consumed===true)K(false)}}/>:['pay','split','mix'].includes(modal)?<Checkout admin={admin} preset={obj} s={s} place={place} mode={modal} busy={busy} save={save} close={()=>M('')} done={x=>{select([]);setTarget(null);if(!x.remaining.length)K(false);show('receipt',x)}}/>:['purchase','expense','supplier'].includes(modal)?<Movement preset={obj} mode={modal} busy={busy} s={s} close={()=>M('')} save={save} today={day(Date.now())} expected={r.expected}/>:['edit','material','shops','business','sample'].includes(modal)?<div className="overlay"><div className="box modal wide">
{['edit','material'].includes(modal)?<Editor mat={modal==='material'} obj={obj} s={s} save={save} groups={groups} busy={busy} close={()=>M('')}/>:<>
<div className="between"><h2>{modal==='shops'?'Mis negocios':modal==='sample'?'Costo de una picada':'Datos del negocio'}</h2><button onClick={()=>M('')}><X/></button></div>
{modal==='shops'?<><div className="list">{root.shops.map((v,i)=><button key={i} onClick={()=>switchTo(i)}><span>{v.name}<small>{types[v.kind]}</small></span>{i===shop?'Actual':'Cambiar'}</button>)}</div>{admin&&<div className="tools"><button onClick={()=>show('business',{...s,id:shop,done:switchTo})}><Settings/>Editar actual</button><button onClick={home}>Volver a mis negocios</button></div>}</>:modal==='sample'?<><p>Se agregarán seis ingredientes y materiales, una preparación de salsa rosada y una picada oculta en ventas. Los precios y cantidades son ilustrativos. No se modificarán tus productos existentes.</p><button className="primary full" onClick={()=>{const data=example(s.ms.length,s.items.length);save({type:'example',...data},()=>{V(false);C(0);Q('');show('edit',data.item)})}}>Cargar y revisar receta</button></>:<Shop obj={obj} save={save} busy={busy}/>}</>}
</div></div>:modal&&!['round','roundPrint','correctOrder','menuPreview'].includes(modal)&&<div className="overlay"><form className="box modal" onSubmit={submit} key={modal}>
<div className="between"><h2>{{edit:'Producto',flavor:obj.name,open:'Abrir caja',close:'Cerrar caja',pay:'Cobrar · '+place,receipt:s.name,void:'Anular recibo #'+obj.num}[modal]}</h2><button aria-label="Cerrar" type="button" onClick={()=>M('')}><X/></button></div>
{modal==='open'&&<>{payInput('¿Con cuánto efectivo abres la caja? (COP)')}<OpenTeam s={s}/>{action('Abrir caja')}</>}

{modal==='close'&&<>{report(r)}<ShiftTeam s={s} read/><Outflows s={s} shift={s.shift}/>{payInput('Efectivo contado (COP)')}{row('Diferencia',money(+amount-r.expected))}{action('Confirmar cierre')}</>}
{modal==='void'&&<><p>Confirma la devolución de {money(charged(obj))} por {methodText(obj)}. {s.paid[obj.place]?.includes(obj.id)?'Los productos volverán al saldo pendiente.':''} La venta se descontará del turno y se reintegrará el inventario. El reembolso se realiza por separado.</p>{note('Motivo')}{action('Confirmar anulación')}</>}
{receipt&&<><h3>{obj.type==='sale'?titles.sale:movementName(obj)||titles[obj.type]} {obj.num?'#'+obj.num:''} {obj.voided?obj.type==='expense'?'· ANULADO':'· ANULADA':obj.changes?.length?'· CORREGIDO':''}</h3><p>{s.address}<br/>{obj.day||date(obj.time)} · {obj.tableName||obj.place||(obj.shift?'Turno '+obj.shift:obj.type==='open'?'Turno '+obj.id:'Fuera de turno')}</p><hr/>
{obj.businessDay&&obj.businessDay!==obj.calendarDay&&<p>Jornada {obj.businessDay} · Calendario {obj.calendarDay}</p>}
{obj.lines?.map((l,i)=><div key={i}>{row((l.roundNo?'Ronda '+l.roundNo+' · ':'')+(l.basis?'Parte · ':l.qty+' × ')+l.name+' '+l.flavor,money(l.price*l.qty))}</div>)}
{obj.discount>0&&row(obj.promoName||'Descuento',money(obj.discount))}
{obj.report&&<>{s.log.some(x=>x.shift===obj.shift&&(x.changes?.some(c=>c.id>obj.id)||x.costChanges?.some(id=>id>obj.id)))&&<p>Cierre original. Hay cambios posteriores en Finanzas.</p>}{report(obj.report)}<ShiftTeam s={s} shift={obj.shift} read/><Outflows s={s} shift={obj.shift}/></>}
{obj.changes?.map(c=><p key={c.id}>{c.action==='cancel'?'Anulación':'Corrección'} · {date(c.time)} · {c.reason}</p>)}
{obj.invoice&&<p>Factura {obj.invoice}</p>}{obj.category&&<p>{categoryLabel(obj.category)} · {obj.vendor}</p>}
{obj.goods?.map((l,i)=><div key={i}>{row(l.name+' · '+l.qty+' × '+measureLabel(l),money(l.value))}</div>)}
{!!obj.tip&&<>{row('Consumo neto',money(obj.value))}{row('Propina voluntaria · '+obj.tipMethod,money(obj.tip))}</>}
{obj.payments?.length>1&&obj.payments.map(p=>row(p.method,money(p.value)))}
{obj.staffUse?<>{row('Costo de productos',obj.staffCost==null?'Sin configurar':money(obj.staffCost))}{row('Descontado del saldo',money(obj.recovered))}<small>Sin movimiento de caja</small></>:row(obj.report?'Contado':obj.payments?.length>1?'Total mixto':obj.method||'Valor',money(charged(obj)))}
{obj.remaining?.length>0&&!obj.voided&&row('Saldo al emitir',money(total(obj.remaining)))}
{obj.report&&row('Diferencia',money(obj.diff))}
{obj.type==='sale'&&byMethod(obj,'Efectivo')>0&&<>{row('Efectivo recibido',money(obj.received))}{row('Cambio',money(obj.received-byMethod(obj,'Efectivo')))}</>}
{obj.reference&&<p>Recibo #{obj.reference}</p>}<p>{obj.note}</p><small>Control interno · No es factura electrónica ni documento equivalente DIAN.</small>
<button type="button" className="primary full" onClick={()=>window.print()}><Printer/>Imprimir / PDF</button>
{admin&&obj.type==='sale'&&!obj.voided&&obj.shift===s.shift&&<button type="button" className="full danger" onClick={()=>show('void',obj)}>Anular venta</button>}</>}
</form></div>}
<Solution {...{s,pending,choose,issue}} role={user.role} clear={()=>explain('')} finish={id=>staff('finish',id)}/>
<Help {...{s,user,tab,jump}} blocked={!!modal||busy||cart||!!issue}/></div></Learn.Provider>}
