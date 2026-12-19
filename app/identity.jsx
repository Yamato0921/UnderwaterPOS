import {useState} from 'react'
import {QrCode,Mail,ScanLine} from 'lucide-react'
import jsQR from 'jsqr'

const fields=e=>{e.preventDefault();return Object.fromEntries(new FormData(e.currentTarget))}
const password=<label>Confirma tu contraseña del POS<input type="password" required name="pass" autoComplete="current-password"/></label>
export function GoogleButton({api,run,busy,intent='login',shop,connected}){
 const gmail=intent==='gmail'
 const submit=async pass=>{
  if(connected){
   await api('google/disconnect',{intent,shop,pass})
   location.reload()
  }else location.assign((await api('google/start',{intent,shop,pass})).url)
 }
 if(intent==='login')return <button type="button" disabled={busy} onClick={()=>run(()=>submit())}>Continuar con Google</button>
 return <form onSubmit={e=>{const {pass}=fields(e);run(()=>submit(pass))}}>
 <p>{connected?'Conectado con '+connected:gmail?'Autoriza el envío desde la cuenta del negocio.':'Usa tu identidad de Google para entrar. Al vincularla, su correo será tu dirección de recuperación.'}</p>
 {password}<button disabled={busy}>{connected?'Desconectar':gmail?'Conectar Gmail':'Vincular Google'}</button></form>
}
export function Connections({ctx,team,selected}){
 const {api,options,run,busy}=ctx
 const [manual,setManual]=useState(false)
 if(!selected.owner)return null
 return <details className="uwGroup uwConnect"><summary>Google y Gmail · {team.sender?'Conectado':'Configurar'}</summary>
 {selected.shop===0&&<>
 <p>En Google Cloud habilita la API de Gmail y crea un cliente OAuth de aplicación web. Añade esta dirección de retorno exacta.</p>
 <code>{options.callback}</code>
 <p><a href="https://console.cloud.google.com/apis/library/gmail.googleapis.com" target="_blank" rel="noreferrer">API de Gmail</a> · <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">Clientes de Google</a></p>
 <button type="button" onClick={()=>setManual(!manual)}>{manual?'Usar archivo JSON':'Ingresar ID y secreto del cliente'}</button>
 <form key={String(manual)} onSubmit={e=>{
  const d=fields(e)
  run(async()=>{
   if(d.file?.size>50000)throw Error('Revisa el JSON del cliente web.')
   const web=manual?{client_id:d.clientId.trim(),client_secret:d.secret.trim(),redirect_uris:[options.callback]}:JSON.parse(await d.file.text()).web
   await api('google/configure',{web,pass:d.pass})
   location.reload()
  })
 }}>
 {manual?<><label>ID del cliente<input name="clientId" autoComplete="off" required/></label>
 <label>Secreto del cliente<input type="password" name="secret" autoComplete="off" required minLength={11}/></label>
 <label><input type="checkbox" style={{width:'auto'}} required/> Confirmo que registré en Google la dirección de retorno indicada.</label></>:<label>Archivo JSON del cliente web<input type="file" name="file" accept=".json,application/json" required/></label>}
 {password}<button disabled={busy}>{options.google?'Actualizar cliente':'Guardar cliente de Google'}</button>
 </form></>}
 {options.google?<GoogleButton {...ctx} intent="gmail" shop={selected.shop} connected={team.sender}/>:<p>Primero configura el cliente de Google en el negocio principal.</p>}
 {selected.shop===0&&<p>El remitente principal también envía los mensajes de recuperación de esta instalación.</p>}
 </details>
}
export function Recovery({ctx,back,warning}){
 const {api,busy,run,I}=ctx
 const [email,F]=useState(''),[step,S]=useState(false)
 return <form onSubmit={e=>{
  const d=fields(e)
  run(async()=>{
   if(step){
    await api('reset',d)
    back();I('Contraseña actualizada. Inicia sesión de nuevo.')
   }else{
    await api('recover',d);S(true);I('Si el correo está verificado, recibirás un código válido durante 15 minutos.')
   }
  })
 }}><h1>Recupera tu cuenta</h1>
 <label>Correo verificado<input type="email" name="email" required value={email} onChange={e=>F(e.target.value)} readOnly={step}/></label>
 {step&&<><label>Código recibido<input required name="code" autoComplete="one-time-code"/></label><label>Nueva contraseña<input required name="pass" type="password" minLength={12} maxLength={128} autoComplete="new-password"/></label></>}
 {warning}<button disabled={busy} className="primary">{step?'Guardar contraseña':'Enviar código'}</button>
 <button type="button" onClick={back}>Volver a iniciar sesión</button></form>
}
export function Verify({ctx,data}){
 const {api,run,busy,options,I,refresh}=ctx
 return <div className="uwGrid">
 <section className="uwGroup"><h2><Mail/>Recuperación por correo</h2>
 {data.verified?<p>Correo verificado · {data.email}</p>:!data.email?<p>Guarda un correo en tu perfil.</p>:options.mail&&<>
 <form onSubmit={e=>{const d=fields(e);run(async()=>{await api('verify',d);I('Código enviado. Revisa tu correo.')})}}>{password}<button disabled={busy}>Enviar código de verificación</button></form>
 <form onSubmit={e=>{const d=fields(e);run(async()=>{await api('verify',d);await refresh();I('Correo verificado.')})}}>
 <label>Código del correo<input required name="code" pattern="[0-9a-f]{24}" autoComplete="one-time-code"/></label><button disabled={busy}>Verificar correo</button></form></>}
 {!options.mail&&<p>Falta conectar Gmail en el negocio principal.</p>}</section>
 {!data.mobile&&<section className="uwGroup"><h2>Inicio con Google</h2>{options.google?<GoogleButton {...ctx} intent="link" connected={data.google}/>:<p>El propietario debe configurar el cliente de Google en Equipo y permisos.</p>}</section>}
 </div>
}
export function QRReader({ctx,change}){
 const {api,busy,run}=ctx
 const [code,C]=useState(''),[invitation,V]=useState(null)
 async function preview(value){
  V(null)
  const next=await api('panel',{action:'preview',code:value})
  C(value);V(next)
 }
 const read=async file=>{
  if(!file)return
  if(file.size>12e6)throw Error('Selecciona una foto de menos de 12 MB.')
  const image=await createImageBitmap(file)
  const canvas=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(image.width,image.height))
  canvas.width=image.width*scale;canvas.height=image.height*scale
  const c=canvas.getContext('2d')
  c.drawImage(image,0,0,canvas.width,canvas.height);image.close()
  const qr=jsQR(c.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height)
  if(!qr||!/^UW-[\w-]{24}$/.test(qr.data))throw Error('No reconocí el QR. Toma una foto de frente con el código completo.')
  await preview(qr.data)
 }
 return <details className="uwQr"><summary><ScanLine/>Leer invitación QR</summary>
 <p>Selecciona una foto del QR o escribe su código. La imagen se procesa en este dispositivo.</p>
 <label className="uwCamera">Tomar foto del QR<input type="file" accept="image/*" capture="environment" onChange={e=>{const f=e.target.files[0];e.target.value='';run(()=>read(f))}}/></label>
 <input aria-label="Foto del QR" type="file" accept="image/*" onChange={e=>{const f=e.target.files[0];e.target.value='';run(()=>read(f))}}/>
 <form className="uwLine" onSubmit={e=>{e.preventDefault();run(()=>preview(code.trim()))}}><input placeholder="UW-…" aria-label="Código QR" value={code} onChange={e=>{C(e.target.value);V(null)}} required/><button disabled={busy}>Consultar</button></form>
 {invitation&&<div className="uwLine"><b>{invitation.name} · {invitation.role} · Invita {invitation.sender}</b>
 <button className="primary" disabled={busy} onClick={()=>run(async()=>{await change({action:'accept',id:invitation.id,code});C('');V(null)})}>Aceptar invitación</button>
 <button onClick={()=>{C('');V(null)}}>Cancelar</button></div>}</details>
}
export function QRCreate({ctx,change,qr}){
 return <details className="uwQr" open={qr?true:undefined}><summary><QrCode/>Invitar por QR</summary>
 <p>Un solo uso durante 15 minutos. Muéstralo solo a quien deseas invitar. Para administradores usa una invitación personal.</p>
 <form className="uwLine" onSubmit={e=>{const {role}=fields(e);ctx.run(()=>change({action:'qr',role}))}}>
 <select aria-label="Cargo para la invitación QR" name="role"><option value="mesero">Mesero</option><option value="cajero">Cajero</option></select><button disabled={ctx.busy}>Generar QR</button></form>
 {qr&&<div className="uwImage"><img width="260" src={qr.image} alt="Invitación de un uso"/><b>{qr.role} · Vence a las {new Date(qr.expires).toLocaleTimeString('es-CO')}</b><code>{qr.code}</code><p>Abre el panel personal en el mismo modo (caja o ensayo) y elige «Leer invitación QR».</p></div>}</details>
}
