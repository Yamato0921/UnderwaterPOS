// Destinations open a screen. Guides never submit a form.
export const guides=[
 ['sale',0,'Tomar un pedido','vender venta realizar cerveza agregar añadir productos cliente mostrador','En Mesas elige una mesa, Mostrador o Para llevar.','En Venta busca el producto y pulsa su tarjeta. Si pide sabor o extras, elígelos y pulsa Agregar.','Revisa la cantidad y el total en Pedido actual. En el celular pulsa Ver pedido.'],
 ['tables',1,'Abrir y gestionar mesas','abrir cambiar administrar cuenta mover trasladar reservar ocupada','Busca por nombre o filtra por zona y estado.','Pulsa Abrir para tomar el pedido o Gestionar para revisar personas, reservas y cambios de mesa.','Comprueba el nombre de la mesa en Venta antes de agregar productos.'],
 ['round',1,'Repetir una ronda','rondas otra vez repetir tragos bebidas','Entra al pedido de la mesa. En el celular pulsa Ver pedido.','Abre la ronda que quieres copiar y pulsa Repetir ronda.','Ajusta las cantidades y confirma. Revisa el número de la nueva ronda.'],
 ['remove',1,'Corregir o borrar un producto','borro borrar quitar retirar eliminar cerveza equivocado error pedido corregir cantidad','Abre el pedido y busca el producto en su ronda.','Usa − para bajar la cantidad o Borrar para retirar el producto completo.','Revisa lo que vas a retirar, escribe el motivo si lo deseas y confirma. Queda en el historial. Si está parcialmente pagado, consulta con caja.'],
 ['kitchen',1,'Enviar a cocina o barra','preparar pedido comanda cocina barra entrega servido','Abre el pedido, revisa la mesa y pulsa Enviar a preparar.','En Mesas abre Cocina y barra. En el celular elige esa sección en Ver.','Actualiza el estado al preparar y entregar.'],
 ['bill',1,'Mostrar la precuenta','recibo imprimir cuenta cliente pdf antes cobrar','Abre una mesa con productos y entra al pedido.','Pulsa Precuenta y verifica el detalle con el cliente.','Puedes compartir el detalle o imprimirlo desde las opciones disponibles. La precuenta no registra un pago.'],
 ['pay',0,'Cobrar una venta','pago pagar cobrar efectivo cambio vueltas nequi tarjeta registrar venta','Abre el pedido y revisa el saldo. La caja debe estar abierta.','Pulsa Cobrar todo o Cobrar saldo y revisa la propina con el cliente.','Selecciona la forma de pago. En efectivo escribe cuánto recibiste y revisa el cambio. Verifica cada pago electrónico antes de confirmar.'],
 ['split',1,'Dividir una cuenta o cobrar rondas','separar pagan juntos dividir ronda 2 pagar varias partes iguales por persona','En el pedido pulsa Dividir cuenta. Elige productos, partes iguales o un valor.','Para cobrar rondas completas marca Seleccionar en cada ronda y pulsa Pagar.','Verifica lo que quedará pendiente y confirma solo el pago recibido.'],
 ['mix',0,'Combinar formas de pago','mixto efectivo transferencia nequi tarjeta mitad dos pagos','En el pedido pulsa Combinar pagos.','Escribe cuánto se recibió por cada medio. Usa Resto para completar lo que falta.','Revisa que no falte ni sobre dinero. Comprueba las transferencias y confirma el pago.'],
 ['tips',0,'Registrar una propina','propinas porcentaje servicio 10 20 voluntaria','En el cobro pregunta al cliente si quiere dejar propina.','Elige el porcentaje, Otro valor o Sin propina. Revisa a quién se asigna y cómo se paga.','Confirma la aceptación del cliente y revisa el total antes de cobrar.'],
 ['cash',2,'Abrir y cerrar caja','inicio turno cierre abrir dinero base efectivo cuadre arqueo diferencia','Pulsa Abrir caja e indica el efectivo inicial. Marca al personal del turno y confirma.','Antes del cierre termina los pedidos y las jornadas del equipo.','Pulsa Cerrar caja. Cuenta el efectivo real, escríbelo y revisa cualquier diferencia antes de confirmar.'],
 ['product',4,'Crear productos y cambiar precios','editar cambiar precio cuesta cerveza catálogo nuevo producto foto ocultar','Pulsa Nuevo producto o busca y abre uno existente.','Escribe el nombre, el precio por unidad y la categoría. La foto es opcional.','Para llevar cantidades abre Inventario. Para terminar pulsa Guardar producto.'],
 ['recipe',4,'Crear una receta','costos ingrediente insumo receta calcular desperdicio porciones','En Ingredientes y materiales registra lo que compras, con cantidades y costos.','En Recetas elige el producto y pulsa Crear receta. Añade los ingredientes y empaques de la preparación completa.','Indica cuántas porciones salen, revisa el costo por unidad y guarda.'],
 ['stock',4,'Consultar el inventario','stock existencias inventario disponible agotado reserva unidades','Abre Inventario y busca el artículo.','En inventario incluye lo apartado en pedidos. Disponible indica cuánto te queda para vender.','Filtra por Agotados para ver qué reponer. Registra las compras en Gastos y compras.'],
 ['profit',5,'Ver cuánto gané ayer','ganancia gane ayer hoy utilidad ventas reporte finanzas margen rentabilidad','Selecciona Ayer o el período que quieras. Revisa si agrupas por jornada o fecha calendario.','Consulta ¿Cuánto gané? y revisa si faltan costos o turnos por cerrar.','Abre ¿Cuánto gano por producto? para ver el detalle. El efectivo en caja corresponde al turno actual.'],
 ['expense',6,'Registrar gastos y compras','gastos comprar proveedor factura entrada reponer inventario','Pulsa Nuevo gasto para servicios o arriendo. Usa Registrar compra para sumar inventario.','Revisa fecha, forma de pago y valores. En una compra indica cantidad y medida.','Verifica el total antes de guardar. Para corregir, abre el registro y revisa el motivo y los cambios.'],
 ['staff',7,'Registrar y pagar empleados','mesero trabajador sueldo pago pagar pago nómina liquidar empleado adelantos personal','Usa Nuevo trabajador para guardar nombre, cargo y forma de pago.','En Turnos revisa la asistencia. En Calcular pagos elige al trabajador y verifica el saldo y los adelantos.','Registra solo lo que entregaste y revisa el comprobante. El acceso al sistema se invita por separado.'],
 ['void',3,'Anular una venta','error cancelar anular venta recibo devolución historial corregir','Busca el recibo en Historial y verifica la venta.','Si sigue en el turno abierto y es posible anularla, pulsa Anular venta.','Revisa el dinero a devolver y los productos. Escribe el motivo antes de confirmar.'],
 ['invite',-1,'Invitar a un empleado','usuario acceso mesero cajero correo qr permisos equipo invitar','En Mi cuenta abre Equipo y permisos.','Escribe el correo o ID de la persona y elige su cargo. También puedes generar una invitación QR.','Pide a la persona que acepte desde su cuenta. Cada integrante debe usar su propio acceso.']
].map(([id,tab,title,words,...steps])=>({id,tab,title,words,steps}))
export const destinations=['Venta','Mesas','Caja','Historial','Productos','Finanzas','Gastos y compras','Personal']

const service=['tables','sale','round','remove','kitchen','bill']
const payment=['pay','split','mix','tips']
export function forRole(role,kind=0){
 const ids=role==='admin'?['cash','product','stock','recipe','profit','expense','staff','invite','void',...service,...payment]:
 role==='cajero'?[...payment,...service]:service
 return ids.filter(id=>kind<2||id!=='kitchen').map(id=>guides.find(g=>g.id===id))
}
export const paths={
 mesero:['Atiende tu primera mesa','tables','sale','kitchen','round','remove','bill'],
 cajero:['Aprende a cobrar','bill','pay','tips','split','mix'],
 admin:['Pon tu negocio en marcha','product','invite','cash','sale','pay','stock','expense','profit','staff']
}

const common=new Set('como que puedo desde hacer una uno los las por del se para por donde le al el la de quiero mi me mis un en con a y'.split(' '))
const words=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>1&&!common.has(w))
const roots={quito:'quitar',elimino:'eliminar',borro:'borrar',anulo:'anular',cambio:'cambiar',modifico:'editar',abro:'abrir',cierro:'cerrar',pague:'pagar',pago:'pagar',cobro:'cobrar',registro:'registrar',divido:'dividir',repito:'repetir',agrego:'agregar',vendi:'ventas',gane:'ganancia',empleados:'empleado',cervezas:'cerveza'}
function match(a,b){
 a=roots[a]||a;b=roots[b]||b
 if(a===b)return 5
 if(a.length>=3&&b.startsWith(a))return 3
 if(a.length<5||Math.abs(a.length-b.length)>1)return 0
 let i=0,j=0,edits=0
 while(i<a.length&&j<b.length){
  if(a[i]===b[j]){i++;j++;continue}
  if(++edits>1)return 0
  if(a.length>=b.length)i++
  if(b.length>=a.length)j++
 }
 return edits+a.length-i+b.length-j<=1?2:0
}
export function searchGuides(list,query){
 const tokens=words(query)
 if(!tokens.length)return list
 return list.map(g=>{
  const title=words(g.title),tags=words(g.words)
  const score=tokens.reduce((sum,t)=>sum+Math.max(0,...title.map(w=>match(t,w)*2),...tags.map(w=>match(t,w))),0)
  return {g,score}
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).map(r=>r.g)
}
