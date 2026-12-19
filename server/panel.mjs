import {randomBytes} from 'node:crypto'
import {db,demand,tx,audit,catchUp} from './db.mjs'
import {digest,password,roles} from './access.mjs'
const rows=(sql,...args)=>db.prepare(sql).all(...args)
const get=(sql,...args)=>db.prepare(sql).get(...args)
const run=(sql,...args)=>db.prepare(sql).run(...args)
const uid=id=>'UW-'+String(id).padStart(6,'0')
export const emailOf=value=>{
 const email=String(value||'').trim().toLowerCase()
 demand(email.length<=254&&/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,63}$/.test(email),'Revisa el correo.')
 return email
}
export function setEmail(id,email){
 demand(!get('SELECT 1 FROM profiles WHERE email=? AND account<>?',email,id),'Ese correo ya está asociado a una cuenta.')
 run('INSERT INTO profiles VALUES(?,?) ON CONFLICT(account) DO UPDATE SET email=excluded.email',id,email)
}
export async function register({username,pass,email},identity){
 username=String(username||'').trim()
 demand(/^[a-zA-Z0-9._-]{3,48}$/.test(username),'Usa de 3 a 48 letras, números, puntos, guiones o guiones bajos.')
 const hash=await password(pass)
 return tx(()=>{
  demand(!get('SELECT 1 FROM accounts WHERE lower(username)=lower(?)',username),'Usuario ocupado.')
  const {lastInsertRowid:id}=run("INSERT INTO accounts(username,role,password_hash,created_at) VALUES(?,'mesero',?,?)",username,hash,Date.now())
  if(identity){
   setEmail(id,identity.email)
   run('INSERT INTO google_accounts VALUES(?,?,?)',id,identity.sub,identity.email)
   run('INSERT INTO verified_addresses VALUES(?,?)',id,identity.email)
  }else if(email)setEmail(id,emailOf(email))
  audit(username,'register',id)
 })
}
export function scoped(user,shop,mobile=false){
 const m=get('SELECT role,owner FROM members WHERE shop=? AND account=? AND active=1',shop,user.id)
 demand(m&&(!mobile||m.role==='mesero'),'No tienes acceso a este negocio.',403)
 return {...user,...m,shop}
}
const active="status='pending' AND expires>?"
const root=catchUp()
function record(user,shop,action,detail){
 audit(user.username,'team',JSON.stringify({shop,action,username:detail,actorRole:user.role}))
}
export function panel(user,mobile=false){
 catchUp(root)
 const email=get('SELECT email FROM profiles WHERE account=?',user.id)?.email||''
 const name=i=>root.shops[i]?.name
 const memberships=rows('SELECT shop,role,owner FROM members WHERE account=? AND active=1',user.id)
 .filter(m=>name(m.shop)&&(!mobile||m.role==='mesero')).map(m=>({...m,name:name(m.shop)}))
 const invitations=rows('SELECT i.id,i.shop,i.role,i.expires,a.username sender,i.email FROM invites i JOIN accounts a ON a.id=i.sender WHERE '+active+' AND (recipient=? OR i.email=?)',Date.now(),user.id,email)
 .filter(i=>!mobile||i.role==='mesero').map(i=>({...i,name:name(i.shop)}))
 const verified=!!get('SELECT 1 FROM verified_addresses WHERE account=? AND email=?',user.id,email)
 const google=get('SELECT email FROM google_accounts WHERE account=?',user.id)?.email
 return {uid:uid(user.id),email,verified,google,mobile,memberships,invitations}
}
export function team(user){
 demand(user.role==='admin','Solo administración.',403)
 return {members:rows('SELECT m.account,m.role,m.owner,m.active,a.username FROM members m JOIN accounts a ON a.id=m.account WHERE shop=? ORDER BY owner DESC,a.username',user.shop).map(m=>({...m,uid:uid(m.account)})),
 sent:rows('SELECT id,role,recipient,email,expires FROM invites WHERE shop=? AND '+active,user.shop,Date.now()).map(x=>({...x,target:x.email||(x.recipient?uid(x.recipient):'Código QR')}))}
}
export function change(user,b,mobile){
 return tx(()=>{
  const {action,shop,role}=b
  const now=Date.now()
  if(action==='email'){setEmail(user.id,emailOf(b.email));return {}}
  if(action==='create'){
   demand(!mobile,'Crea el negocio desde el PC.',403)
   const name=String(b.name||'').trim()
   demand(name&&name.length<=60&&[0,1,2,3].includes(b.kind),'Revisa nombre y tipo.')
   // Replay inside the transaction so a failed write never advances a cached revision.
   const state=catchUp(),id=state.shops.length
   const entry={id:state.rev+1,type:'shop',data:{id,name,address:'',kind:b.kind},actor:user.username,actorId:user.id,actorRole:'admin',shop:0,shift:0,time:now}
   run('INSERT INTO events VALUES(?,?)',entry.id,JSON.stringify(entry))
   run("INSERT INTO members(shop,account,role,owner) VALUES(?,?,'admin',1)",id,user.id)
   audit(user.username,'shop',entry.id)
   return {shop:id}
  }
  if(action==='preview'){
   const i=get('SELECT i.id,i.shop,i.role,i.expires,a.username sender FROM invites i JOIN accounts a ON a.id=i.sender WHERE recipient IS NULL AND email IS NULL AND code=? AND '+active,digest(String(b.code||'').trim()),now)
   demand(i&&(!mobile||i.role==='mesero'),'QR vencido, usado o no válido para este dispositivo.')
   return {...i,name:catchUp(root).shops[i.shop].name}
  }
  if(['accept','reject'].includes(action)){
   const i=get('SELECT * FROM invites WHERE id=? AND '+active,b.id,now)
   const email=get('SELECT email FROM profiles WHERE account=?',user.id)?.email
   demand(i&&(!mobile||i.role==='mesero')&&(i.recipient===user.id||!i.recipient&&(!i.email||i.email===email)&&digest(String(b.code||'').trim())===i.code),'Invitación no disponible o código incorrecto.',403)
   if(action==='accept'){
    demand(!get('SELECT 1 FROM members WHERE account=? AND shop=?',user.id,i.shop),'Ya perteneces al equipo o tienes el acceso suspendido.')
    run('INSERT INTO members(shop,account,role) VALUES(?,?,?)',i.shop,user.id,i.role)
   }
   run('UPDATE invites SET status=? WHERE id=?',action,i.id)
   record({...user,role:i.role},i.shop,action==='accept'?'Aceptó invitación':'Rechazó invitación',i.role)
   return {}
  }
  const manager=scoped(user,shop,mobile)
  if(action==='enter'){
   record(manager,shop,'Entró al negocio',manager.role)
   return manager
  }
  demand(manager.role==='admin','Solo administración.',403)
  if(action==='cancel'){
   const i=get("SELECT * FROM invites WHERE id=? AND shop=? AND status='pending'",b.id,shop)
   demand(i&&(manager.owner||i.role!=='admin'),'Invitación no disponible.',403)
   run("UPDATE invites SET status='cancel' WHERE id=?",b.id)
   record(manager,shop,'Canceló invitación',i.email||(i.recipient?uid(i.recipient):'QR'))
   return {}
  }
  if(action==='qr'){
   demand(['mesero','cajero'].includes(role),'Usa una invitación personal para administradores.')
   const code='UW-'+randomBytes(18).toString('base64url')
   const expires=now+15*60000
   run('INSERT INTO invites(shop,sender,code,role,expires) VALUES(?,?,?,?,?)',shop,user.id,digest(code),role,expires)
   record(manager,shop,'Generó invitación QR',role)
   return {code,expires}
  }
  if(action==='invite'){
   demand(roles.includes(role)&&(manager.owner||role!=='admin'),'No puedes asignar ese cargo.',403)
   const target=String(b.target||'').trim()
   const email=target.includes('@')?emailOf(target):null
   const account=email?get('SELECT account id FROM profiles WHERE email=?',email):get('SELECT id FROM accounts WHERE id=? AND enabled=1',Number(/^UW-(\d+)$/i.exec(target)?.[1]||0))
   demand(email||account,'Revisa el ID de usuario.')
   if(account)demand(!get('SELECT 1 FROM members WHERE shop=? AND account=?',shop,account.id),'Esta persona ya figura en el equipo.')
   const recipient=email?null:account.id
   demand(!get('SELECT 1 FROM invites WHERE shop=? AND (email=? OR recipient=?) AND '+active,shop,email,recipient,now),'Ya hay una invitación pendiente.')
   const code=email?randomBytes(12).toString('hex'):null
   run('INSERT INTO invites(shop,sender,recipient,email,code,role,expires) VALUES(?,?,?,?,?,?,?)',shop,user.id,recipient,email,code&&digest(code),role,now+7*86400000)
   record(manager,shop,'Invitó a '+(email||uid(recipient)),role)
   return {code,email,name:catchUp(root).shops[shop].name}
  }
  const old=get('SELECT * FROM members WHERE account=? AND shop=?',b.account,shop)
  demand(old&&!old.owner&&b.account!==user.id&&(manager.owner||old.role!=='admin'&&role!=='admin'),'Acceso protegido.',403)
  if(action==='remove')run('DELETE FROM members WHERE shop=? AND account=?',shop,b.account)
  else{
   demand(action==='update'&&roles.includes(role)&&typeof b.active==='boolean','Cambio inválido.')
   run('UPDATE members SET role=?,active=? WHERE shop=? AND account=?',role,+b.active,shop,b.account)
  }
  const target=get('SELECT username FROM accounts WHERE id=?',b.account).username
  run("UPDATE invites SET status='cancel' WHERE shop=? AND status='pending' AND (recipient=? OR email=(SELECT email FROM profiles WHERE account=?) OR sender=?)",shop,b.account,b.account,b.account)
  record(manager,shop,action==='remove'?'Retiró acceso':b.active?'Actualizó acceso':'Suspendió acceso',target+' · '+(role||old.role))
  return {}
 })
}
