import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const {renderToStaticMarkup}=require('react-dom/server')
const {createElement}=require('react')
const src=readFileSync('app/page.jsx','utf8').replace('[ready,R]=useState(false)','[ready,R]=useState(true)').replace('[tab,T]=useState(admin?8:0)','[tab,T]=useState(user.testTab)')
const out=await build({stdin:{contents:src,loader:'jsx',resolveDir:process.cwd()+'/app'},jsx:'automatic',write:false,platform:'node',bundle:true,format:'cjs',external:['react','react-dom']})
const mod={exports:{}}
new Function('require','module','exports',out.outputFiles[0].text)(require,mod,mod.exports)
for(const role of ['admin','cajero','mesero']){
 const count=role==='admin'?9:2
 for(let testTab=0;testTab<count;testTab++){
 const html=renderToStaticMarkup(createElement(mod.exports.default,{user:{role,testTab}}))
 assert.match(html,/<h1>/)
 assert.equal((html.match(/aria-current="page"/g)||[]).length,1)
 assert.equal(html.includes('Más secciones'),role==='admin')
 if(testTab===1)assert.match(html,/Buscar mesa o pedido/)
 if(role==='admin'&&testTab===4){assert.match(html,/Ingredientes y materiales/);assert.match(html,/Ganancia por producto/)}
 if(role==='admin'&&testTab===7)assert.match(html,/Calcular pagos/)
 if(role==='admin'&&testTab===8){assert.match(html,/Resumen del negocio/);assert.match(html,/Inventario bajo/)}
 if(role==='admin'&&testTab===5){
  for(const label of ['¿Cuánto vendí?','¿Cuánto gasté?','¿Cuánto gané?','Ganancia estimada','¿Cuánto hay en caja?','Efectivo esperado del turno actual'])assert.ok(html.includes(label),label)
  assert.match(html,/Caja cerrada/)
 }
 assert.equal(html.split('<nav>')[1].split('</nav>')[0].split('<button').length-1,count)
 if(role==='mesero')assert.ok(!html.includes('Combinar pagos'))
 }
}
console.log('OK 13 vistas por rol en React')
