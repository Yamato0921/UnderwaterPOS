import {installPurchase,applyRevision} from './revisions.js'
import {applyHistorical} from './historical.js'
import {applyStaff} from './staff.js'
import {applyTable,trackOrder} from './tables.js'
import {applyService} from './service.js'
import {syncOrderMeta} from './orders.js'
import {totals} from './finance.js'
import {round,stockLines} from './cost.js'
export const cats=['Todos','Granizados','Hamburguesas','Perros','Picadas','Entradas','Cervezas','Otros']
export const flavors=['Maracuyá','Fresa','Limón','Mango','Uva','Mora','Tamarindo spicy','Mango heat y maracuyá']
import {pays,netMethod} from './payments.js'
export {pays}
function initialShop(){
const list=[
['Granizado 8 oz',10,1],['Granizado 12 oz',14,1],['Granizado 16 oz',17,1],
['Hamburguesa sencilla',18,2],['Hamburguesa especial',26,2],['Hamburguesa apanada',30,2],
['Perro sencillo',13,3],['Perro especial',16,3],['Perro burger',18,3],
['Picada individual',20,4],['Picada para dos',25,4],['Picada familiar',40,4],['Salchipapa',15,4],['Patacón relleno',20,4],
['Aros de cebolla x6',12,5],['Guacamole con Doritos',12,5],
...['Coronita','Budweiser','Original','Light','Costeña'].map(n=>[n,0,6])]
return {name:'Underwater',address:'San Juan Nepomuceno, Bolívar',kind:0,team:[],onDuty:{},hr:[],ms:[],items:list.map(([name,v,c],i)=>({name,price:v*1000,c,i,stock:null})),orders:{},bills:{},paid:{},log:[],shift:0,count:0}}
export const total=lines=>lines.reduce((a,l)=>a+l.qty*l.price,0)
export const initial=()=>({rev:0,shops:[initialShop()]})
export function apply(root,e){
 const s=root.shops[e.shop||0]

 if(e.id!==root.rev+1)throw Error('Desfase')
 root.rev=e.id
 if(e.type==='historical'){applyHistorical(s,e);return root}
 applyService(s,e)
 if(e.type==='kitchen'){syncOrderMeta(s,e);return root}
 if(e.type==='promo'){
  s.promos=e.remove?s.promos.filter(p=>p.id!==e.remove):[...(s.promos||[]),{...e.rule,id:e.id}]
  return root
 }
 if(e.type==='revise'){applyRevision(s,e);return root}
 if(e.type==='table'){applyTable(s,e);syncOrderMeta(s,e);return root}
 if(e.type==='staff'){applyStaff(s,e);if(e.kind==='consume'&&e.place){trackOrder(s,e.place,e.time);syncOrderMeta(s,e)}return root}
 if(e.type==='shop'){
 if(e.data.id===root.shops.length)root.shops.push({...initialShop(),items:[],currency:'COP',timezone:'America/Bogota',active:true,...e.data})
 else Object.assign(root.shops[e.data.id],e.data)
 }
 else if(e.type==='supplier'){s.suppliers??=[];s.suppliers[e.vendor.id]=e.vendor}
 else if(e.type==='material')s.ms[e.m.id]=e.m
 else if(e.type==='example'){s.ms.push(...e.ms);s.items.push(e.item)}
 else if(e.type==='order'){s.orders[e.place]=e.lines;if(!e.lines.length){s.paid[e.place]=[];delete s.bills[e.place]}syncOrderMeta(s,e)}
 else if(e.type==='item')s.items[e.item.i]=e.item
 else{
 if(e.type==='purchase')installPurchase(s,e.goods)
 if(e.type==='open'){
 s.shift=e.id
 for(const worker of e.staff||[]){
 const profile=s.team[worker-1]
 applyStaff(s,{actor:e.actor,type:'staff',kind:'start',worker,profile,holiday:!!e.holiday,name:profile.name,id:e.id,time:e.time,day:new Date(e.time-18000000).toISOString().slice(0,10),enter:e.time,shift:e.id,value:0})
 }
 }
 if(e.type==='close'){
 // Enrich legacy receipts at their original position in the event log.
 if(e.report&&e.report.pay==null&&e.report.net!=null&&s.shift){
 const breakdown=summary(s)
 if(breakdown.net===e.report.net&&breakdown.expected===e.report.expected)
 e={...e,report:{...e.report,breakdown}}
 }
 s.shift=0
 }
 if(e.type==='sale'){
 // Resolve the promotion at checkout during replay, before it can be deactivated.
 const rule=e.promoId&&s.promos?.find(p=>p.id===e.promoId)
 if(rule)e.discountRule={kind:rule.kind,item:rule.item,other:rule.other}
 s.orders[e.place]=e.remaining||[]
 e.num=++s.count
 e.bill=s.bills[e.place]||e.num
 if(e.remaining?.length)s.bills[e.place]=e.bill
 else delete s.bills[e.place]
 s.paid[e.place]=e.remaining?.length?[...(s.paid[e.place]||[]),e.id]:[]
 syncOrderMeta(s,e)
 }
 if(e.type==='void'){
 const sale=s.log.find(x=>x.id===e.ref)
 sale.voided=true
 e.place=sale.place
 if(sale.tableName)e.tableName=sale.tableName
 if(sale.tipMethod)e.tipMethod=sale.tipMethod
 e.bill=sale.bill
 e.customer=sale.note
 sale.reason=e.note
 const p=sale.place
 if(s.paid[p]?.includes(e.ref)){
 s.paid[p]=s.paid[p].filter(id=>id!==e.ref)
 if(sale.beforeSplit)s.orders[p]=sale.beforeSplit
 else s.orders[p].push(...sale.lines.map(({cost,partialCost,missingNames,...l})=>l))
 }
 syncOrderMeta(s,e)
 }
 if(['sale','void'].includes(e.type))for(let l of stockLines(e.lines.filter(l=>!l.part))){let p=s.items[l.i];if(p.stock!==null)p.stock+=l.qty*(e.type==='sale'?-1:1)}
 s.log.unshift(e)
 }
 if(e.used)for(const [i,n] of Object.entries(e.used)){let m=s.ms[i];if(m.stock!=null)m.stock=round(m.stock+n*(e.type==='sale'?-1:1))}
 if(e.type==='sale'||e.type==='order')trackOrder(s,e.place,e.time)
 if((e.type==='sale'||e.type==='order')&&s.service[e.place]){
  if(e.round)s.service[e.place].round=e.round
  else delete s.service[e.place].round
 }
 return root
}
export function summary(s){
 const rows=s.log.filter(x=>x.id>=s.shift&&!x.voided&&(x.id===s.shift||x.shift===s.shift)),sales=rows.filter(x=>x.type==='sale')
 const sum=t=>rows.filter(x=>x.type===t).reduce((a,x)=>a+x.value,0)
 const cashDeposits=rows.filter(x=>x.type==='cashMove'&&x.kind==='deposit').reduce((a,x)=>a+x.value,0)
 const cashWithdrawals=rows.filter(x=>x.type==='cashMove'&&x.kind==='withdrawal').reduce((a,x)=>a+x.value,0)
 const methods=pays.map(m=>sales.reduce((a,x)=>a+netMethod(x,m),0))
 const t=totals(rows);return {...t,activeWorkers:Object.keys(s.onDuty||{}).length,base:sum('open'),cashDeposits,cashWithdrawals,expected:sum('open')+methods[0]-t.cash+t.tips.cashIn-t.tips.cashOut+cashDeposits-cashWithdrawals,methods}
}
