import {unknownCost,knownCost,totals} from './finance.js'
import {round} from './cost.js'
export const exampleCosts={'Granizado 8 oz':4000,'Granizado 12 oz':5500,'Granizado 16 oz':6800,'Hamburguesa sencilla':8400,'Hamburguesa especial':12500,'Perro especial':6800,'Perro burger':8200,Coronita:3500}

export function pendingGroups(log){
 const groups=new Map()
 for(const x of log.filter(unknownCost)) (x.lines||[]).forEach((l,index)=>{
  if(l.cost!=null)return
  const name=l.missingNames?.join(' + ')||l.name
  const key=JSON.stringify([l.i,name,l.extras||[],l.missingNames||[]])
  if(!groups.has(key))groups.set(key,{key,name,rows:[]})
  groups.get(key).rows.push({x,index,l,id:x.id+'-'+index})
 })
 return [...groups.values()]
}

export function historicalEvent(s,e){
 const reason=typeof e.reason==='string'?e.reason.trim():''
 if(!reason||reason.length>160)throw Error('Indica la fuente del costo o el motivo del cambio.')
 const log=new Map(s.log.map(x=>[x.id,x]))
 let changes
 if(e.undo!=null){
  const last=s.costHistory?.find(x=>!x.undo&&!x.reversed)
  if(!last||last.id!==e.undo)throw Error('Solo puedes deshacer el último ajuste activo.')
  changes=last.changes.map(c=>({...c,cost:null}))
 }else{
  if(!Array.isArray(e.changes)||!e.changes.length||e.changes.length>1000)throw Error('Selecciona de 1 a 1000 registros.')
  const seen=new Set()
  changes=e.changes.map(({ref,index,unit})=>{
   const x=log.get(ref),l=x?.lines?.[index],key=ref+'-'+index
   if(!Number.isInteger(index)||!l||!unknownCost(x)||l.cost!=null||seen.has(key))throw Error('El costo ya existe o el movimiento no está disponible.')
   seen.add(key)
   if(!Number.isFinite(unit)||unit<=0||unit>999999999||Math.round(unit*100)/100!==unit)throw Error('Usa costos positivos con máximo dos decimales.')
   const cost=round((l.partialCost??0)+unit*(l.basis?l.price/l.basis:1))
   if(!Number.isFinite(cost)||cost<=0)throw Error('Escribe un costo mayor que cero.')
   return {ref,index,unit,cost,name:l.missingNames?.join(' + ')||l.name}
  })
 }
 return {type:'historical',reason,changes,...(e.undo?{undo:e.undo}:{})}
}

export function applyHistorical(s,e){
 const log=new Map(s.log.map(x=>[x.id,x]))
 const touched=new Set()
 for(const {ref,index,cost} of e.changes){
  const x=log.get(ref)
  x.lines[index].cost=cost
  touched.add(x)
 }
 for(const x of touched){
  if(x.staffUse){
   const hr=s.hr.find(h=>h.id===x.id&&h.kind==='consume')
   hr.lines=x.lines
   hr.cost=x.staffCost=x.lines.some(l=>l.cost==null)?null:Math.round(knownCost(x.lines))
   x.value=(x.staffCost||0)-(x.recovered||0)
  }
  ;(x.costChanges??=[]).push(e.id)
 }
 s.costHistory??=[]
 if(e.undo)s.costHistory.find(h=>h.id===e.undo).reversed=e.id
 s.costHistory.unshift({...e})
}

export function previewCosts(s,changes){
 const event=historicalEvent(s,{reason:'Vista previa',changes})
 const ids=new Set(changes.map(c=>c.ref))
 const rows=s.log.filter(x=>ids.has(x.id))
 const copy=structuredClone({log:rows,hr:s.hr.filter(x=>ids.has(x.id))})
 applyHistorical(copy,event)
 const after=totals(copy.log)
 return {count:rows.length,completed:rows.length-after.missing,delta:round(after.provisional-totals(rows).provisional)}
}
