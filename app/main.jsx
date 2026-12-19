import {createRoot} from 'react-dom/client'
import {useState,useEffect} from 'react'
import {Waves,Eye,EyeOff,Store,BriefcaseBusiness,Mail,ArrowRight,LogOut,Plus,ChevronLeft,Users,RefreshCw,UserRound,Check,Copy} from 'lucide-react'
import {types} from './cost'
import Page from './page.jsx'
import Activity from './activity.jsx'
import {Connections,GoogleButton,Recovery,Verify,QRCreate,QRReader} from './identity.jsx'
const mode=document.documentElement.dataset.mode
const roles={mesero:'Mesero',cajero:'Cajero',admin:'Administrador'}
const values=f=>Object.fromEntries(new FormData(f))
function Mode(){return mode?<strong className={'registerMode '+mode}>{mode==='ensayo'?'ENSAYO · Datos de prueba':'CAJA REAL · Ventas del negocio'}</strong>:null}
const brand=<div className="uwLogo"><i><Waves/></i>Underwater <span>POS</span></div>
function Session(){
 useEffect(()=>{
  function closeMenu(e){
   const menu=document.querySelector('.sessionMenu[open]')
   if(!menu)return
   if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
   else if(!menu.contains(e.target))menu.open=false
  }
  document.addEventListener('pointerdown',closeMenu)
  document.addEventListener('keydown',closeMenu)
  return ()=>{document.removeEventListener('pointerdown',closeMenu);document.removeEventListener('keydown',closeMenu)}
 },[])
 const [user,U]=useState(),[data,D]=useState(),[view,V]=useState('home'),[selected,S]=useState(),[team,T]=useState(),[error,E]=useState(''),[busy,B]=useState(false),[info,I]=useState(''),[audit,A]=useState(false),[signUp,J]=useState(false),[visible,P]=useState(false)
 async function api(path,body){
  const res=await fetch('/api/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','x-underwater':'pos','x-pos-mode':mode||'local','x-shop':selected?.shop??0,'x-account':user?.id||''},body:JSON.stringify(body),cache:'no-store'})
  if(res.headers.get('x-revoked')||res.status===401&&user)return location.reload()
  const x=await res.json()
  if(!res.ok)throw Error(x.message)
  return x
 }
 async function run(fn){
  if(busy)return
  B(true);E('');I('')
  try{await fn()}catch(e){E(e instanceof TypeError?'No se pudo conectar con el POS. Vuelve a intentarlo.':e.message)}
  finally{B(false)}
 }
 const go=v=>{E('');I('');V(v)}
 const refresh=async()=>D(await api('panel'))
 async function home(){await refresh();S(null);go('home')}
 async function enter(m){S({...m,...await api('panel',{action:'enter',shop:m.shop})});go('pos')}
 async function manage(){T(await api('users'));go('team')}
 async function change(b){
  const out=await api('panel',{shop:selected?.shop,...b})
  if(view==='team'){
   Q(out.image?{...out,role:b.role}:null)
   setCode(out.image?'':out.code||'')
   I(out.sent?'Invitación enviada por Gmail.':out.image?'QR listo. Solo la primera persona que lo acepte recibirá acceso.':out.code?'No se envió el correo. Comparte este código por privado o cancela la invitación.':'Cambio guardado.')
   T(await api('users'))
  }
  else{await home();I(({invite:'Invitación creada',accept:'Invitación aceptada',reject:'Invitación rechazada',email:'Correo actualizado',create:'Negocio creado'})[b.action]||'')}
 }
 const [code,setCode]=useState('')
 const [config,F]=useState({}),[recover,R]=useState(false),[qr,Q]=useState(null),[google,G]=useState(false)
 const ctx={api,run,busy,options:config,I,refresh}
 useEffect(()=>{
  api('options').then(F).catch(()=>{})
  const status=location.hash.slice(8)
  if(!location.hash.startsWith('#google-'))return
  history.replaceState(null,'',location.pathname)
  if(status==='signup'){J(true);G(true)}
  const messages={
   permission:'Faltó el permiso de envío. Al conectar Gmail marca la casilla para enviar correos en tu nombre antes de continuar.',
   offline:'Google no concedió acceso para enviar correos cuando no estás conectado. Vuelve a conectar Gmail y revisa los permisos.',
   expired:'El intento venció o ya fue utilizado. Empieza de nuevo desde el POS.',
   browser:'La autorización no coincide con el navegador. Inicia y termina el proceso en la misma ventana.',
   denied:'Google no concedió la autorización. Revisa la cuenta de prueba y los permisos solicitados.',
   client:'Google no reconoció el cliente. Revisa el ID, el secreto y la dirección de retorno.',
   exchange:'El servidor no logró completar la conexión con Google. Comprueba la conexión y vuelve a intentarlo.',
   identity:'No se pudo verificar la identidad de Google. Revisa la cuenta y vuelve a intentarlo.',
   session:'Se cerró tu sesión de propietario. Entra de nuevo antes de conectar Google.'
  }
  if(Object.hasOwn(messages,status)){E(messages[status]);return}
  I(({failed:'No se pudo completar la autorización de Google. Vuelve a intentarlo.',linked:'Google vinculado y correo verificado.',gmail:'Gmail conectado.',existing:'Ya existe un perfil con este correo. Entra con tu contraseña y vincula Google en Mi perfil.',signup:'Google confirmó tu correo. Elige un usuario y una contraseña para acceder también sin Internet.'})[status]||'')
 },[])
 useEffect(()=>{(async()=>{try{U(await api('me'));await refresh()}catch(e){U(null);if(e.message!=='Inicia sesión.')E(e.message)}})()},[])
 useEffect(()=>{
  if(!user||view!=='home')return
  let live=true
  const timer=setInterval(async()=>{try{if(!document.hidden&&!busy){const next=await api('panel');if(live)D(next)}}catch{}},15000)
  return ()=>{live=false;clearInterval(timer)}
 },[user,view,busy])
 const warning=<>{error&&<p className="uwError" role="alert">{error}</p>}{info&&<p className="uwInfo" role="status">{info}</p>}</>
 const logout=<button disabled={busy} onClick={()=>run(async()=>{await api('logout',{});location.reload()})}><LogOut/>Salir</button>
 if(user===undefined)return <p className="access">Conectando…</p>
 if(!user)return <div className="uw uwLogin"><div className="uwCover">{brand}<div><small>UNDERWATER · PUNTO DE VENTA</small><h1>Todo empieza<br/>en tu mesa.</h1></div><Waves className="uwWaves"/></div>
 <div className="uwForm">{recover?<Recovery ctx={ctx} warning={warning} back={()=>{R(false);E('');I('')}}/>:<form key={signUp} onSubmit={e=>{
  e.preventDefault();const d=values(e.currentTarget)
  run(async()=>{if(signUp){await api('register',{...d,google});J(false);G(false)}U(await api('login',d));await refresh()})
 }}>
 {brand}<Mode/><h1>{signUp?'Crea tu cuenta':'¡Hola de nuevo!'}</h1><p>{signUp?'Un perfil para todos tus negocios.':'Entra para elegir dónde trabajar.'}</p>
 <label>Usuario<input required name="username" autoComplete="username" minLength={3} maxLength={48} placeholder="Tu nombre de usuario"/></label>
 {signUp&&!google&&<label>Correo para invitaciones (opcional)<input type="email" name="email" autoComplete="email"/></label>}
 <label>Contraseña<span className="uwPass"><input type={visible?'text':'password'} name="pass" minLength={signUp?12:1} maxLength={128} required autoComplete={signUp?'new-password':'current-password'} placeholder={signUp?'Mínimo 12 caracteres':'Tu contraseña'}/><button aria-label={visible?'Ocultar contraseña':'Mostrar contraseña'} type="button" onClick={()=>P(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></span></label>
 {warning}<button disabled={busy} className="primary">{signUp?'Crear cuenta':'Iniciar sesión'}<ArrowRight/></button>
 {!google&&config.callback&&(config.google?<GoogleButton {...ctx}/>:<button type="button" onClick={()=>I("Falta configurar Google. El propietario puede hacerlo desde Equipo y permisos → Google y Gmail.")}>Continuar con Google · Sin configurar</button>)}
 {!signUp&&<button className="uwLink" type="button" onClick={()=>{E('');I('');if(config.mail)R(true);else I('Falta conectar Gmail en Equipo y permisos para habilitar la recuperación.')}}>¿Olvidaste tu contraseña?</button>}
  <button type="button" disabled={busy} className="uwLink" onClick={()=>{J(!signUp);G(false);I("");P(false);E('')}}>{signUp?'Ya tengo una cuenta':'Crear mi cuenta personal'}</button>
 </form>}</div></div>
 if(!data)return <div className="access">{warning}<button onClick={()=>run(home)}>Volver a conectar</button>{logout}</div>
 if(view==='pos')return <><div className="session"><Mode/><strong>{user.username} · {roles[selected.role]}</strong>
 <details className="sessionMenu"><summary><UserRound/>Mi cuenta</summary><div onClick={e=>{if(e.target.closest("button"))e.currentTarget.parentElement.open=false}}><button onClick={()=>run(home)}><Store/>Mis negocios</button>
 {selected.role==='admin'&&<><button onClick={()=>run(manage)}><Users/>Equipo y permisos</button><button onClick={()=>A(true)}><BriefcaseBusiness/>Historial de actividad</button></>}
 <button onClick={()=>location.reload()}><RefreshCw/>Actualizar</button>{logout}</div></details></div>
 {warning}<Page manage={()=>run(manage)} user={selected} home={()=>run(home)}/>{audit&&<Activity api={api} close={()=>A(false)}/>}</>
 const options=Object.entries(roles).filter(([k])=>selected?.owner||k!=='admin').map(([k,v])=><option key={k} value={k}>{v}</option>)
 function group(owner){
  const entries=data.memberships.filter(m=>!!m.owner===owner)
  return <section className="uwGroup"><h2>{owner?<Store/>:<BriefcaseBusiness/>}{owner?'Mis negocios':'Negocios en los que trabajo'}<span>{entries.length}</span></h2>
   {entries.map(m=><button className="uwCard" key={m.shop} disabled={busy} onClick={()=>run(()=>enter(m))}><i>{m.name.slice(0,1).toUpperCase()}</i><span><b>{m.name}</b><small>{owner?'Propietario':roles[m.role]}</small></span><ArrowRight/></button>)}
   {!entries.length&&<p>{owner?'Aún no tienes un negocio propio.':'Cuando aceptes una invitación, el negocio aparecerá aquí.'}</p>}
   {owner&&<button className="uwAdd" onClick={()=>go('create')}><Plus/>Crear mi negocio</button>}
  </section>
 }
 const submit=(action,fn=x=>x)=>e=>{e.preventDefault();const b=fn(values(e.currentTarget));run(()=>change({...b,action}))}
 return <div className="uw uwHome"><div className="uwBar">{brand}<Mode/>{logout}</div><div className="uwBody">
 {view!=='home'&&<button className="uwBack" onClick={()=>run(async()=>{setCode('');Q(null);if(view==='team')go('pos');else await home()})}><ChevronLeft/>{view==='team'?selected.name:'Mis negocios'}</button>}
 {warning}
 {view==='home'&&<>
 <div className="uwHello"><div><h1>Hola, {user.username}</h1><p>¿Dónde vas a trabajar hoy?</p></div>
 <button onClick={()=>go('profile')}><UserRound/><span>Mi perfil<small>{data.uid}</small></span></button></div>
 <section className="uwGroup uwInbox"><h2><Mail/>Invitaciones pendientes <span>{data.invitations.length}</span><button aria-label="Actualizar invitaciones" onClick={()=>run(refresh)}><RefreshCw/></button></h2>
 {data.invitations.map(i=><form key={i.id} className="uwLine" onSubmit={e=>{e.preventDefault();const d=values(e.currentTarget);run(()=>change({...d,id:i.id,action:e.nativeEvent.submitter?.value||'accept'}))}}>
 <div><b>{i.name} · {roles[i.role]}</b><small>Invita {i.sender} · Vence el {new Date(i.expires).toLocaleDateString('es-CO')}</small></div>
 {i.email&&<input aria-label="Código de invitación" placeholder="Código del administrador" required name="code"/>}
 <button disabled={busy} value="accept" className="primary"><Check/>Aceptar</button><button disabled={busy} value="reject">Rechazar</button></form>)}
 {!data.invitations.length&&<p>No hay invitaciones pendientes. Tu ID para recibirlas es <b>{data.uid}</b>.</p>}
 <QRReader ctx={ctx} change={change}/> </section><div className="uwGrid">{group(false)}{!data.mobile&&group(true)}</div>
 {data.mobile&&<p>Acceso móvil para meseros. Para administrar un negocio, entra desde el PC.</p>}</>}
 {view==='create'&&<form className="uwGroup uwSmall" onSubmit={submit('create',d=>({...d,kind:+d.kind}))}><h2><Store/>Crear mi negocio</h2><p>Comenzarás con un catálogo vacío y una caja independiente.</p><label>Nombre<input required name="name" maxLength={60}/></label><label>Tipo de negocio<select name="kind">{types.map((t,i)=><option key={i} value={i}>{t}</option>)}</select></label><button disabled={busy} className="primary">Crear negocio</button></form>}
 {view==='profile'&&<div className="uwGrid"><form className="uwGroup" onSubmit={submit('email')}><h2><UserRound/>{user.username} · {data.uid}</h2>
 <label>Correo para invitaciones<input type="email" required name="email" defaultValue={data.email}/></label><p>Para aceptar por correo necesitarás el código de quien te invitó.</p><button className="primary" disabled={busy}>Guardar correo</button></form>
 <form className="uwGroup" onSubmit={e=>{e.preventDefault();const d=values(e.currentTarget);run(async()=>{await api('password',d);location.reload()})}}><h2>Seguridad</h2><label>Contraseña actual<input name="previous" type="password" required autoComplete="current-password"/></label><label>Nueva contraseña<input name="pass" type="password" required minLength={12} autoComplete="new-password"/></label><button disabled={busy}>Cambiar y cerrar sesiones</button></form></div>}
 {view==='profile'&&<Verify ctx={ctx} data={data}/>}
 {view==='team'&&<>
 <h1>Equipo y permisos</h1><p>{selected.name}</p>
 <Connections ctx={ctx} team={team} selected={selected}/>
 <section className="uwGroup"><h2><Mail/>Invitar al equipo</h2>
 <p>Por ID, la invitación llega al panel. {team.sender?'Por correo se envía automáticamente desde Gmail.':'Sin Gmail, comparte el código de invitación por privado.'} Vence en 7 días.</p>
 <form className="uwLine" onSubmit={submit('invite')}><input aria-label="Correo o ID" name="target" required placeholder="Correo o UW-000002"/><select name="role" aria-label="Cargo">{options}</select><button disabled={busy} className="primary">Invitar</button></form>
 {code&&<div className="uwLine"><code>{code}</code><button onClick={()=>run(async()=>{await navigator.clipboard.writeText(code);I('Código copiado')})}><Copy/>Copiar código</button></div>}
 <QRCreate ctx={ctx} change={change} qr={qr}/>
 {team.sent.map(i=><div key={i.id} className="uwLine"><div>{i.target} · {roles[i.role]}<small>Pendiente · Vence el {new Date(i.expires).toLocaleString('es-CO')}</small></div><button disabled={busy} onClick={()=>run(()=>change({action:'cancel',id:i.id}))}>Cancelar invitación</button></div>)}
 </section><section className="uwGroup"><h2><Users/>Personas con acceso</h2>
 {team.members.map(m=><div className="uwLine" key={m.account}><div><b>{m.username}</b><small>{m.uid} · {m.owner?'Propietario':roles[m.role]}{m.active?'':' · Suspendido'}</small></div>
 {!m.owner&&m.account!==user.id&&(selected.owner||m.role!=='admin')&&<>
 <select aria-label={'Cargo de '+m.username} disabled={busy} value={m.role} onChange={e=>{const role=e.target.value;run(()=>change({action:'update',account:m.account,role,active:!!m.active}))}}>{options}</select>
 <button disabled={busy} onClick={()=>run(()=>change({action:'update',account:m.account,role:m.role,active:!m.active}))}>{m.active?'Suspender':'Reactivar'}</button>
 <button className="danger" disabled={busy} onClick={()=>{if(confirm('¿Retirar a '+m.username+' de '+selected.name+'? Su cuenta e historial se conservan.'))run(()=>change({action:'remove',account:m.account}))}}>Retirar</button></>}
 </div>)}</section></>}
 </div></div>
}
createRoot(document.getElementById('root')).render(<Session/>)
