import {db} from '../server/db.mjs'
console.log(db.prepare('SELECT * FROM migrations').all())
db.close()
