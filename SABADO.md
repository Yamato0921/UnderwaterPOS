# Underwater POS · Sábado 19 de diciembre

## Antes de abrir

1. Enciende el PC de caja, mantenlo conectado a corriente y evita que se suspenda durante el servicio. Actualiza las pestañas antiguas.
2. Abre **Abrir ENSAYO.cmd**. Confirma el aviso amarillo **ENSAYO**. Usa las mismas cuentas que tenías al preparar la copia. Los cambios posteriores de contraseña y catálogo son independientes en cada base.
3. En Caja, abre con $30.000 de prueba. Desde otro navegador o un celular autorizado, entra como mesera, abre Mesa 1 y pide dos granizados de mango de 8 oz. Pulsa **Enviar a preparar**. Comprueba que llega a Mesas en el PC. Corrige una unidad, revisa el Historial de actividad y cobra la restante por Nequi, sin propina. Verifica que la mesa se libere. Cierra con los mismos $30.000 en efectivo. La diferencia debe ser cero.
4. Prueba también repetir ronda, cobrar una parte, salir y volver a entrar y terminar de cobrar. Si se interrumpe la conexión, revisa la mesa y el historial antes de repetir un cobro.

## Celulares

Usa una red privada del negocio que permita comunicación entre el PC y los celulares. Evita el Wi-Fi de clientes, una VPN y la exposición a Internet. El PC y los celulares necesitan comunicarse aunque el PC esté conectado por cable.

1. En el PC abre **Celulares ENSAYO.cmd**. Mantén la ventana abierta. Mostrará la dirección HTTPS exacta y la huella del certificado. El acceso solo admite cuentas de mesero. En Windows, limita cualquier permiso de entrada a la red privada y la subred del local. Si la red está marcada como pública, verifica primero que sea de confianza. No desactives el firewall.
2. Con autorización de quien administra el celular, transfiere por cable únicamente **Underwater.crt** desde la ruta indicada. El archivo servidor.pfx es privado y debe quedarse en el PC. Verifica la huella con la del PC antes de confiar en la autoridad local. No instales certificados de origen desconocido ni pases por alto advertencias del navegador.
3. Usa la gestión de certificados del dispositivo para instalar la autoridad local. En iPhone también hace falta activar la confianza en el certificado raíz. Si el equipo no lo permite, usa el PC. Retira la confianza cuando termine el piloto. La clave de la autoridad se descarta al crear el certificado del servidor. La vigencia del servidor es de 179 días.
4. Abre la dirección impresa en la ventana de ensayo (puerto 3444). Comprueba el aviso amarillo y completa la prueba. Si cambia la IP privada del PC se genera otro certificado. Conviene reservar la IP en el router.
5. Cierra la ventana de ensayo con Ctrl+C. Abre **Celulares CAJA.cmd** para el servicio (puerto 3443). Verifica que cada mesero vea **CAJA REAL** y su nombre. Usa una cuenta por persona. El cobro se hace en el PC.

Si no funciona la red, registra pedidos y cobros desde el PC. Si falla el PC, anota en papel mesa, hora, productos, valor, método y pagos recibidos. Contrasta los registros antes de ingresarlos para evitar duplicados.

## Servicio y cierre

- Abre **Abrir POS.cmd** y confirma **CAJA REAL**. Revisa precios, productos disponibles y accesos en Mi cuenta → Equipo y permisos. Cada usuario puede cambiar su clave desde Mi perfil. Abre Caja con el efectivo que hayas contado. Haz los cambios definitivos en esta caja. El ensayo nunca se traspasa automáticamente.
- Quedaron 21 productos con precio. Hay 20 sin costo calculable y el control de existencias está desactivado. Contrasta costos y cantidades reales antes de usar los informes de ganancia o confiar en alertas de inventario.
- Revisa pedidos y pagos pendientes, propinas, jornadas y **Mi cuenta → Historial de actividad → Productos retirados en el último turno**. Cuenta el efectivo y cierra caja. Si falla el respaldo, usa **Respaldar caja.cmd** sin repetir el cierre. Cierra las sesiones y la ventana móvil.
- Copia el respaldo verificado más reciente de **backups/caja** a otro almacenamiento privado. Protege los archivos porque incluyen datos del negocio y cuentas. No sobrescribas una base en uso.

## Separación de datos

| Uso | Archivo | Acceso desde este PC |
| --- | --- | --- |
| Caja real | data/caja.sqlite | http://127.0.0.1:3000/ |
| Ensayo | data/ensayo.sqlite | http://127.0.0.1:3010/ |
| Historial previo | data/pos.sqlite | Conservado sin cerrar los pedidos |
| Archivo verificado previo | backups/antes-beta-20261218.sqlite | Sin sesiones abiertas |

El historial previo contiene un turno abierto. Si algún pedido anterior corresponde a una venta real, concílialo por separado. No se incluyó en los saldos nuevos.
