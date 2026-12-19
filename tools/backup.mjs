import {db} from '../server/db.mjs'
import {snapshot} from '../server/snapshot.mjs'
console.log('Copia verificada',await snapshot(process.argv[2]||'backups/pos-'+Date.now()+'.sqlite'))
db.close()
