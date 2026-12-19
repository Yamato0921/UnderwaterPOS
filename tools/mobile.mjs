import {networkInterfaces} from 'node:os'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {X509Certificate} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const mode=process.argv[2]
if(!['ensayo','caja'].includes(mode))throw Error('Selecciona ensayo o caja.')
const ips=Object.values(networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address)).map(i=>i.address)
const ip=process.argv[3]||(ips.length===1?ips[0]:null)
if(!ips.includes(ip))throw Error('Indica la IP privada del PC. Opciones: '+ips.join(', '))
const port=mode==='ensayo'?3444:3443
const folder=resolve('data','movil-'+ip)
const pfx=join(folder,'servidor.pfx'),ca=join(folder,'Underwater.crt')
const dbPath=resolve('data',mode+'.sqlite')
if(!existsSync(dbPath))throw Error('Falta la base de '+mode)
if(!existsSync(pfx)){
 mkdirSync(folder,{recursive:true})
 const shell=join(process.env.USERPROFILE,'.cache','codex-runtimes','codex-primary-runtime','dependencies','native','powershell','pwsh.exe')
 execFileSync(existsSync(shell)?shell:'pwsh.exe',['-NoProfile','-NonInteractive','-File','tools/cert.ps1',ip,folder],{stdio:'inherit'})
}
const cert=new X509Certificate(readFileSync(ca))
console.log('Solo para celulares autorizados. Comparte por cable únicamente este archivo público:',ca)
console.log('Huella SHA-256',cert.fingerprint256)
console.log('Modo',mode.toUpperCase(),'· Mantén esta ventana abierta. Ctrl+C desconecta el acceso móvil.')
Object.assign(process.env,{POS_MODE:mode,POS_MOBILE:'1',POS_PFX:pfx,DB_PATH:dbPath,HOST:ip,PORT:String(port),APP_ORIGIN:'https://'+ip+':'+port})
await import('../server/main.mjs')
