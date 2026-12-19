import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
await build({entryPoints:['app/main.jsx'],outfile:'public/pos.js',bundle:true,jsx:'automatic',minify:true,define:{'process.env.NODE_ENV':'"production"'}})
writeFileSync('public/pos.css',['app/globals.css','app/session.css','app/panel.css','app/visual.css','app/help.css'].map(x=>readFileSync(x,'utf8')).join('\n'))
