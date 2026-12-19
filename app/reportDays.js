import {day} from './finance.js'

// Derive both dates from the business's own event history. Never change ledger entries.
export function reportView(s,commercial=true){
 const openings=new Map(s.log.filter(x=>x.type==='open').map(x=>[x.id,day(x.time)]))
 const lastShift=s.shift||openings.keys().next().value
 const latest=openings.get(lastShift)
 function dated(x){
 const calendarDay=x.kind==='finish'&&x.exit?day(x.exit):x.day||day(x.time)
 const businessDay=openings.get(x.type==='open'?x.id:x.shift)||x.day||calendarDay
 return {...x,calendarDay,businessDay,reportDay:commercial?businessDay:calendarDay}
 }
 return {...s,commercial,lastShift,latest,log:s.log.map(dated),hr:s.hr.map(dated)}
}
export const recent=s=>s.shift?'Turno abierto':'Último turno'
export const periodsFor=(s,list)=>s.commercial&&s.latest?[recent(s),...list]:list
export function reportPeriod(s,p,today){
 return s.commercial&&s.latest&&p===recent(s)?s.latest:today
}
export const dateLabel=x=>x.businessDay!==x.calendarDay?'Jornada '+x.businessDay+' · Calendario '+x.calendarDay:x.reportDay

export function periodLog(s,period){
 if(!s.commercial||period!==recent(s)||!s.lastShift)return s.log
 return s.log.filter(x=>(x.type==='open'?x.id:x.shift)===s.lastShift)
}
