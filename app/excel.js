import {pays,netMethod,methodText} from './payments.js'
import {measureLabel} from './measures.js'
import {productProfit,profitSheet} from './profit.js'
import {base} from './cost.js'
import {zipSync,strToU8} from 'fflate'
import {categoryLabel,knownCost,consumptionCost,valid,stamp,movementName,detail,bucket,manualWage,unknownCost,missingItems} from './finance.js'
const escape=v=>String(v??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function workbook(name,start,end,entries,t){
 entries=entries.filter(valid)
 const sheets={
 Resumen:[['Negocio',name],['Desde',start],['Hasta',end],['Concepto','Valor COP'],['Ventas netas',t.sales],
 ['Gastos del negocio',t.expense],['Inversión en inventario',t.purchase],['Pagos al personal',t.pay],['Adelantos',t.advance],['Total de pagos y gastos',t.outflow],['Ventas menos pagos y gastos',t.net],['Propinas recibidas',t.tips.collected],['Propinas entregadas',t.tips.distributed],
 ['Ganado por el personal',t.labor],['Pagos a personal sin registrar incluidos en los pagos al personal',t.manual],['Costo de personal',t.personnel],['Costo conocido de consumos',t.staffCost],['Descontado del saldo',t.recovered],['Costo conocido de ventas',t.cost],['Ganancia estimada',t.provisional],['Movimientos con costos pendientes',t.missing],['Turnos abiertos sin incluir',t.activeWorkers||0]],
 ...(t.missing?{'Costos pendientes':[['Fecha','Movimiento','Tipo','Artículos sin costo'],...entries.filter(unknownCost).map(x=>[stamp(x),x.id,movementName(x),missingItems(x)])]}:{}),
 Movimientos:[['Fecha del informe','Jornada comercial','Fecha calendario','Turno','N.º','Tipo','Medio','Proveedor','Categoría','Detalle','Entrada COP','Salida COP','Costo vendido conocido COP',...pays,'Costo de consumo conocido COP','Costo pendiente','Propina recibida','Medio propina','Propina entregada'],...entries.map(x=>[stamp(x),x.businessDay,x.calendarDay,x.shift||'—',x.id,movementName(x),methodText(x)||'Efectivo',x.vendor,categoryLabel(x.category),detail(x),x.type==='sale'?x.value:0,x.type==='sale'||x.type==='labor'||x.type==='tipOut'?0:x.value,x.type==='sale'?knownCost(x.lines):null,...pays.map(m=>x.type==='sale'?netMethod(x,m):0),x.staffUse?consumptionCost(x):null,unknownCost(x)?'Sí':'',x.tip||0,x.tipMethod,x.type==='tipOut'?x.value:0])],
 Compras:[['Fecha','N.º','Proveedor','Artículo','Cantidad','Medida','Valor COP','Costo por medida','Cantidad que puedes usar','Unidad base','Costo por unidad útil'],...entries.flatMap(x=>(x.goods||[]).map(l=>[stamp(x),x.id,x.vendor,l.name,l.qty,measureLabel(l),l.value,l.value/l.qty,l.received,base(l.unit),l.received?l.value/l.received:null]))],
 Personal:[['Fecha','Movimiento','Trabajador o beneficiario','Concepto','Ganado por el personal','Pagos a personal sin registrar','Pagos al personal','Adelantos','Consumos descontados','Medio'],...entries.filter(x=>['labor','pay','advance','staffUse'].includes(bucket(x))).map(x=>[stamp(x),x.id,x.vendor,movementName(x),bucket(x)==='labor'?x.value:0,manualWage(x)?x.value:0,bucket(x)==='pay'?x.value:0,bucket(x)==='advance'?x.value:0,x.deduction||x.recovered||0,x.method])],
}
 sheets['Ganancia por producto']=profitSheet(productProfit(entries))
 return packSheets(sheets)
}
export function packSheets(sheets){
 const files={},names=Object.keys(sheets),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',rels='http://schemas.openxmlformats.org/package/2006/relationships',mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const put=(f,s)=>files[f]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s)
 const each=fn=>names.map((n,i)=>fn(i+1,n)).join('')
 put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/>'+each(i=>'<Override PartName="/xl/worksheets/sheet'+i+'.xml" ContentType="'+mime+'worksheet+xml"/>')+'</Types>')
 put('_rels/.rels','<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>')
 put('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+each((i,n)=>'<sheet name="'+n+'" sheetId="'+i+'" r:id="rId'+i+'"/>')+'</sheets></workbook>')
 put('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+rels+'">'+each(i=>'<Relationship Id="rId'+i+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+i+'.xml"/>')+'</Relationships>')
 names.forEach((n,i)=>{
 let rows=sheets[n]
 put('xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>'+rows[0].map((_,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+Math.min(76,Math.max(15,...rows.slice(0,200).map(r=>String(r[j]??'').length+5)))+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.map((r,k)=>'<row r="'+(k+1)+'">'+r.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(k+1)+'" '+(typeof v==='number'?'t="n"><v>'+v+'</v>':'t="inlineStr"><is><t>'+escape(v)+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData>'+(i?'<autoFilter ref="A1:'+String.fromCharCode(64+rows[0].length)+rows.length+'"/>':'')+'</worksheet>')
 })
 return zipSync(files)
}
export function exportBook(...args){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([workbook(...args)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
 a.download='Finanzas-'+args[1]+'-'+args[2]+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
