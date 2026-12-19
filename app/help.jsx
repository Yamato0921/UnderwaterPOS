import {cloneElement,useId,useState,useEffect,useRef,useContext,createContext} from 'react'
import {drills,correct} from './practice'
import {tableName} from './tables'
import {total} from './model'
import {price} from './cost'
import {createPortal} from 'react-dom'
import {CircleHelp,ChevronLeft,ChevronRight,CheckCircle2,X,Compass,BookOpen,PlayCircle,Settings,Info} from 'lucide-react'
import {forRole,paths,destinations,searchGuides} from './guides'
export const Learn=createContext(null)
export function useLearning(user,ready){
 const [page,open]=useState(''),[progress,set]=useState({}),[hasTeam,team]=useState(false),[error,warn]=useState('')
 const queue=useRef(Promise.resolve()),loaded=useRef(false)
 async function api(body){
  const res=await fetch('/api/learning',{method:body?'POST':'GET',headers:{'content-type':'application/json','x-shop':user.shop??0,'x-account':user.id,'x-role':user.role,'x-underwater':'pos','x-pos-mode':document.documentElement.dataset.mode||'local'},keepalive:!!body,body:JSON.stringify(body)})
  if(!res.ok)throw Error()
  return res.json()
 }
 function mark(topic,value=1){
  set(old=>({...old,[topic]:value}))
  queue.current=queue.current.then(()=>api({topic,value})).catch(()=>warn('No se pudo guardar parte del progreso. Revisa la conexión.'))
 }
 useEffect(()=>{
  if(!ready||loaded.current)return
  let live=true
  api().then(data=>{
   if(!live||!data.progress)return
   loaded.current=true
   set(old=>({...data.progress,...old}));team(!!data.hasTeam)
   if(!data.progress.seen&&!data.progress.disabled&&!document.querySelector('.overlay,aside.visible'))open(old=>old||'welcome')
  }).catch(()=>{if(live)warn('No se pudo consultar tu progreso. Puedes seguir usando la ayuda.')})
  return ()=>{live=false}
 },[ready])
 useEffect(()=>{
  function key(e){if(e.key==='F1'&&ready&&!document.querySelector('dialog[open]')){e.preventDefault();open('home')}}
  document.addEventListener('keydown',key)
  return ()=>document.removeEventListener('keydown',key)
 },[ready])
 function close(){if(page==='welcome')mark('seen');open('')}
 return {page,open,progress,mark,close,error,hasTeam}
}
export function HelpButton({small=false}){
 const ctx=useContext(Learn)
 if(!ctx)return null
 return <button type="button" className={small?"helpLaunch helpMini":"helpLaunch"} aria-label="Abrir ayuda" title="Ayuda (F1)" onClick={()=>ctx.open('home')}><CircleHelp/><span>Ayuda</span></button>
}
function Sheet({title,children,back,close}){
 const ref=useRef(null)
 useEffect(()=>{const d=ref.current;d.showModal();return ()=>d.close()},[])
 useEffect(()=>{ref.current.scrollTop=0},[title])
 return createPortal(<dialog className="learnPanel" ref={ref} onCancel={e=>{e.preventDefault();close()}} aria-label={title}>
 <div className="learnHead">{back&&<button aria-label="Volver a la ayuda" onClick={back}><ChevronLeft/></button>}<h2>{title}</h2><button aria-label="Cerrar ayuda" onClick={close}><X/></button></div>
 <div className="learnBody">{children}</div></dialog>,document.body)
}
export function Help({s,user,tab,jump,blocked}){
 const {page,open,progress,mark,close,error,hasTeam}=useContext(Learn)
 const [query,search]=useState('')
 useEffect(()=>{if(!page)search('')},[page])
 const admin=user.role==='admin',waiter=user.role==='mesero'
 const home=()=>open('home')
 const all=forRole(user.role,s.kind)
 const [pathTitle,...path]=paths[user.role]||paths.mesero
 const lessons=path.map(id=>all.find(g=>g.id===id)).filter(Boolean)
 const learned=lessons.filter(g=>progress['guide.'+g.id]).length
 const current=all.find(g=>g.id===page)
 const panel=(title,content,back=home)=><Sheet {...{title,back,close}}>{error&&<p className="caution">{error}</p>}{content}</Sheet>
 const go=(tab,id)=>{if(blocked)return;close();jump(tab,id)}
 if(!page)return null
 blocked=blocked||!!document.querySelector('.overlay')
 const steps=[
  ['.posHead .brand','Tu negocio','Comprueba el nombre del negocio antes de trabajar. Desde aquí puedes volver a tus negocios.'],
  ['.posHead nav button:first-child','Venta',waiter?'Agrega productos al pedido. La caja se encarga del cobro.':'Agrega productos, revisa el pedido y cobra el saldo o una parte.'],
  ['.posHead nav button:nth-child(2)','Mesas y pedidos','Elige dónde atender al cliente. Puedes buscar una mesa y revisar sus rondas.'],
  ['.posHead .status','Estado de la caja',admin?'Entra aquí para abrir el turno, revisar el efectivo y cerrar.':'Aquí puedes comprobar si la caja está abierta. Pulsa para actualizar.'],
  ...(admin?[['.posHead nav','Administración','En Productos administras precios y recetas. En Finanzas revisas las ganancias. En celular, pulsa Más para ver las secciones.']]:[]),
  ['.heading .helpLaunch','Ayuda a tu ritmo','Pulsa Ayuda para repasar las guías o practicar sin afectar el negocio.']
 ]
 if(page==='welcome')return panel('¡Bienvenido a Underwater POS!',<>
 {admin&&<button className="guideRow" disabled={blocked} onClick={()=>{mark('seen');open('setup')}}><Compass/>Prepara tu negocio<ChevronRight/></button>}
 {blocked&&<small>Para iniciar el recorrido, vuelve a la pantalla principal del negocio.</small>}
 <p>Te mostramos dónde encontrar lo que necesitas para trabajar. El recorrido no crea pedidos ni ventas.</p>
 <button className="primary full" disabled={blocked} onClick={()=>{mark('seen');if(progress.tour>=steps.length)mark('tour',0);open('tour')}}>{progress.tour>0&&progress.tour<steps.length?'Continuar recorrido':'Comenzar recorrido'}</button>
 <button className="full" onClick={close}>Explorar por mi cuenta</button>
 <button className="full" onClick={()=>{mark('disabled');close()}}>Desactivar ayudas automáticas</button></>,null)
 if(page==='tour')return <Tour ctx={{progress,mark,open,close}} steps={steps}/>
 if(page==='setup'&&admin)return panel('Prepara tu negocio',<Checklist {...{s,go,blocked}} ctx={{progress,mark,hasTeam,close}}/>)
 if(page==='settings')return panel('Preferencias de ayuda',<>
 {admin&&<button className="full" onClick={()=>open('setup')}>Consultar lista del negocio</button>}
 <p>Se guardan para tu cuenta en este negocio. Siempre podrás abrir Ayuda.</p>
 {[[ 'disabled','Desactivar ayudas automáticas'],['hintsOff','Ocultar explicaciones de los campos'],...(admin?[['setupHidden','Ocultar la lista de configuración']]:[])].map(([key,label])=><label className="learnSwitch" key={key}><input type="checkbox" checked={!!progress[key]} onChange={e=>mark(key,Number(e.target.checked))}/>{label}</label>)}
 <button className="full" disabled={blocked} onClick={()=>{mark('tour',0);mark('seen');open('tour')}}>Repetir recorrido desde el inicio</button></>)
 if(page.startsWith('practice'))return panel('Modo de práctica',<Practice key={page} {...{progress,mark,open,page}} exercises={drills(user.role)}/>,page==='practice'?home:()=>open('practice'))
 if(page==='path')return panel(pathTitle,<><p>Aprende en orden o elige por dónde empezar. Marca cada guía cuando la termines.</p>
 <progress value={learned} max={lessons.length}/><small>{learned} de {lessons.length} aprendidas</small>
 {lessons.map((g,i)=><button key={g.id} className="guideRow" onClick={()=>open(g.id)}>{progress['guide.'+g.id]?<CheckCircle2 className="learned"/>:i+1}<span>{g.title}</span><ChevronRight/></button>)}</>)
 if(current)return panel(current.title,<><ol className="guideSteps">{current.steps.map(t=><li key={t}>{t}</li>)}</ol>
 <button className="primary full" disabled={blocked} onClick={()=>go(current.tab,current.id)}>Ir a {destinations[current.tab]||'Equipo y permisos'} <ChevronRight/></button>
 {blocked&&<p>Termina o cierra el formulario para cambiar de sección.</p>}
 <button className="full" onClick={()=>{mark('guide.'+current.id,progress['guide.'+current.id]?0:1);open(path.includes(current.id)?'path':'home')}}>{progress['guide.'+current.id]?'Marcar como pendiente':'Marcar como aprendida'}</button></>)
 const list=searchGuides(all.slice().sort((a,b)=>Number(b.tab===tab)-Number(a.tab===tab)),query)
 return panel('Centro de ayuda',<>
 <input type="search" maxLength={100} placeholder="¿Cómo borro una cerveza?" aria-label="Buscar ayuda" value={query} onChange={e=>search(e.target.value)}/>
 {!query.trim()&&<>
 {admin&&!progress.setupHidden&&!progress.disabled&&<button className="guideRow setupHero" onClick={()=>open('setup')}><Compass/>Prepara tu negocio<ChevronRight/></button>}
 <button className="guideRow" onClick={()=>open('path')}><BookOpen/><span>{pathTitle}<small>{learned} de {lessons.length} guías de tu cargo</small></span><ChevronRight/></button>
 <button className="guideRow practiceLink" onClick={()=>open('practice')}><PlayCircle/><span>Modo de práctica<small>Ensaya sin tocar la caja</small></span><ChevronRight/></button>
 <div className="learnTools"><button onClick={()=>open('welcome')}><Compass/>Recorrido</button><button onClick={()=>open('settings')}><Settings/>Preferencias</button></div>
 <h3>Guías rápidas · {all.filter(g=>progress['guide.'+g.id]).length} de {all.length}</h3></>}
 {query.trim()&&<p role="status">{list.length?list.length+' guías relacionadas':'No encontramos una guía para tu cargo. Prueba con otras palabras.'} <button onClick={()=>search('')}>Ver todas</button></p>}
 {list.map(g=><button className="guideRow" key={g.id} onClick={()=>open(g.id)}>{progress['guide.'+g.id]?<CheckCircle2 className="learned"/>:<BookOpen/>}<span>{g.title}<small>{destinations[g.tab]||'Equipo y permisos'}</small></span><ChevronRight/></button>)}
 </>,null)
}

const tips={
 loss:'Si compras un kilo de limón y pierdes 100 gramos al prepararlo, escribe 10. El costo se reparte entre los 900 gramos que puedes usar.',
 stock:'Escribe lo que tienes, incluso lo que ya está apartado en pedidos. Cero significa agotado. Déjalo en blanco si no quieres controlar la cantidad.',
 limit:'Si hay ingredientes para 20 porciones pero solo puedes vender 12, escribe 12. Si lo dejas vacío, se tienen en cuenta los ingredientes.',
 price:'Es lo que paga el cliente por una unidad. Si vendes una cerveza por $6.000, escribe 6000.',
 buy:'Si compras 24 cervezas por $72.000, escribe 72000 aquí y 24 en unidades por compra. El costo por cerveza será $3.000.',
 amount:'Indica cuántas unidades incluye la compra. En una receta, indica cuánto obtienes al prepararla completa.',
 extra:'Incluye solo costos que todavía no sumaste, como el transporte de la compra.',
 margin:'Si vendes por $10.000 y el producto cuesta $6.000, quedan $4.000, el 40 % de la venta. Aquí puedes probar otro porcentaje para calcular un precio sugerido.',
 percent:'Si al trabajador le corresponden $5 por cada $100 de ventas asignadas, escribe 5.',
 tip:'Pregunta primero al cliente. Por ejemplo, un 10 % sobre $20.000 suma $2.000 a la cuenta. Puedes elegir Sin propina.',
 source:'Elige Efectivo de caja solo cuando el dinero salió del cajón. Si pagaste de tu bolsillo, elige Efectivo externo.',
 open:'Cuenta los billetes y monedas que dejas para dar cambio. No incluyas transferencias ni las ventas que esperas hacer.',
 close:'Cuenta lo que realmente tienes en el cajón. Si aparece una diferencia, revisa el efectivo inicial, los cobros, los pagos y las propinas antes de cerrar.',
 profit:'Es lo que queda al descontar costos, gastos y trabajo registrado. Puede bajar si faltan costos o hay turnos abiertos. Las compras aumentan el inventario.',
 cash:'Es el efectivo que debería haber en el cajón en este turno. No incluye tarjetas ni transferencias, aunque cambies las fechas del informe.'
}
export function HelpField({label,name,children}){
 const id=useId()
 return <div className="helpField"><div><label htmlFor={id}>{label}</label><Hint name={name} label={label}/></div>{cloneElement(children,{id})}</div>
}
export function Hint({name,label}){
 const ctx=useContext(Learn),[show,toggle]=useState(false)
 if(!tips[name]||ctx?.progress.hintsOff||ctx?.progress.disabled)return null
 return <><button className="helpHint" type="button" title={'Explicar '+label} aria-label="Ver explicación" onClick={e=>{e.preventDefault();e.stopPropagation();toggle(true)}}><Info/></button>
 {show&&<Sheet title={label} close={()=>toggle(false)}><p>{tips[name]}</p><button type="button" className="primary full" onClick={()=>toggle(false)}>Entendido</button></Sheet>}</>
}

function Tour({ctx,steps}){
 const {progress,mark,close,open}=ctx
 const dialog=useRef(null)
 const index=Math.min(progress.tour||0,steps.length-1)
 const [selector,title,text]=steps[index]
 const [spot,place]=useState(null)
 useEffect(()=>{const d=dialog.current;d.showModal();return ()=>d.close()},[])
 useEffect(()=>{
  const target=document.querySelector(selector)
  function align(){
   const rect=target?.getBoundingClientRect()
   if(!rect?.width){place(null);return}
   const {left,top,width,height}=rect
   place({left:left-3,top:top-3,width:width+6,height:height+6})
  }
  target?.scrollIntoView({block:'center',behavior:'instant'})
  align()
  window.addEventListener('resize',align)
  window.addEventListener('scroll',align,true)
  return ()=>{window.removeEventListener('resize',align);window.removeEventListener('scroll',align,true)}
 },[selector])
 const last=index===steps.length-1
 const y=spot?spot.top+spot.height+14:0
 return createPortal(<dialog className="learnTour" aria-label="Recorrido de bienvenida" ref={dialog} onCancel={e=>{e.preventDefault();close()}}>
 {spot&&<div className="tourRing" style={spot}/>}
 <div className="tourCard" style={spot&&window.innerHeight-y>245?{top:y}:spot&&spot.top>255?{bottom:window.innerHeight-spot.top+10}:{bottom:12}}>
 <div className="between"><strong>Paso {index+1} de {steps.length}</strong><button onClick={close} aria-label="Salir del recorrido"><X/></button></div>
 <progress value={index+1} max={steps.length}/><h2 aria-live="polite">{title}</h2><p>{text}</p>
 <div className="between"><button disabled={!index} onClick={()=>mark('tour',index-1)}>Atrás</button>
 <button className="primary" onClick={()=>{mark('tour',last?steps.length:index+1);if(last)open('home')}}>{last?'Terminar':'Siguiente'}<ChevronRight/></button></div>
 </div></dialog>,document.body)
}
function Checklist({s,ctx,go,blocked}){
 const {hasTeam,progress,mark}=ctx
 const tasks=[
 ['business','Datos del negocio',!!s.name?.trim()&&Number.isInteger(s.kind),'business'],
 ['catalog','Crear un producto con precio',s.items.some(x=>!x.hidden&&x.price>0),4],
 ...(s.kind<2?[['tables','Personalizar las mesas',Object.keys(s.tables||{}).length>0,1]]:[]),
 ['team','Invitar a un empleado',hasTeam,-1],
 ['sale','Registrar la primera venta',s.log.some(x=>x.type==='sale'&&!x.voided),0]
 ]
 const count=tasks.filter(([id,,done])=>done||progress['skip.'+id]).length
 const skipped=tasks.filter(([id,,done])=>!done&&progress['skip.'+id]).length
 return <><div className="learnProgress"><b>{Math.round(count/tasks.length*100)} % · {count-skipped} de {tasks.length} completados</b>
 <progress value={count} max={tasks.length}/><small>{skipped} omitidos · Puedes retomarlos cuando quieras.</small></div>
 {tasks.map(([id,label,done,dest])=><div className="setupTask" key={id}><div>{done?<CheckCircle2 className="learned"/>:<Compass/>}<b>{label}</b></div>
 {done?<small>Listo</small>:progress['skip.'+id]?<button onClick={()=>mark('skip.'+id,0)}>Retomar</button>:<div><button disabled={blocked} className="primary" onClick={()=>go(dest,id)}>Ir</button><button onClick={()=>mark('skip.'+id)}>Omitir</button></div>}</div>)}
 <p>Estos pasos abren el negocio actual. Si quieres ensayar sin guardar ventas, entra en Práctica.</p>
 <button className="full" onClick={()=>{mark('setupHidden',1);ctx.close()}}>Ocultar lista</button></>
}

export function Solution({issue,clear,s,pending,choose,finish,role}){
 const ctx=useContext(Learn)
 if(!issue)return null
 const closing=issue==='closing'
 const text=closing?'Antes de cerrar, revisa lo que sigue pendiente.':issue
 const topic=/receta/i.test(text)?'recipe':/inventario|agotado|insuficiente|ingrediente/i.test(text)?'stock':/pago|saldo|cobro|efectivo/i.test(text)?'pay':/caja|turno/.test(text)?'cash':/producto|precio/.test(text)?'product':'sale'
 const guide=forRole(role,s.kind).find(g=>g.id===topic)
 return <Sheet title={closing?'La caja sigue abierta':'Cambio sin guardar'} close={clear}>
 <p role="alert">{text}</p>
 {closing?<>{pending.map(p=><button className="guideRow" key={p} onClick={()=>{clear();choose(p)}}><span>{tableName(s,p)}<small>Ver pedido pendiente</small></span>{price(total(s.orders[p]))}<ChevronRight/></button>)}
 {Object.values(s.onDuty).map(x=><button key={x.worker} className="guideRow" onClick={()=>{clear();finish(x.worker)}}><span>{s.team[x.worker-1]?.name||'Trabajador'}<small>Revisar fin de turno</small></span><ChevronRight/></button>)}</>:<>
 <p>{issue.includes('actualizada')?'Comprueba los datos actuales antes de volver a intentarlo.':topic==='stock'?'Comprueba la cantidad disponible y lo reservado en otras mesas. Corrige la cantidad o pide a administración que revise el inventario.':topic==='pay'?'Revisa el saldo, las formas de pago y el dinero recibido.':'Revisa los datos indicados y vuelve a intentarlo.'}</p>
 <button type="button" className="full" onClick={()=>{clear();ctx.open(guide?.id||'home')}}>Consultar ayuda</button></>}
 <button className="primary full" onClick={clear}>Volver</button></Sheet>
}

function Practice({exercises,progress,mark,open,page}){
 const [value,input]=useState(''),[error,warn]=useState('')
 const chosen=exercises.find(x=>page==='practice.'+x.id)
 if(!chosen)return <><p>Todo aquí es de ejemplo. Solo se guarda tu avance. No se mueve dinero, inventario ni pedidos.</p>
 {exercises.map(({id,title,steps})=>{
  const key='practice.'+id,n=progress[key]||0
  return <button key={id} className="guideRow" onClick={()=>open(key)}>{n>=steps.length?<CheckCircle2 className="learned"/>:<PlayCircle/>}<span>{title}<small>{n>=steps.length?'Completado':n?'Continuar · Paso '+(n+1)+' de '+steps.length:steps.length+' pasos'}</small></span><ChevronRight/></button>
 })}</>
 const {steps,title,result}=chosen,n=progress[page]||0,step=steps[n]
 function answer(v){
  if(!correct(step,v))return warn(step.hint)
  warn('');input('');mark(page,n+1)
 }
 return <div className="exercise">
 <b className="practiceTag">PRÁCTICA · DATOS DE EJEMPLO</b>
 <h3>{title}</h3><progress value={Math.min(n,steps.length)} max={steps.length}/>
 {step?<div key={n}><small role="status">{n?'¡Bien! · ':''}Paso {n+1} de {steps.length}</small>
 <div className="fakeBill">{step.receipt}</div><p>{step.prompt}</p>
 {step.choices?<div className="learnTools">{step.choices.map(c=><button key={c} onClick={()=>answer(c)}>{c}</button>)}</div>:
 <form onSubmit={e=>{e.preventDefault();answer(value)}}><label>Tu respuesta<input inputMode="numeric" autoComplete="off" placeholder="Solo números" value={value} maxLength={10} onChange={e=>input(e.target.value)}/></label><button className="primary full">Comprobar</button></form>}
 {error&&<p className="caution" role="alert">{error} Inténtalo de nuevo.</p>}</div>:
 <><h3 role="status">¡Ejercicio completado!</h3><p>{result}</p><button className="primary full" onClick={()=>open('practice')}>Más ejercicios</button></>}
 {!!n&&<button className="full" onClick={()=>{warn('');input('');mark(page,0)}}>Repetir desde el inicio</button>}
 </div>
}
