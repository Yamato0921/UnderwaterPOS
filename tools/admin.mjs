import {randomBytes} from 'node:crypto'
import {editUser,list} from '../server/access.mjs'
const args=process.argv.slice(2)
const reset=args.includes('--reset')
const superadmin=args.includes('--superadmin')
const username=args.find(a=>!a.startsWith('--'))
if(!username)throw Error('Uso: node tools/admin.mjs nombre [--reset] [--superadmin]')
const old=list().find(x=>x.username.toLowerCase()===username.toLowerCase())
if(Boolean(old)!==Boolean(reset))throw Error(old?'Cuenta existente. Usa --reset para sustituir la clave.':'No existe la cuenta.')
if(old&&old.role!=='admin'&&!superadmin)throw Error('Gestiona esta cuenta desde la interfaz.')
const pass=randomBytes(20).toString('base64url')
await editUser({username:'consola'},{username,id:old?.id,role:'admin',pass,enabled:true,isSuperadmin:superadmin},true)
console.log((superadmin?'Superadministrador':'Administrador')+' creado o recuperado. Guarda la clave en un gestor.\nUsuario: '+username+'\nClave: '+pass)
