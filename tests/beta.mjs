import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {X509Certificate,randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
if(process.platform!=='win32')process.exit(0)
const dir=mkdtempSync(join(tmpdir(),'beta-'))
const env={...process.env,DB_PATH:join(dir,'db.sqlite'),BACKUP_DIR:dir,HOST:'127.0.0.1',POS_MODE:'ensayo',NODE_ENV:'test'}
const children=[]
async function server(mobile){
 const port=32000+Math.floor(Math.random()*20000)
 const origin=(mobile?'https':'http')+'://127.0.0.1:'+port
 const child=spawn(process.execPath,['server/main.mjs'],{env:{...env,PORT:String(port),APP_ORIGIN:origin,POS_MOBILE:mobile?'1':'0',POS_PFX:join(dir,'servidor.pfx')},stdio:['ignore','pipe','inherit']})
 children.push(child)
 await once(child.stdout,'data',{signal:AbortSignal.timeout(6000)})
 let cookie=''
 return async(path,body,status=200,mode='ensayo')=>{
  const res=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers:{cookie,origin,'content-type':'application/json','x-underwater':'pos','x-pos-mode':mode},body:JSON.stringify(body)})
  const data=await res.json()
  assert.equal(res.status,status,path+' '+data.message)
  if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
  return data
 }
}
try{
 execFileSync('pwsh.exe',['-NoProfile','-NonInteractive','-File','tools/cert.ps1','127.0.0.1',dir])
 const ca=new X509Certificate(readFileSync(join(dir,'Underwater.crt')))
 const tls=await import('node:tls')
 tls.setDefaultCACertificates([ca.toString()])
 const pass=execFileSync(process.execPath,['tools/admin.mjs','admin'],{env,encoding:'utf8'}).match(/Clave: (\S+)/)[1]
 const pc=await server(false),phone=await server(true)
 const admin={username:'admin',pass},waiter={username:'mesera',role:'mesero',pass:randomUUID()}
 await pc('login',admin,409,'caja')
 await pc('login',admin)
 await pc('users',waiter)
 await phone('login',admin,401)
 await phone('login',waiter)
 await phone('users',undefined,403)
 assert.deepEqual((await phone('learning')).progress,{})
 await phone('learning',{topic:'practice.sale',value:2})
 await phone('learning',{topic:'tour',value:1})
 await phone('learning',{topic:'practice.sale',value:3})
 assert.deepEqual((await phone('learning')).progress,{'practice.sale':3,tour:1})
 assert.equal((await phone('learning')).hasTeam,undefined)
 assert.deepEqual((await pc('learning')).progress,{})
 await pc('learning',{topic:'seen',value:1})
 await phone('learning',{topic:'other',value:1},422)
 await phone('learning',{topic:'seen',value:2},422)
 assert.equal((await phone('learning')).progress.seen,undefined)
 assert.equal((await pc('pos')).rev,0)
 const op=(client,rev,event,status)=>client('pos',{rev,event:{shop:0,shift:rev?1:0,...event}},status)
 await op(pc,0,{type:'open',value:30000})
 assert.equal((await phone('pos')).rev,1)
 const place='Mesa 1'
 await op(phone,1,{type:'order',place,lines:[{i:0,qty:1,price:10000,flavor:'Mango'}]})
 assert.equal((await pc('pos')).shops[0].orders[place].length,1)
 const sale={type:'sale',place,qty:[1],discount:0,payments:[{method:'Nequi',value:10000}],received:0}
 await op(phone,2,sale,403)
 await op(pc,2,sale)
 assert.equal((await phone('pos')).rev,3)
 const closed=await op(pc,3,{type:'close',value:30000})
 assert.equal(closed.entry.diff,0)
 assert.equal(closed.backup,true)
 const dest=join(dir,'ensayo')
 const copy=new DatabaseSync(join(dest,readdirSync(dest)[0]),{readOnly:true})
 assert.equal(copy.prepare('SELECT count(*) n FROM sessions').get().n,0)
 assert.equal(copy.prepare('SELECT count(*) n FROM events').get().n,4)
 copy.close()
 console.log('OK mesera HTTPS, caja, permisos, cierre y respaldo')
}finally{
 for(const c of children)if(c.exitCode===null){const end=once(c,'exit');c.kill();await end}
 rmSync(dir,{recursive:true,force:true,maxRetries:5})
}
