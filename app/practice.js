// Only fictional snapshots and local steps. No POS state, credentials or event handlers.
const choose=(prompt,choices,answer,hint,receipt)=>({prompt,choices,answer,hint,receipt})
const enter=(prompt,answer,hint,receipt)=>({prompt,answer,hint,receipt})
const order='Mesa 3 · 2 cervezas × $6.000 + 1 michelada × $8.000'
const serve=[
 choose('Se sientan en la mesa 3. Abre su pedido.',['Mesa 1','Mesa 3','Para llevar'],'Mesa 3','Revisa el número de mesa.','Salón · 3 mesas libres'),
 choose('Piden dos cervezas y una michelada. Agrega la primera cerveza.',['Michelada · $8.000','Cerveza · $6.000'],'Cerveza · $6.000','Elige primero la cerveza.','Mesa 3 · Pedido vacío'),
 choose('Añade otra unidad de la misma bebida.',['−','Borrar','+'],'+','Usa el botón + para aumentar la cantidad.','Mesa 3 · 1 cerveza · $6.000'),
 choose('Agrega la michelada.',['Michelada · $8.000','Cerveza · $6.000'],'Michelada · $8.000','Ya tienes las dos cervezas.','Mesa 3 · 2 cervezas · $12.000')
]
const due=order+' · Total $20.000'
const payment=[
 choose('El cliente quiere pagar toda la cuenta.',['Dividir cuenta','Cobrar todo','Combinar pagos'],'Cobrar todo','Es un solo pago por el total.',due),
 choose('El cliente prefiere pagar sin propina.',['10 %','20 %','Sin propina'],'Sin propina','La propina es voluntaria.',due),
 choose('Te entrega un billete de $50.000. Elige la forma de pago.',['Nequi','Efectivo','Tarjeta'],'Efectivo','Los billetes son efectivo.',due),
 enter('Escribe el efectivo recibido en pesos.',50000,'Escribe el valor del billete, no el total de la cuenta.',due),
 enter('¿Cuánto cambio debes entregar?',30000,'Resta el valor del pedido al efectivo recibido.','Recibido $50.000 · Venta $20.000'),
 choose('Entrega el cambio y registra el cobro.',['Confirmar pago','Combinar pagos'],'Confirmar pago','Ya recibiste todo el dinero.','Cambio $30.000 · Por cobrar $20.000')
]
const exercises=[
 ['sale','Tu primera venta',[...serve,...payment],'Venta simulada por $20.000. Entregaste $30.000 de cambio.'],
 ['mix','Combinar pagos',[
  choose('Una persona pagará con efectivo y Nequi.',['Dividir cuenta','Combinar pagos'],'Combinar pagos','Una persona usará dos formas de pago.',due),
  enter('Recibes $8.000 en efectivo. Registra esa parte.',8000,'Solo anota lo que recibiste en billetes.',due),
  enter('¿Cuánto falta recibir por Nequi?',12000,'Descuenta el efectivo del total.','Total $20.000 · Efectivo $8.000'),
  choose('Te muestran una captura de la transferencia. ¿Qué haces?',['Confirmar pago','Verificar en Nequi'],'Verificar en Nequi','Comprueba el ingreso en la cuenta del negocio.','Efectivo $8.000 · Nequi $12.000'),
  choose('Ya verificaste que llegó el dinero.',['Confirmar pago','Pedir otro pago'],'Confirmar pago','Ya tienes el pago completo.','Nequi verificado · Falta $0')
 ],'Combinaste $8.000 en efectivo y $12.000 por Nequi.'],
 ['split','Dividir una cuenta',[
  choose('Dos personas quieren pagar por partes iguales.',['Dividir cuenta','Combinar pagos'],'Dividir cuenta','Divide el consumo entre las dos personas.',due),
  choose('Elige cómo repartir el consumo.',['Productos','Partes iguales','Valor'],'Partes iguales','Ambas personas pagarán lo mismo.',due),
  enter('¿Cuántas personas faltan por pagar?',2,'Todavía no ha pagado ninguna de las dos.',due),
  enter('¿Cuánto paga cada persona sin propina?',10000,'Divide $20.000 entre dos.',due),
  choose('Ya recibiste la primera parte.',['Cobrar todo','Confirmar pago'],'Confirmar pago','Registra solo el dinero recibido.','Primer pago $10.000 · Quedarán $10.000'),
  choose('La segunda persona entrega los $10.000 restantes.',['Cobrar saldo','Repetir ronda'],'Cobrar saldo','El primer pago ya quedó descontado.','Mesa 3 · Saldo $10.000'),
  choose('Revisa el saldo final y termina.',['Confirmar pago','Dividir cuenta'],'Confirmar pago','Ahora sí recibiste todo.','Segundo pago $10.000 · Quedarán $0')
 ],'Dos pagos de $10.000. El saldo de la mesa quedó en cero.'],
 ['round','Repetir una ronda',[
  choose('La mesa pide otra ronda igual.',['Nueva ronda','Repetir ronda'],'Repetir ronda','Copia el pedido sin volver a elegir los productos.',due),
  enter('Quieren las mismas bebidas. ¿Cuántas cervezas debes dejar en la copia?',2,'La ronda original tenía dos cervezas.',order),
  choose('Comprueba la copia antes de agregarla.',['Agregar ronda','Cobrar todo'],'Agregar ronda','El pedido todavía continúa.','Ronda 2 · 2 cervezas y 1 michelada · $20.000'),
  enter('¿Cuánto suman las dos rondas?',40000,'Suma los dos consumos.','Ronda 1 · $20.000 / Ronda 2 · $20.000')
 ],'Agregaste una segunda ronda. Total de la mesa $40.000.'],
 ['correct','Corregir un pedido',[
  choose('La michelada se agregó por error. Elige el producto que vas a retirar.',['Cerveza','Michelada'],'Michelada','Las dos cervezas sí son correctas.',due),
  choose('Retira únicamente la michelada.',['Vaciar pedido','Borrar'],'Borrar','Vaciar quitaría todos los productos.','Michelada · 1 unidad · $8.000'),
  choose('Revisa el cambio. El motivo es opcional.',['Confirmar retiro','Volver'],'Confirmar retiro','Comprueba que solo se retire la michelada.','Se retira 1 michelada · Quedan 2 cervezas'),
  enter('¿Cuánto queda por cobrar?',12000,'Multiplica la cantidad por el precio unitario.','Mesa 3 · 2 cervezas × $6.000')
 ],'Retiraste la michelada y conservaste las dos cervezas.'],
 ['cash','Abrir y cerrar caja',[
  choose('Inicia el turno con $30.000 para dar cambio.',['Cerrar caja','Abrir caja'],'Abrir caja','Empieza abriendo el turno.','Caja cerrada'),
  enter('Anota el efectivo inicial.',30000,'Cuenta solo los billetes y monedas iniciales.','Billetes · $20.000 + $10.000'),
  choose('Termina el turno. No hay pedidos ni jornadas pendientes.',['Cerrar caja','Abrir caja'],'Cerrar caja','Revisa el efectivo antes de confirmar.','Inicial $30.000 · Ventas en efectivo $20.000 · Nequi $8.000'),
  enter('Cuenta el efectivo del cajón y escribe el resultado.',50000,'Suma los billetes del cajón. Nequi no entra en efectivo.','Cajón · 2 billetes de $20.000 y 1 de $10.000'),
  enter('¿Qué diferencia hay entre lo esperado y lo contado?',0,'Si ambas cantidades coinciden, escribe 0.','Esperado $50.000 · Contado $50.000'),
  choose('Todo coincide. Confirma el cierre.',['Abrir caja','Confirmar cierre'],'Confirmar cierre','El turno ya terminó.','Diferencia $0')
 ],'Cerraste con $50.000 en efectivo y sin diferencias.']
]
export function drills(role){
 return exercises.filter(([id])=>role==='admin'||(id!=='cash'&&(role==='cajero'||['sale','round','correct'].includes(id)))).map(([id,title,steps,result])=>{
  if(role==='mesero'&&id==='sale')return {id,title:'Tu primer pedido',steps:[...serve,choose('El cliente pide ver la cuenta antes de pagar.',['Vaciar pedido','Precuenta'],'Precuenta','Muestra el detalle del pedido.',due)],result:'Pedido preparado. La precuenta muestra $20.000 y el cajero recibe el pago.'}
  return {id,title,steps,result}
 })
}
export function correct(step,value){
 return step.choices?step.answer===value:/^\d+$/.test(String(value).trim())&&Number(value)===step.answer
}
