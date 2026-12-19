import {backup,DatabaseSync} from 'node:sqlite'
import {mkdirSync,existsSync,copyFileSync,constants,unlinkSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {randomUUID} from 'node:crypto'
import {db,file} from './db.mjs'

export async function snapshot(path){
 const dest=resolve(path)
 if(dest===file||existsSync(dest))throw Error('Elige una ruta nueva.')
 mkdirSync(dirname(dest),{recursive:true})
 const tmp=dest+'.'+randomUUID()+'.tmp'
 await backup(db,tmp)
 const copy=new DatabaseSync(tmp)
 try{
  copy.exec('PRAGMA journal_mode=DELETE; DELETE FROM sessions; DELETE FROM email_codes; VACUUM')
  if(copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Copia no válida')
 }finally{copy.close()}
 copyFileSync(tmp,dest,constants.COPYFILE_EXCL)
 unlinkSync(tmp)
 return dest
}
