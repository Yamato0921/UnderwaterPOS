// Run once with a verified source archive and an unused destination.
import {DatabaseSync} from 'node:sqlite'
import {existsSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {initial,apply} from '../app/model.js'
const [archive,target,stock]=process.argv.slice(2)
assert(archive&&target&&['keep','zero'].includes(stock),'Indica origen, destino y keep o zero')
const src=new DatabaseSync(archive,{readOnly:true})
assert.equal(src.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
const root=initial()
for(const r of src.prepare('SELECT id,payload FROM events ORDER BY id').iterate())
 apply(root,{...JSON.parse(r.payload),id:r.id})
const users=src.prepare('SELECT * FROM accounts').all()
const members=src.prepare("SELECT 1 FROM sqlite_master WHERE name='members'").get()?src.prepare('SELECT * FROM members').all():null
const profiles=members?src.prepare('SELECT * FROM profiles').all():[]
const hasIdentity=src.prepare("SELECT 1 FROM sqlite_master WHERE name='google_accounts'").get()
const identities=hasIdentity?src.prepare('SELECT * FROM google_accounts').all():[]
const verified=hasIdentity?src.prepare('SELECT * FROM verified_addresses').all():[]
assert(users.some(u=>u.enabled&&u.role==='admin'))
src.close()
process.env.DB_PATH=resolve(target)
assert(!existsSync(target),'El destino ya existe')
writeFileSync(target,'',{flag:'wx',mode:0o600})
const {db,tx,catchUp}=await import('../server/db.mjs')
let id=0
const time=Date.now()
const inventory=x=>({...x,stock:stock==='zero'&&x.stock!=null?0:x.stock})
tx(()=>{
 for(const u of users)db.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?)').run(u.id,u.username,u.role,u.password_hash,u.enabled,u.created_at)
 for(const p of profiles)db.prepare('INSERT INTO profiles VALUES(?,?)').run(p.account,p.email)
 for(const g of identities)db.prepare('INSERT INTO google_accounts VALUES(?,?,?)').run(g.account,g.sub,g.email)
 for(const v of verified)db.prepare('INSERT INTO verified_addresses VALUES(?,?)').run(v.account,v.email)
 for(const m of members||[])db.prepare('INSERT INTO members VALUES(?,?,?,?,?)').run(m.shop,m.account,m.role,m.owner,m.active)
 for(const [shop,s] of root.shops.entries()){
  if(!members)for(const u of users)db.prepare('INSERT INTO members VALUES(?,?,?,?,1)').run(shop,u.id,u.role,+(u.id===users.find(a=>a.enabled&&a.role==='admin').id))
  const emit=event=>{
   const e={id:++id,shop,shift:0,time,actor:'Preparación de caja',...event}
   db.prepare('INSERT INTO events VALUES(?,?)').run(id,JSON.stringify(e))
  }
  const {name,address,kind,team,tables,lastTable,suppliers}=s
  emit({type:'shop',data:{id:shop,name,address,kind,team,tables,lastTable,suppliers,items:[]}})
  for(const m of s.ms)emit({type:'material',m:inventory(m)})
  for(const item of s.items)emit({type:'item',item:inventory(item)})
  for(const {id:old,...rule} of s.promos||[])emit({type:'promo',rule})
 }
 for(const [i,s] of catchUp().shops.entries()){
  const old=root.shops[i]
  assert.deepEqual(s.items,old.items.map(inventory))
  assert.deepEqual(s.ms,old.ms.map(inventory))
  assert.deepEqual(s.team,old.team)
  assert(!s.shift&&!s.log.length&&!Object.keys(s.orders).length&&!s.hr.length)
  console.log(s.name,s.items.length,'productos',s.ms.length,'insumos',users.length,'cuentas, sin ventas ni pedidos')
 }
})
db.close()
