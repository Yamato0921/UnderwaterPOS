import {createServer} from 'node:http'
import {createServer as createSecureServer} from 'node:https'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {base,db,demand,audit,tx} from './db.mjs'
import {learning} from './learning.mjs'
import {activity,deviceLabel} from './activity.mjs'
import {read,save} from './pos.mjs'
import {digest,current,login,confirmPassword,changePassword,editUser,accessScope} from './access.mjs'
import {panel,change,register,team,scoped} from './panel.mjs'
import {snapshot} from './snapshot.mjs'
import * as identity from './google.mjs'
import QRCode from 'qrcode'
const mode=process.env.POS_MODE||'local'
if(!['local','ensayo','caja'].includes(mode))throw Error('Modo inválido')
const cookieName=mode==='local'?'pos_session':'pos_'+mode
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||3000)
const origin=process.env.APP_ORIGIN||'http://127.0.0.1:'+port
if(new URL(origin).origin!==origin||!Number.isInteger(port)||port<1||!(Number(process.env.SESSION_HOURS||10)>0&&Number(process.env.SESSION_HOURS||10)<=168))throw Error('Revisa .env')
const mobile=process.env.POS_MOBILE==='1'
const secure=origin.startsWith('https://')
if(mobile&&(!secure||new URL(origin).hostname!==host||!['caja','ensayo'].includes(mode)))throw Error('Revisa la conexión móvil')
if(process.env.NODE_ENV==='production'&&!secure)throw Error('Usa HTTPS en producción.')
const cookie=(token)=>cookieName+'='+token+'; Path=/; HttpOnly; SameSite=Strict'+(secure?'; Secure':'')+(token?'':'; Max-Age=0')
const files=new Map([['/','index.html'],['/pos.js','pos.js'],['/pos.css','pos.css'],['/favicon.svg','favicon.svg']].map(([url,file])=>[url,{data:readFileSync(resolve(base,'public',file)),type:({'js':'text/javascript','css':'text/css','html':'text/html','svg':'image/svg+xml'})[file.split('.').pop()]}]))
const attempts=new Map()
if(mode!=='local'){
 const page=files.get('/')
 page.data=Buffer.from(page.data.toString().replace('<html ', '<html data-mode="'+mode+'" ').replace('<title>Punto','<title>'+(mode==='ensayo'?'ENSAYO':'CAJA REAL')+' · Punto'))
}
setInterval(()=>{for(const [k,v] of attempts)if(v.until<Date.now())attempts.delete(k)},60000).unref()
function throttle(key,limit){
 const n=attempts.get(key)
 if(!n||n.until<Date.now())attempts.set(key,{count:1,until:Date.now()+600000})
 else demand(++n.count<=limit,'Espera diez minutos antes de volver a intentar.',429)
}
const serve=mobile?fn=>createSecureServer({pfx:readFileSync(process.env.POS_PFX),minVersion:'TLSv1.2'},fn):createServer
serve(async(req,res)=>{
 const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body))}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
 try{
 const path=new URL(req.url,origin).pathname
 if(req.method==='GET'&&path==='/api/health'){
  db.prepare('SELECT 1 FROM events LIMIT 1').get()
  return send(200,{app:'UnderwaterPOS',mode})
 }
 if(req.method==='GET'&&files.has(path)){const f=files.get(path);res.setHeader('Content-Type',f.type+'; charset=utf-8');return res.end(f.data)}
 const post=req.method==='POST'
 demand(post||req.method==='GET','Método inválido',405)
 let body={}
 if(post){
 if(mode!=='local')demand(req.headers['x-pos-mode']===mode,'Actualiza la página antes de continuar.',409)
 demand(req.headers.origin===origin&&req.headers['x-underwater']==='pos'&&req.headers['content-type']==='application/json','Abre el enlace del sistema que te dio el administrador e inténtalo de nuevo.',403)
 const chunks=[];let size=0
 for await(const part of req){size+=part.length;demand(size<=262144,'Los datos que intentas enviar superan el tamaño permitido',413);chunks.push(part)}
 body=JSON.parse(Buffer.concat(chunks).toString())
 demand(body&&typeof body==='object','Datos inválidos',400)
 }
 const token=req.headers.cookie?.match(new RegExp('(?:^|; *)'+cookieName+'=([a-f0-9]{64})(?:;|$)'))?.[1]||''
 const device=deviceLabel(req.headers['user-agent'])
 const temp=(name,value)=>cookieName+'_'+name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(value?600:0)+(secure?'; Secure':'')
 const tempValue=name=>req.headers.cookie?.match(new RegExp('(?:^|; *)'+cookieName+'_'+name+'=([a-f0-9]{64})(?:;|$)'))?.[1]
 const ip=req.socket.remoteAddress
 if(!post&&path==='/api/options')return send(200,identity.options(origin,mobile))
 if(!mobile&&post&&path==='/api/google/start'){
  throttle('google:'+ip,20)
  const flow=await identity.begin(origin,current(token),token,body)
  res.setHeader('Set-Cookie',temp('state',flow.browser))
  return send(200,{url:flow.url})
 }
 if(!mobile&&!post&&path==='/api/google/callback'){
  let result
  try{result=await identity.finish(origin,new URL(req.url,origin).searchParams,tempValue('state'),device)}
  catch(e){
   const allowed=['permission','offline','expired','browser','denied','client','exchange','identity','session']
   result={status:allowed.includes(e.reason)?e.reason:'failed'}
   audit('Google','oauth-failed',result.status)
  }
  const cookies=[temp('state',''),temp('signup',result.ticket||'')]
  if(result.session)cookies.push(cookie(result.session))
  res.writeHead(303,{'Set-Cookie':cookies,Location:'/#google-'+result.status})
  return res.end()
 }
 if(post&&path==='/api/recover'){
  throttle('recover:'+ip,12)
  demand(identity.options(origin,mobile).mail,'Gmail aún no está conectado.')
  const email=String(body.email||'').trim().toLowerCase()
  throttle('address:'+digest(email),3)
  identity.challenge('reset',email).catch(()=>{})
  return send(200,{ok:true})
 }
 if(post&&path==='/api/reset'){
  throttle('reset:'+ip,15)
  await identity.redeem('reset',body)
  return send(200,{ok:true})
 }
 if(post&&path==='/api/login'){
 const key='user:'+String(body.username).trim().toLowerCase().slice(0,48)
 throttle(key,10);throttle('ip:'+req.socket.remoteAddress,80)
 const session=await login(body,device,mobile)
 attempts.delete(key)
 res.setHeader('Set-Cookie',cookie(session))
 return send(200,current(session))
 }
 if(post&&path==='/api/register'){
  throttle('register:'+req.socket.remoteAddress,12)
  const google=body.google&&!mobile?identity.signupIdentity(tempValue('signup')):null
  await register(body,google)
  if(google){
   identity.finishSignup(tempValue('signup'))
   res.setHeader('Set-Cookie',temp('signup',''))
  }
  return send(200,{ok:true})
 }
 let user=current(token)
 demand(user,'Inicia sesión.',401)
 if(req.headers['x-account'])demand(Number(req.headers['x-account'])===user.id,'La sesión cambió. Actualiza la página.',401)
 if(mobile)demand(user.role==='mesero','Acceso exclusivo para meseros.',403)
 if(!post&&path==='/api/me')return send(200,user)
 if(post&&path==='/api/verify'){
  throttle('verify:'+user.id,10)
  if(body.code)await identity.redeem('verify',body,user)
  else{
   throttle('send-verification:'+user.id,3)
   await confirmPassword(user.id,body.pass)
   await identity.challenge('verify',null,user)
  }
  return send(200,{ok:true})
 }
 if(!mobile&&post&&path==='/api/google/configure'){
  throttle('config:'+user.id,10)
  await confirmPassword(user.id,body.pass)
  identity.configure(user,origin,body.web)
  return send(200,{ok:true})
 }
 if(!mobile&&post&&path==='/api/google/disconnect'){
  throttle('disconnect:'+user.id,10)
  await identity.disconnect(user,body)
  return send(200,{ok:true})
 }
 if(post&&path==='/api/logout'){
 tx(()=>{
 db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token))
 audit(user.username,'logout',JSON.stringify({device,...accessScope(user.id)}))
 })
 res.setHeader('Set-Cookie',cookie(''));return send(200,{ok:true})
 }
 if(post&&path==='/api/password'){
  throttle('password:'+user.id,10)
  await changePassword(user,body)
  res.setHeader('Set-Cookie',cookie(''))
  return send(200,{ok:true})
 }
 if(path==='/api/panel'){
  if(post)throttle('panel:'+user.id,100)
  if(!post)return send(200,panel(user,mobile))
  if(body.action==='invite')throttle('invite:'+user.id,30)
  const result=change(user,body,mobile)
  if(body.action==='invite')return send(200,await identity.inviteMail(result,body))
  if(body.action==='qr')result.image=await QRCode.toDataURL(result.code,{width:300,margin:4,errorCorrectionLevel:'M'})
  return send(200,result)
 }
 try{user=scoped(user,Number(req.headers['x-shop']??0),mobile)}
 catch(e){res.setHeader('x-revoked','1');throw e}
 if(req.headers['x-role']&&req.headers['x-role']!==user.role){
  res.setHeader('x-revoked','1')
  return send(403,{message:'Tus permisos cambiaron. Vuelve al panel.'})
 }
 if(path==='/api/learning')return send(200,learning(user,post?body:null))
 if(!post&&path==='/api/activity'){
 demand(user.role==='admin','Solo administración.',403)
 return send(200,activity(user.shop))
 }
 if(path==='/api/pos'){
  if(!post)return send(200,read(user))
  const result=save(user,body,device)
  if(result.entry.type==='close'&&mode!=='local'){
   try{
    await snapshot(resolve(base,process.env.BACKUP_DIR||'backups',mode,'cierre-'+result.entry.id+'-'+Date.now()+'.sqlite'))
    result.backup=true
   }catch(err){console.error('Falló la copia de cierre',err.message);result.backup=false}
  }
  return send(200,result)
 }
 if(path==='/api/users'){
 demand(user.role==='admin','Solo administración.',403)
 return send(200,post?await editUser(user,body,false,device):{...team(user),sender:identity.mailStatus(user)})
 }
 if(!post&&path==='/api/audit'&&user.role==='admin')return send(200,activity(user.shop).rows.slice(0,100))
 send(404,{message:'No encontrado'})
 }catch(e){if(!e.status)console.error(e.name);send(e.status||400,{message:e.status?e.message:'No se pudo completar la acción. Vuelve a intentarlo.'})}
}).listen(port,host,()=>console.log('Underwater POS listo en '+origin))
