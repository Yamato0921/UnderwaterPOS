import {OAuth2Client} from 'google-auth-library'
import {randomBytes} from 'node:crypto'
import {readFileSync,writeFileSync,existsSync,unlinkSync} from 'node:fs'
import MailComposer from 'nodemailer/lib/mail-composer/index.js'
import {file,db,demand,tx,audit} from './db.mjs'
import {current,issueSession,confirmPassword,password,digest} from './access.mjs'
import {scoped,setEmail,emailOf} from './panel.mjs'

const get=(sql,...a)=>db.prepare(sql).get(...a)
const run=(sql,...a)=>db.prepare(sql).run(...a)
const random=()=>randomBytes(32).toString('hex')
function oauthCheck(ok,reason){
 if(!ok)throw Object.assign(Error('Autorización incompleta.'),{reason})
}
const config=file+'.google.json'
const senderFile=shop=>file+'.gmail-'+shop+'.json'
const save=(path,data)=>writeFileSync(path,JSON.stringify(data),{mode:0o600})
const read=path=>{try{return JSON.parse(readFileSync(path,'utf8'))}catch{return null}}
const callback=origin=>origin+'/api/google/callback'
const pending=new Map()
const store=entry=>{
 for(const [key,value] of pending)if(value.until<Date.now())pending.delete(key)
 const key=random()
 pending.set(key,{...entry,until:Date.now()+600000})
 return key
}
const take=key=>{
 const row=pending.get(key)
 pending.delete(key)
 demand(row&&row.until>Date.now(),'La solicitud venció. Vuelve a empezar.')
 return row
}
const owner=(u,shop)=>{
 demand(u&&Number.isSafeInteger(shop)&&shop>=0&&scoped(u,shop).owner,'Solo el propietario puede conectar el servicio.',403)
}
const client=(cfg,origin)=>new OAuth2Client({clientId:cfg.id,clientSecret:cfg.secret,redirectUri:callback(origin)})
const sender=shop=>{
 const cfg=read(config),record=read(senderFile(shop))
 return cfg&&record&&record.client===cfg.id?record:null
}
export function options(origin,mobile){
 return {google:!mobile&&!!read(config),mail:!!sender(0),callback:mobile?null:callback(origin)}
}
export function mailStatus(u){
 return u.owner?sender(u.shop)?.email||null:!!sender(u.shop)
}
export function configure(user,origin,web){
 owner(user,0)
 demand(web&&typeof web.client_id==='string'&&web.client_id.endsWith('.apps.googleusercontent.com')&&typeof web.client_secret==='string'&&web.client_secret.length>10&&Array.isArray(web.redirect_uris)&&web.redirect_uris.includes(callback(origin)),'Usa el JSON de cliente web con la dirección de retorno indicada.')
 const cfg=read(config)
 demand(!cfg||cfg.id===web.client_id,'El cliente configurado es diferente. Revisa el archivo.')
 save(config,{id:web.client_id,secret:web.client_secret})
 audit(user.username,'google-config','Cliente web')
}
export async function begin(origin,user,token,b){
 const {intent,shop}=b
 demand(['link','login','gmail'].includes(intent),'Acción inválida.')
 if(intent!=='login'){
  demand(user,'Inicia sesión.',401)
  await confirmPassword(user.id,b.pass)
  if(intent==='gmail')owner(user,shop)
 }else demand(!user,'Cierra la sesión primero.')
 const cfg=read(config)
 demand(cfg,'Google aún no está configurado.')
 const oauth=client(cfg,origin)
 const {codeVerifier,codeChallenge}=await oauth.generateCodeVerifierAsync()
 const nonce=random(),browser=random()
 const state=store({intent,shop,token,nonce,browser,codeVerifier,client:cfg.id})
 const gmail=intent==='gmail'
 const url=oauth.generateAuthUrl({state,nonce,code_challenge:codeChallenge,code_challenge_method:'S256',access_type:gmail?'offline':'online',prompt:gmail?'consent select_account':'select_account',scope:['openid','email',...(gmail?['https://www.googleapis.com/auth/gmail.send']:[])]})
 return {url,browser}
}
export function finishIdentity(flow,claims,tokens,device){
 oauthCheck(claims?.nonce===flow.nonce&&claims.email_verified===true&&claims.sub&&claims.email,'identity')
 const email=emailOf(claims.email),sub=claims.sub
 const u=current(flow.token)
 if(flow.intent==='gmail'){
  owner(u,flow.shop)
  oauthCheck(tokens.scope?.split(' ').includes('https://www.googleapis.com/auth/gmail.send'),'permission')
  oauthCheck(tokens.refresh_token,'offline')
  save(senderFile(flow.shop),{email,client:flow.client,refresh:tokens.refresh_token})
  audit(u.username,'gmail-connect',flow.shop)
  return {status:'gmail'}
 }
 const linked=get('SELECT a.* FROM accounts a JOIN google_accounts g ON g.account=a.id WHERE g.sub=?',sub)
 if(flow.intent==='link'){
  demand(u&&(!linked||linked.id===u.id),'Esta identidad ya está vinculada o la sesión venció.')
  tx(()=>{
   demand(!get('SELECT 1 FROM google_accounts WHERE account=? AND sub<>?',u.id,sub),'Ya tienes otra cuenta de Google vinculada.')
   setEmail(u.id,email)
   run('INSERT INTO google_accounts VALUES(?,?,?) ON CONFLICT(account) DO UPDATE SET sub=excluded.sub,email=excluded.email',u.id,sub,email)
   run('INSERT INTO verified_addresses VALUES(?,?) ON CONFLICT(account) DO UPDATE SET email=excluded.email',u.id,email)
   audit(u.username,'google-link',u.id)
  })
  return {status:'linked'}
 }
 if(linked)return {status:'login',session:issueSession(linked,device)}
 if(get('SELECT 1 FROM profiles WHERE email=?',email))return {status:'existing'}
 return {status:'signup',ticket:store({identity:{email,sub}})}
}
export async function finish(origin,params,browser,device){
 const state=params.get('state')
 oauthCheck(state&&pending.get(state)?.until>Date.now(),'expired')
 oauthCheck(browser&&pending.get(state).browser===browser,'browser')
 const flow=take(state)
 const cfg=read(config)
 oauthCheck(!params.has('error'),'denied')
 oauthCheck(params.get('code')&&flow.client===cfg?.id,'client')
 const oauth=client(cfg,origin)
 let tokens,ticket
 try{({tokens}=await oauth.getToken({code:params.get('code'),codeVerifier:flow.codeVerifier}))}
 catch(e){
  const error=e.response?.data?.error
  oauthCheck(false,error==='invalid_client'?'client':error==='invalid_grant'?'expired':'exchange')
 }
 try{ticket=await oauth.verifyIdToken({idToken:tokens.id_token,audience:cfg.id})}
 catch{oauthCheck(false,'identity')}
 if(flow.intent!=='login')oauthCheck(current(flow.token),'session')
 return finishIdentity(flow,ticket.getPayload(),tokens,device)
}
export function signupIdentity(ticket){
 const row=pending.get(ticket)
 demand(row?.identity&&row.until>Date.now(),'Registro vencido. Vuelve a continuar con Google.')
 return row.identity
}
export const finishSignup=ticket=>pending.delete(ticket)
export async function disconnect(user,b){
 await confirmPassword(user.id,b.pass)
 if(b.intent==='gmail'){
  owner(user,b.shop)
  const path=senderFile(b.shop)
  if(existsSync(path))unlinkSync(path)
 }else run('DELETE FROM google_accounts WHERE account=?',user.id)
 audit(user.username,'disconnect',b.intent)
}
export async function deliver(shop,to,subject,text){
 const record=sender(shop)
 if(!record)return false
 try{
  const oauth=client(read(config),'http://127.0.0.1')
  oauth.setCredentials({refresh_token:record.refresh})
  const raw=(await new MailComposer({from:record.email,to:emailOf(to),subject,text,disableFileAccess:true,disableUrlAccess:true}).compile().build()).toString('base64url')
  await oauth.request({url:'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',method:'POST',data:{raw},timeout:12000,retry:false})
  return true
 }catch{return false}
}
export async function inviteMail(result,b,send=deliver){
 if(!result.email)return result
 const {name,email,code}=result
 const sent=await send(b.shop,email,'Invitación a Underwater POS',[
  'Te invitaron al negocio '+name.replace(/[\r\n]/g,' ')+' como '+b.role+'.',
  'Entra en el POS del establecimiento con el correo invitado. En Invitaciones pendientes escribe este código y confirma si deseas participar.',
  code,'Vence en siete días. Si no reconoces esta invitación, ignórala.',
  'Entorno: '+(process.env.POS_MODE||'local')
 ].join('\n\n'))
 return {sent,code:sent?null:code}
}
export async function challenge(purpose,value,user,send=deliver){
 const verify=purpose==='verify'
 const row=verify?get('SELECT account,email FROM profiles WHERE account=?',user.id):
 get('SELECT v.account,v.email FROM verified_addresses v JOIN accounts a ON a.id=v.account JOIN profiles p ON p.account=v.account AND p.email=v.email WHERE v.email=? AND a.enabled=1',emailOf(value))
 if(!row){demand(!verify,'Guarda un correo primero.');return}
 const code=randomBytes(12).toString('hex')
 const hash=digest(code)
 run('INSERT INTO email_codes VALUES(?,?,?,?,?) ON CONFLICT(account,purpose) DO UPDATE SET email=excluded.email,hash=excluded.hash,expires=excluded.expires',row.account,purpose,row.email,hash,Date.now()+900000)
 const sent=await send(0,row.email,verify?'Verifica tu correo en Underwater POS':'Recupera tu contraseña de Underwater POS',
  ['Entorno: '+(process.env.POS_MODE||'local'),verify?'Verifica tu correo en Mi perfil.':'Usa este código en ¿Olvidaste tu contraseña? para crear una nueva.',code,'Vence en 15 minutos. No compartas este código. Si no lo pediste, ignora el mensaje.'].join('\n\n'))
 if(!sent)run('DELETE FROM email_codes WHERE hash=?',hash)
 if(verify)demand(sent,'No se pudo enviar. Revisa la conexión de Gmail.')
}
export async function redeem(purpose,b,user){
 const reset=purpose==='reset'
 const hash=digest(String(b.code||'').trim())
 const lookup=()=>get('SELECT c.* FROM email_codes c JOIN profiles p ON c.account=p.account AND c.email=p.email WHERE hash=? AND purpose=? AND expires>?',hash,purpose,Date.now())
 const match=c=>demand(c&&(reset?c.email===emailOf(b.email):c.account===user.id),'Código incorrecto o vencido.')
 match(lookup())
 const next=reset?await password(b.pass):null
 tx(()=>{
  const c=lookup()
  match(c)
  if(reset){
   demand(get('SELECT 1 FROM verified_addresses WHERE account=? AND email=?',c.account,c.email),'Verifica tu correo.')
   run('UPDATE accounts SET password_hash=? WHERE id=?',next,c.account)
   run('DELETE FROM sessions WHERE account=?',c.account)
  }else run('INSERT INTO verified_addresses VALUES(?,?) ON CONFLICT(account) DO UPDATE SET email=excluded.email',c.account,c.email)
  run('DELETE FROM email_codes WHERE hash=?',hash)
  audit(get('SELECT username FROM accounts WHERE id=?',c.account).username,purpose,c.account)
 })
}
