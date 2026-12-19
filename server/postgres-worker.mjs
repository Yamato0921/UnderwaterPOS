import {workerData} from 'node:worker_threads'
import pg from 'pg'
const {port,signal}=workerData
pg.types.setTypeParser(20,value=>Number(value))
let client
async function connect(){
 const next=new pg.Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:7000,statement_timeout:12000,idle_in_transaction_session_timeout:20000,application_name:'underwater'})
 next.on('error',()=>{if(client===next)client=null})
 next.on('end',()=>{if(client===next)client=null})
 await next.connect()
 client=next
}
port.on('message',async ({sql,args,inTransaction})=>{
 try{
  if(!client){
   if(inTransaction)throw Error('Disconnected during transaction')
   await connect()
  }
  const result=await client.query(sql,args)
  port.postMessage({rows:result.rows,changes:result.rowCount})
 }catch(e){
  port.postMessage({error:e.code||'PG_ERROR'})
 }finally{
  Atomics.store(signal,0,1)
  Atomics.notify(signal,0)
 }
})
