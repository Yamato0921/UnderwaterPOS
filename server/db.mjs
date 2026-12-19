import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync,readdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {initial,apply} from '../app/model.js'
export const base=fileURLToPath(new URL('../',import.meta.url))
export const file=resolve(base,process.env.DB_PATH||'data/pos.sqlite')
process.umask(0o077)
export const web=process.env.POS_STORAGE==='postgres'
export const db=web?(await import('./postgres.mjs')).postgres():local()
export function tx(fn){return web?db.tx(fn):localTx(db,fn)}
function localTx(db,fn){
 db.exec('BEGIN IMMEDIATE')
 try{const data=fn();db.exec('COMMIT');return data}
 catch(err){db.exec('ROLLBACK');throw err}
}
function local(){
mkdirSync(dirname(file),{recursive:true})
const db=new DatabaseSync(file)
db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)')
for(const name of readdirSync(resolve(base,'migrations')).filter(n=>n.endsWith('.sql')).sort()){
 localTx(db,()=>{
 if(db.prepare('SELECT 1 FROM migrations WHERE name=?').get(name))return
 db.exec(readFileSync(resolve(base,'migrations',name),'utf8'))
 db.prepare('INSERT INTO migrations VALUES(?,?)').run(name,Date.now())
 })
}
return db
}
export function audit(actor,op,target){
 db.prepare('INSERT INTO audit(at,actor,operation,subject) VALUES(?,?,?,?)').run(Date.now(),actor,op,String(target))
}
export function recordIncident(level,source,message,detail=''){
 try{
  db.prepare('INSERT INTO incidents(at,level,source,message,detail) VALUES(?,?,?,?,?)').run(Date.now(),String(level||'error').slice(0,20),String(source||'server').slice(0,80),String(message||'Error').slice(0,240),String(detail||'').slice(0,500))
 }catch{}
}
export function getSetting(key,fallback=null){
 try{
  const row=db.prepare('SELECT value FROM platform_settings WHERE key=?').get(key)
  return row?JSON.parse(row.value):fallback
 }catch{return fallback}
}
export function setSetting(key,value,actor){
 db.prepare('INSERT INTO platform_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,updated_by=excluded.updated_by').run(key,JSON.stringify(value),Date.now(),String(actor||'system'))
}
export function catchUp(root=initial()){
 for(const row of db.prepare('SELECT id,payload FROM events WHERE id>? ORDER BY id').iterate(root.rev))
 apply(root,{...JSON.parse(row.payload),id:row.id})
 return root
}
export function demand(ok,message,status=422){
 if(!ok)throw Object.assign(new Error(message),{status})
}
