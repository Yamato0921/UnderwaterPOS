import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import QRCode from 'qrcode'
const dir=mkdtempSync(join(tmpdir(),'uw-identity-'))
process.env.DB_PATH=join(dir,'temp.sqlite')
const {db}=await import('../server/db.mjs')
const {editUser,login,current}=await import('../server/access.mjs')
const {register,panel,change}=await import('../server/panel.mjs')
const {begin,finish,finishIdentity,signupIdentity,configure,challenge,redeem,inviteMail,options,disconnect}=await import('../server/google.mjs')
try{
 const primary={username:'local',role:'admin',pass:randomUUID()}
 await editUser({username:'demo'},primary,true)
 const ownerToken=await login(primary),owner=current(ownerToken)
 const p={username:'test-person',email:'test@example.org',pass:randomUUID()}
 await register(p)
 const token=await login(p),u=current(token)
 const origin='http://127.0.0.1:3000'
 const web={client_id:'test.apps.googleusercontent.com',client_secret:randomUUID(),redirect_uris:[origin+'/api/google/callback']}
 assert.throws(()=>configure(u,origin,web))
 assert.throws(()=>configure(owner,'http://localhost',web))
 configure(owner,origin,web)
 assert(options(origin,false).google)
 assert(!options(origin,true).google)
 const start=await begin(origin,null,'',{intent:'login'})
 const url=new URL(start.url)
 assert.equal(url.hostname,'accounts.google.com')
 assert.equal(url.searchParams.get('code_challenge_method'),'S256')
 assert.ok(url.searchParams.get('nonce'))
 assert.equal(url.searchParams.get('redirect_uri'),web.redirect_uris[0])
 await assert.rejects(finish(origin,url.searchParams,'other'),{reason:'browser'})
 url.searchParams.set('error','access_denied')
 await assert.rejects(finish(origin,url.searchParams,start.browser),{reason:'denied'})
 const flow={intent:'login',token:'',nonce:'nonce'}
 const claims={nonce:'nonce',email_verified:true,email:p.email,sub:'uid1'}
 assert.throws(()=>finishIdentity(flow,{...claims,nonce:'other'},{}))
 assert.throws(()=>finishIdentity(flow,{...claims,email_verified:false},{}))
 assert.equal(finishIdentity(flow,claims,{}).status,'existing')
 assert.equal(finishIdentity({...flow,intent:'link',token},claims,{}).status,'linked')
 assert.equal(current(finishIdentity(flow,claims,{}).session).id,u.id)
 const signup=finishIdentity(flow,{...claims,sub:'uid2',email:'new@example.org'},{})
 const identity=signupIdentity(signup.ticket)
 const {finishSignup}=await import('../server/google.mjs')
 finishSignup(signup.ticket)
 assert.throws(()=>signupIdentity(signup.ticket))
 await register({username:'viaGoogle',pass:randomUUID()},identity)
 assert.ok(panel(u).verified)
 const mailFlow={...flow,shop:0,intent:'gmail',token:ownerToken,client:web.client_id}
 assert.throws(()=>finishIdentity(mailFlow,claims,{}),{reason:'permission'})
 assert.throws(()=>finishIdentity(mailFlow,claims,{scope:'https://www.googleapis.com/auth/gmail.send'}),{reason:'offline'})
 finishIdentity(mailFlow,claims,{scope:'https://www.googleapis.com/auth/gmail.send',refresh_token:'fake'})
 assert.ok(options(origin,false).mail)
 await disconnect(owner,{intent:'gmail',shop:0,pass:primary.pass})
 assert.ok(!options(origin,false).mail)
 const msgs=[]
 const send=async (...args)=>{msgs.push(args);return true}
 const b={action:'invite',shop:0,role:'cajero',target:'other@example.org'}
 const out=change(owner,b)
 const sent=await inviteMail(out,b,send)
 assert.equal(sent.code,null)
 assert.ok(msgs[0][3].includes(out.code))
 assert.equal(msgs[0][1],b.target)
 assert.equal((await inviteMail(out,b,async()=>false)).code,out.code)
 const qr={action:'qr',shop:0,role:'mesero'}
 assert.throws(()=>change(owner,{...qr,role:'admin'}))
 assert.throws(()=>change(u,qr))
 const expired=change(owner,qr)
 db.exec('UPDATE invites SET expires=0 WHERE recipient IS NULL AND email IS NULL')
 assert.throws(()=>change(u,{action:'preview',code:expired.code}))
 const {code}=change(owner,qr)
 const png=PNG.sync.read(await QRCode.toBuffer(code,{width:300,errorCorrectionLevel:'M'}))
 const scan=jsQR(new Uint8ClampedArray(png.data),png.width,png.height)
 assert.equal(scan.data,code)
 const preview=change(u,{action:'preview',code:scan.data})
 assert.equal(preview.name,'Underwater')
 const accept={action:'accept',id:preview.id,code}
 assert.throws(()=>change(u,{...accept,code:'no'}))
 change(u,accept)
 assert.throws(()=>change(u,accept))
 assert.throws(()=>change(u,{action:'preview',code}))
 const mail='changed@example.org'
 change(u,{action:'email',email:mail})
 assert.ok(!panel(u).verified)
 await challenge('reset',mail,null,send)
 assert.equal(msgs.length,1)
 const latest=()=>msgs.at(-1)[3].match(/[a-f0-9]{24}/)[0]
 await challenge('verify',null,u,send)
 await redeem('verify',{code:latest()},u)
 assert.ok(panel(u).verified)
 await challenge('reset',mail,null,send)
 const reset={pass:randomUUID(),email:mail,code:latest()}
 db.exec('UPDATE email_codes SET expires=0')
 await assert.rejects(redeem('reset',reset))
 await challenge('reset',mail,null,send)
 reset.code=latest()
 await redeem('reset',reset)
 await assert.rejects(redeem('reset',reset))
 assert.equal(current(token),undefined)
 await assert.rejects(login(p))
 assert.equal(current(await login({...p,pass:reset.pass})).id,u.id)
 console.log('OK Google simulado, PKCE, permisos Gmail, QR leído, vencimiento, recuperación y revocación')
}finally{db.close();rmSync(dir,{recursive:true,force:true,maxRetries:4})}
