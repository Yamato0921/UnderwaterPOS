import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
const mode=process.argv[2]
if(!['ensayo','caja'].includes(mode))throw Error('Indica ensayo o caja')
const port=mode==='caja'?3000:3010
const origin='http://127.0.0.1:'+port
const file=resolve('data',mode+'.sqlite')
if(!existsSync(file))throw Error('Falta la base de '+mode+'. No se creará una caja vacía.')
Object.assign(process.env,{HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin,POS_MODE:mode,DB_PATH:file})
const {db,catchUp}=await import('../server/db.mjs')
const {snapshot}=await import('../server/snapshot.mjs')
if(db.prepare('PRAGMA quick_check').get().quick_check!=='ok')throw Error('Revisa la base antes de abrir')
const state=catchUp()
for(const s of state.shops)console.log(mode.toUpperCase(),s.name,s.shift?'Turno abierto':'Caja cerrada',Object.values(s.orders).filter(l=>l.length).length,'pedidos')
async function ready(){
 let r
 try{r=await fetch(origin+'/api/health',{signal:AbortSignal.timeout(2000)})}
 catch(e){if(e.cause?.code==='ECONNREFUSED')return false;throw e}
 const info=await r.json().catch(()=>null)
 if(info?.app!=='UnderwaterPOS'||info.mode!==mode)throw Error('El puerto está ocupado por otro servicio. No abras la caja todavía.')
 return true
}
const manual=process.argv.includes('--backup')
const running=!manual&&await ready()
if(manual||!running)console.log('Copia verificada',await snapshot('backups/'+mode+'/'+(manual?'manual':'inicio')+'-'+Date.now()+'.sqlite'))
db.close()
if(!manual){
 if(!running){
  const child=spawn(process.execPath,['server/main.mjs'],{detached:true,windowsHide:true,stdio:'ignore'})
  child.unref()
  for(let i=0;i<40;i++){
   await delay(250)
   if(await ready())break
   if(child.exitCode!=null)break
  }
 }
 if(!await ready())throw Error('El servidor no arrancó. Revisa el puerto y la configuración.')
 console.log('Listo',origin)
}
