import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {db,demand,audit,tx} from './db.mjs'
const derive=promisify(scrypt)
const hash=(p,s)=>derive(p,s,64,{N:32768,r:8,p:3,maxmem:67108864})
export const digest=x=>createHash('sha256').update(x).digest('hex')
const random=()=>randomBytes(32).toString('hex')
export const roles=['admin','cajero','mesero']
const publicColumns='id,username,role,enabled,created_at'
export function accessScope(id){
 const ms=db.prepare('SELECT shop,role FROM members WHERE account=? AND active=1').all(id)
 return ms.length===1?{shop:ms[0].shop,actorRole:ms[0].role}:{}
}
export const list=()=>db.prepare('SELECT '+publicColumns+' FROM accounts ORDER BY id').all()
export async function password(p){
 demand(typeof p==='string'&&p.length>=12&&p.length<=128,'Usa entre 12 y 128 caracteres.')
 const salt=random()
 return salt+':'+(await hash(p,salt)).toString('hex')
}
export async function login({username,pass},device,waiterOnly=false){
 const u=db.prepare('SELECT * FROM accounts WHERE lower(username)=lower(?)').get(String(username).trim())
 const [s,h]=u?.password_hash.split(':')||[random(),'00'.repeat(64)]
 const candidate=await hash(String(pass).slice(0,129),s)
 if(!timingSafeEqual(candidate,Buffer.from(h,'hex'))||!u?.enabled||waiterOnly&&u.role!=='mesero'){
  audit('Sin autenticar','login-failed',JSON.stringify({username:u?.username||'Cuenta desconocida',device,...(u?accessScope(u.id):{})}))
  demand(false,'Usuario o contraseña incorrectos.',401)
 }
 return issueSession(u,device)
}
export async function confirmPassword(id,pass){
 const row=db.prepare('SELECT password_hash FROM accounts WHERE enabled=1 AND id=?').get(id)
 demand(row,'Cuenta no disponible.',403)
 const [salt,h]=row.password_hash.split(':')
 demand(timingSafeEqual(await hash(String(pass).slice(0,129),salt),Buffer.from(h,'hex')),'Confirma tu contraseña local.',403)
}
export function issueSession(u,device){
 const token=random()
 const expires=Date.now()+1000*60*60*Number(process.env.SESSION_HOURS||10)
 tx(()=>{
 demand(db.prepare('SELECT 1 FROM accounts WHERE id=? AND enabled=1 AND password_hash=?').get(u.id,u.password_hash),'Cuenta modificada.',401)
 db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
 db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token),u.id,expires)
 audit(u.username,'login',JSON.stringify({id:u.id,device,...accessScope(u.id)}))
 })
 return token
}
export function current(token){
 const row=db.prepare('SELECT id, username, role, is_superadmin FROM accounts JOIN sessions ON accounts.id=sessions.account WHERE token_hash=? AND expires>? AND enabled=1').get(digest(token),Date.now())
 if(!row)return null
 return {id:row.id,username:row.username,role:row.role,isSuperadmin:!!row.is_superadmin}
}
export async function editUser(actor,input,bootstrap=false,device){
 const {username,role,pass,id,enabled,isSuperadmin}=input
 demand(roles.includes(role),'Elige un cargo de la lista.')
 const pwd=pass?await password(pass):null
 return tx(()=>{
 if(!bootstrap)demand(!id&&db.prepare('SELECT 1 FROM members WHERE shop=? AND account=? AND owner=1 AND active=1').get(actor.shop,actor.id),'Acceso denegado.',403)
 const old=id&&db.prepare('SELECT * FROM accounts WHERE id=?').get(id)
 const superFlag=bootstrap&&isSuperadmin?1:(old?.is_superadmin||0)
 if(id){
 demand(old&&typeof enabled==='boolean','Cuenta inválida.')
 demand(actor.id!==id||enabled&&role==='admin','No puedes bloquear tu propia cuenta.')
 db.prepare('UPDATE accounts SET role=?,enabled=?,password_hash=?,is_superadmin=? WHERE id=?').run(role,+enabled,pwd||old.password_hash,superFlag,id)
 db.prepare('DELETE FROM sessions WHERE account=?').run(id)
 }else{
 demand(typeof username==='string'&&/^[a-zA-Z0-9._-]{3,48}$/.test(username)&&pwd,'Revisa el usuario y la contraseña.')
 demand(!db.prepare('SELECT 1 FROM accounts WHERE lower(username)=lower(?)').get(username),'Ese usuario ya existe.')
 const added=db.prepare('INSERT INTO accounts(username,role,password_hash,created_at,is_superadmin) VALUES(?,?,?,?,?)').run(username,role,pwd,Date.now(),bootstrap&&isSuperadmin?1:0)
 const shop=actor.shop??0
 const owner=bootstrap&&!isSuperadmin&&!db.prepare('SELECT 1 FROM members WHERE shop=? AND owner=1').get(shop)
 if(!bootstrap||!isSuperadmin)db.prepare('INSERT INTO members(shop,account,role,owner) VALUES(?,?,?,?)').run(shop,added.lastInsertRowid,role,+owner)
 }
 audit(actor.username,id?'edit-user':'create-user',JSON.stringify({shop:actor.shop??0,username:old?.username||username,role,enabled:enabled??true,isSuperadmin:!!superFlag,actorRole:actor.role,device,changedPassword:!!id&&!!pwd}))
 return {ok:true}
 })
}
export async function changePassword(user,{previous,pass}){
 const old=db.prepare('SELECT password_hash FROM accounts WHERE id=?').get(user.id).password_hash
 const [salt,h]=old.split(':')
 demand(timingSafeEqual(await hash(String(previous).slice(0,129),salt),Buffer.from(h,'hex')),'Contraseña actual incorrecta.')
 const next=await password(pass)
 tx(()=>{
  demand(db.prepare('UPDATE accounts SET password_hash=? WHERE id=? AND password_hash=?').run(next,user.id,old).changes,'Vuelve a entrar.')
  db.prepare('DELETE FROM sessions WHERE account=?').run(user.id)
  audit(user.username,'password','Cambio personal')
 })
}
