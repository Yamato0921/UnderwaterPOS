import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
const dir=mkdtempSync(join(tmpdir(),'punto-')),port=30000+Math.floor(Math.random()*20000)
const url='http://127.0.0.1:'+port,env={...process.env,DB_PATH:join(dir,'db.sqlite'),PORT:String(port),APP_ORIGIN:url,HOST:'127.0.0.1',NODE_ENV:'test'}
const tool=(name,...args)=>execFileSync(process.execPath,['tools/'+name+'.mjs',...args],{env,encoding:'utf8',stdio:'pipe'})
const headers={'content-type':'application/json','x-underwater':'pos',origin:url}
let proc
async function call(path,cookie='',data,status=200,shop=0){
 const r=await fetch(url+'/api/'+path,{method:data?'POST':'GET',headers:{...headers,cookie,'x-shop':shop},body:data?JSON.stringify(data):undefined})
 const json=await r.json()
 assert.equal(r.status,status,path+' '+(json.message||''))
 return path==='login'?r.headers.get('set-cookie')?.split(';')[0]:json
}
try{
 tool('migrate');tool('migrate')
 const pass=tool('admin','pruebas').match(/Clave: (\S+)/)[1]
 proc=spawn(process.execPath,['server/main.mjs'],{env,stdio:['ignore','pipe','inherit']})
 await once(proc.stdout,'data',{signal:AbortSignal.timeout(7000)})
 for(const file of ['/','/pos.js','/pos.css','/favicon.svg'])assert.equal((await fetch(url+file)).status,200)
 await call('pos','',null,401)
 assert.equal((await fetch(url+'/api/login',{method:'POST',headers:{...headers,origin:'http://example.org'},body:'{}'})).status,403)
 await call('login','',{username:'pruebas',pass:'wrong'},401)
 const a=await call('login','',{username:'pruebas',pass})
 assert.equal(a.startsWith("pos_session="),true)
 const create=async role=>{
 const data={username:role,pass:randomUUID(),role}
 await call('users',a,data)
 return call('login','',data)}
 const c=await create('cajero'),m=await create('mesero')
 const opts=await call('options')
 assert.equal(opts.google,false)
 assert.equal(opts.mail,false)
 await call('recover','',{email:'test@example.org'},422)
 await call('google/start','',{intent:'login'},422)
 const qr=await call('panel',a,{action:'qr',shop:0,role:'mesero'})
 assert.ok(qr.image.startsWith('data:image/png;base64,'))
 const preview=await call('panel',m,{action:'preview',code:qr.code})
 await call('panel',a,{action:'cancel',shop:0,id:preview.id})
 await call('panel',m,{action:'preview',code:qr.code},422)
 const web={client_id:'sample.apps.googleusercontent.com',client_secret:randomUUID(),redirect_uris:[opts.callback]}
 await call('google/configure',a,{pass,web})
 assert.equal((await call('options')).google,true)
 assert.ok(!JSON.stringify(await call('users',a)).includes(web.client_secret))
 const oauth=await call('google/start',a,{intent:'gmail',pass,shop:0})
 assert.ok(new URL(oauth.url).searchParams.get('scope').includes('gmail.send'))
 const failed=await fetch(url+'/api/google/callback?state=invalid',{redirect:'manual'})
 assert.equal(failed.headers.get('location'),'/#google-expired')
 await call('users',m,null,403)
 let rev=0,shift=0
 async function op(who,event,status=200,r=rev){
 const result=await call('pos',who,{rev:r,event:{shop:0,shift,...event}},status)
 if(status===200)assert.equal(result.state.rev,++rev)
 return result
 }
 const open={type:'open',value:30000}
 await op(c,open,403);await op(a,open);shift=1
 const place='Mesa 7',order={type:'order',place,lines:[{i:0,qty:2,price:10000,flavor:'Mango'}]}
 await op(m,order);await op(m,order,409,1)
 const sale={type:'sale',place,qty:[1],discount:0,payments:[{method:'Nequi',value:10000}],received:0}
 await op(m,sale,403)
 await op(c,{...sale,discount:5},422)
 const first=await op(c,sale)
 assert.equal(first.entry.remaining[0].qty,1)
 assert.ok(!('cost' in first.entry.lines[0]))
 const second=await op(c,{...sale,payments:[{method:'Efectivo',value:10000}],received:20000})
 assert.equal(second.entry.bill,first.entry.num)
 assert.equal(second.entry.remaining.length,0)
 await op(m,{...order,place:'Mostrador'})
 await op(c,{...sale,place:'Mostrador',qty:[2],payments:[{method:'Nequi',value:12000},{method:'Efectivo',value:8000}],received:8000})
 const spend={vendor:'Prueba',method:'Efectivo de caja',day:'2026-12-16',invoice:'F1'}
 await op(a,{...spend,type:'expense',category:'Luz',value:5000})
 const purchase={...spend,type:'purchase',invoice:'F2',goods:[{id:0,mat:true,name:'Lechuga',qty:500,unit:'g',value:3000}]}
 assert.equal((await op(a,purchase)).state.shops[0].ms[0].stock,500)
 await op(a,purchase,422)
 assert.equal((await call('pos',c)).shops[0].ms.length,0)
 const bottle={mat:true,id:1,name:'Jarabe',unit:'ml',qty:3,value:45000,pack:{kind:'botella',size:750,unit:'ml'}}
 const packaged={...spend,type:'purchase',invoice:'F3',method:'Nequi'}
 await op(a,{...packaged,goods:[{...bottle,qty:1.5}]},422)
 await op(a,{...packaged,goods:[{...bottle,unit:'g'}]},422)
 const delivery=await op(a,{...packaged,goods:[{...bottle,received:999999}]})
 const syrup=delivery.state.shops[0].ms[1]
 assert.equal(syrup.stock,2250)
 assert.equal(syrup.pack.size,750)
 await op(a,{type:'material',m:{...syrup,unit:'kg'}},422)
 const close=await op(a,{type:'close',value:40000})
 assert.equal(close.entry.diff,0);assert.equal(close.entry.report.sales,40000)
 assert.ok((await call('audit',a)).length>5)
 shift=0
 await op(a,{type:"staff",kind:"profile",worker:1,profile:{id:1,name:"Demo",role:"Servicio",rate:35000,weekend:40000,festive:0,fixed:0,mode:0,frequency:2,since:"2020-01-01",percent:0,active:true}})
 assert.equal((await call('panel',a,{action:'create',name:'Tienda',kind:2})).shop,1)
 rev++
 const next=await call('pos',a,null,200,1)
 assert.equal(next.shops.length,1)
 assert.equal(next.shops[0].items.length,0)
 await call('pos',a,{rev,event:{shop:0,shift:0,type:"item",item:{i:0,name:"Camiseta",price:25000,stock:3,c:7,group:"Ropa"}}},200,1)
 rev++
 await call('pos',c,null,403,1)
 await op(a,{type:'shop',data:{id:1,name:'Otra',kind:2}},422)
 assert.ok(!JSON.stringify(await call('activity',a)).includes('Camiseta'))
 assert.equal((await call("pos",c)).shops[0].team.length,0)
 const createTable={type:'table',action:'create',name:'Terraza A',zone:'Terraza',rank:2}
 await op(m,createTable,422)
 const table=(await op(a,createTable)).entry.place
 await op(a,createTable,422)
 await op(m,{type:'table',action:'service',place:table,status:1,worker:1,guests:3})
 shift=(await op(a,open)).entry.id
 await op(m,{...order,place:table})
 await op(c,{type:'table',action:'transfer',place:table,to:place,qty:[1]})
 await op(m,{type:'table',action:'transfer',place,to:table,qty:[1]})
 await op(a,{type:'close',value:30000},422)
 const shared={...sale,place:table,qty:[0,0],share:6667,people:3,tip:667,tipMethod:'Nequi',tipWorker:1,payments:[{method:'Nequi',value:7334}]}
 await op(c,shared,422)
 const part=await op(c,{...shared,accepted:true})
 assert.equal(part.entry.tableName,'Terraza A')
 assert.equal(part.entry.remaining[0].price,3333)
 await op(m,{...order,place:table},422)
 await op(m,{type:'table',action:'transfer',place:table,to:place,qty:[1,1]},422)
 await op(a,{type:'void',ref:part.entry.id,note:'Corrección'})
 const split=await op(c,{...shared,accepted:true})
 await op(c,{...sale,place:table,qty:[1,1],payments:[{method:'Nequi',value:13333}]})
 const payout={type:'staff',kind:'tip',people:[1],worker:1,tipWorker:1,source:'account',method:'Nequi',value:667}
 await op(a,payout)
 await op(a,payout,422)
 await op(a,{type:'void',ref:split.entry.id,note:'Saldo entregado'},422)
 const closed=await op(a,{type:'close',value:30000})
 assert.equal(closed.entry.report.sales,20000)
 assert.equal(closed.entry.report.tips.collected,667)
 assert.equal(closed.entry.diff,0)
 shift=0
 await op(a,{type:'table',action:'remove',place:table})
 const original=(await call('pos',a)).shops[0].items[3]
 await op(a,{type:'item',item:{...original,addons:[4]}})
 const extraLine={i:3,qty:1,price:44000,extras:[4],note:'Sin cebolla'}
 await op(m,{...order,lines:[{...extraLine,price:18000}]},422)
 await op(m,{...order,lines:[{...extraLine,extras:[5]}]},422)
 await op(m,{...order,lines:[extraLine]})
 assert.match((await call('pos',c)).shops[0].orders[place][0].name,/especial · Sin cebolla/)
 const round=await op(m,{...order,lines:[{...extraLine,qty:2}],round:[1]})
 assert.deepEqual(round.state.shops[0].service[place].round,[1])
 await op(m,{...order,lines:[{...extraLine,qty:3}],round:[3]},422)
 await op(m,{...order,lines:[]})
 shift=(await op(a,open)).entry.id
 const promo={type:'promo',name:'Doble',kind:'pair',item:0}
 await op(c,promo,403)
 const rule=await op(a,promo)
 await op(m,order)
 const send={type:'kitchen',place,action:'send'}
 const batch=await op(m,send)
 const ticket=batch.state.shops[0].tickets.at(-1)
 assert.equal(ticket.station,'Barra')
 await op(m,send,422)
 await call('activity',m,null,403)
 await call('activity',c,null,403)
 const firstActivity=await call('activity',a)
 assert.ok(firstActivity.rows.some(x=>x.type==='login-failed'))
 const advance={type:'kitchen',action:'next',ticket:ticket.id}
 await op(m,{...advance,stage:0})
 await op(m,{...advance,stage:0},422)
 await op(c,{...advance,stage:1})
 await op(m,{...advance,stage:2})
 const pair={...sale,qty:[2],discount:10000}
 await op(c,{...pair,discountReason:'Sin autorización'},422)
 await op(c,{...pair,promoId:rule.entry.id})
 await op(m,order)
 await op(m,send)
 const reduction=await op(m,{...order,lines:[{...order.lines[0],qty:1}],reason:'Duplicado',actor:'pruebas',actorRole:'admin',device:'falso'})
 const logEntry=(await call('activity',a)).rows.find(x=>x.id==='M'+reduction.entry.id)
 assert.equal(logEntry.actor,'mesero')
 assert.equal(logEntry.role,'mesero')
 assert.notEqual(logEntry.device,'falso')
 assert.equal(logEntry.shift,shift)
 assert.equal(logEntry.reason,'Duplicado')
 assert.equal(logEntry.removedValue,10000)
 assert.equal(logEntry.removed,1)
 assert.equal(logEntry.changes[0].before,2)
 assert.equal(logEntry.changes[0].after,1)
 const gift={...sale,discount:10000,discountReason:'Invitación',payments:[]}
 await op(c,gift,422)
 const result=await op(a,gift)
 assert.equal(result.entry.value,0)
 assert.equal(result.entry.method,'Cortesía')
 assert.equal(result.state.shops[0].tickets.at(-1).cancelled,1)
 assert.equal((await op(a,{type:'close',value:30000})).entry.report.sales,10000)
 shift=0
 const correction={type:'historical',changes:[{ref:result.entry.id,index:0,unit:4000}],reason:'Ficha de costo'}
 await op(c,correction,403)
 await op(a,{...correction,reason:''},422)
 const fixed=await op(a,correction)
 assert.equal(fixed.state.shops[0].log.find(x=>x.id===result.entry.id).lines[0].cost,4000)
 await op(a,correction,422)
 const undone=await op(a,{type:'historical',undo:fixed.entry.id,reason:'Prueba'})
 assert.equal(undone.state.shops[0].log.find(x=>x.id===result.entry.id).lines[0].cost,null)
 shift=(await op(a,open)).entry.id
 const roundLines=[1,2,3].map(roundNo=>({...order.lines[0],qty:1,roundNo,roundAt:1}))
 await op(m,{...order,lines:[roundLines[2]]},422)
 for(let n=1;n<=3;n++)await op(m,{...order,lines:roundLines.slice(0,n)})
 await op(m,send)
 const middle={...sale,rounds:[2],qty:[0,1,0],tip:1000,tipMethod:'Nequi',accepted:true,payments:[{method:'Nequi',value:11000}]}
 await op(c,{...middle,qty:[1,0,0]},422)
 const partial=await op(c,middle)
 assert.equal(partial.entry.lines[0].roundNo,2)
 assert.ok(partial.entry.lines[0].roundAt>1)
 assert.deepEqual(partial.entry.remaining.map(l=>l.roundNo),[1,3])
 await op(m,{...order,lines:roundLines},422)
 await op(c,{...sale,rounds:[2],qty:[1,0]},422)
 const joint=await op(c,{...sale,rounds:[1,3],qty:[1,1],payments:[{method:'Nequi',value:12000},{method:'Tarjeta',value:8000}]})
 assert.equal(joint.entry.bill,partial.entry.bill)
 assert.equal(joint.entry.remaining.length,0)
 assert.equal(joint.state.shops[0].paid[place].length,0)
 assert.equal((await op(a,{type:'close',value:30000})).entry.report.sales,30000)
 shift=0
 const takeaway={type:'order',place:'Para llevar',lines:[
  {i:2,price:17000,qty:1,flavor:'Mango'},
  {i:0,price:10000,qty:1,flavor:'Limón'},
  {i:6,price:13000,qty:1,flavor:''}
 ]}
 await op(m,takeaway)
 const withoutLemon={...takeaway,lines:[takeaway.lines[0],takeaway.lines[2]]}
 const removed=await op(m,withoutLemon)
 assert.deepEqual(removed.entry.lines.map(l=>l.i),[2,6])
 await op(m,takeaway)
 const sent=await op(m,{...send,place:takeaway.place})
 const sentTickets=sent.state.shops[0].tickets.filter(t=>t.open&&t.place===takeaway.place)
 assert.equal(sentTickets.length,3)
 for(const t of sentTickets)for(let stage=0;stage<3;stage++)await op(m,{...advance,ticket:t.id,stage})
 const cut=await op(m,withoutLemon)
 const corrected=(await call('pos',a)).shops[0]
 assert.deepEqual(corrected.orders['Para llevar'].map(l=>l.i),[2,6])
 const event=(await call('activity',a)).rows.find(x=>x.id==='M'+cut.entry.id)
 assert.equal(event.reason,undefined)
 assert.equal(event.actor,'mesero')
 assert.equal(event.table,'Para llevar')
 assert.ok(event.details.some(x=>x.includes('Entregado')&&x.includes('Limón')))
 assert.equal(corrected.tickets.filter(t=>t.open&&t.place===takeaway.place).length,2)
 const empty=(await op(a,{...takeaway,lines:[],reason:'Pedido de prueba'})).state.shops[0]
 assert.deepEqual(empty.orders['Para llevar'],[])
 assert.equal(empty.tickets.some(t=>t.open&&t.place===takeaway.place),false)
 assert.equal(empty.service['Para llevar'],undefined)
 assert.equal(empty.log.length,corrected.log.length)
 const recipe={...original,unit:'ud',amount:1,parts:[{id:1,qty:50,unit:'ml'}],stock:null}
 await op(m,{type:'item',item:recipe},403)
 await op(a,{type:'item',item:{...recipe,parts:[]}},422)
 await op(a,{type:'item',item:{...recipe,parts:[{id:1,qty:50,unit:'kg'}]}},422)
 await op(a,{type:'item',item:recipe})
 await op(m,{...order,lines:[{i:3,price:18000,qty:1}]})
 assert.equal((await call('pos',m)).shops[0].available[3],44)
 await op(a,{type:'item',item:{...recipe,parts:[{id:1,qty:3,unit:'L'}]}},422)
 await op(m,{...order,lines:[]})
 tool('audit')
 const u=(await call('users',a)).members.find(x=>x.role==='mesero')
 await call('panel',a,{shop:0,action:'update',account:u.account,role:u.role,active:false})
 await call('me',m);await call('pos',m,null,403)
 await call("logout",c,{});await call("me",c,null,401)
 const activity=(await call('activity',a)).rows
 assert.equal(activity.filter(x=>x.id.startsWith('M')).length,rev-2)
 assert.ok(activity.some(x=>x.type==='logout'&&x.actor==='cajero'))
 assert.ok(activity.some(x=>x.type==='team'&&x.action==='Suspendió acceso'))
 assert.ok(!JSON.stringify(activity).includes(pass))
 const credentials={username:'nuevo',pass:randomUUID(),email:'nuevo@example.org'}
 await call('register','',credentials)
 const n=await call('login','',credentials)
 assert.equal((await call('panel',n)).memberships.length,0)
 await call('pos',n,null,403)
 const target=(await call('panel',n)).uid
 await call('panel',a,{shop:0,action:'invite',target,role:'mesero'})
 const invite=(await call('panel',n)).invitations[0]
 await call('panel',m,{action:'accept',id:invite.id},403)
 await call('panel',n,{action:'accept',id:invite.id})
 await call('panel',n,{action:'accept',id:invite.id},403)
 await call('users',n,null,403)
 const {code}=await call('panel',a,{shop:1,action:'invite',target:credentials.email,role:'cajero'})
 const invite2=(await call('panel',n)).invitations[0]
 await call('panel',n,{action:'accept',id:invite2.id,code:'wrong'},403)
 await call('panel',n,{action:'accept',id:invite2.id,code})
 assert.equal((await call('panel',n,{action:'enter',shop:1})).role,'cajero')
 assert.equal((await call('panel',n,{action:'enter',shop:0})).role,'mesero')
 assert.equal((await call('pos',n,null,200,1)).shops[0].items[0].name,'Camiseta')
 const account=(await call('me',n)).id
 await call('panel',a,{action:'remove',shop:1,account})
 await call('pos',n,null,403,1)
 await call('learning',n,null,403,1)
 await call('learning',a,{topic:'tour',value:3},200,1)
 assert.equal((await call('learning',a,null,200,1)).progress.tour,3)
 assert.equal((await call('learning',a,null,200,0)).progress.tour,undefined)
 await call('pos',n)
 await call('panel',a,{action:'invite',shop:1,target,role:'mesero'})
 await call('panel',n,{action:'reject',id:(await call('panel',n)).invitations[0].id})
 assert.equal((await call('panel',n)).invitations.length,0)
 const own=await call('panel',n,{action:'create',name:'Solo nuevo',kind:0})
 rev++
 await call('pos',a,null,403,own.shop)
 assert.ok(!JSON.stringify(await call('activity',a)).includes('Solo nuevo'))
 await call('users',n,null,200,own.shop)
 await call('pos',n,{rev,event:{type:'open',value:0,shop:0,shift:0}},200,own.shop)
 rev++
 await call('pos',n,{rev,event:{type:'open',value:0,shop:0,shift:0}},403)
 await call('password',n,{previous:credentials.pass,pass:randomUUID()})
 await call('me',n,null,401)
 const copy=join(dir,'copy.sqlite')
 tool('backup',copy)
 const db=new DatabaseSync(copy)
 assert.equal(db.prepare('SELECT count(*) n FROM sessions').get().n,0)
 const rows=db.prepare('SELECT * FROM events ORDER BY id').all()
 assert.equal(rows.length,rev);db.close()
 const events=join(dir,'events.json')
 writeFileSync(events,JSON.stringify(rows))
 env.DB_PATH=join(dir,'new.sqlite')
 tool('import',events);assert.throws(()=>tool('import',events))
 const imported=new DatabaseSync(env.DB_PATH)
 assert.deepEqual(imported.prepare('SELECT * FROM events ORDER BY id').all(),rows)
 imported.close()
 console.log('OK HTTP, permisos, concurrencia, cuenta dividida, mixto, caja, compras, respaldo e importación')
}finally{if(proc&&proc.exitCode===null){proc.kill();await once(proc,'exit')}rmSync(dir,{recursive:true,force:true})}
