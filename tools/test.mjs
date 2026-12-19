import {readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
for(const suite of readdirSync('tests').filter(n=>n.endsWith('.mjs'))){
 console.log(suite)
 execFileSync(process.execPath,['tests/'+suite],{stdio:'inherit'})
}
