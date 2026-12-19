# Underwater POS · Ventas y costos

En celulares, **Venta** y **Mesas** quedan a mano. Administración también tiene **Caja** y **Más**. En **Más** encontrarás Historial, Productos, Finanzas, Gastos y compras y Personal. Desde **Mi cuenta** puedes volver a tus negocios o salir.

En **Finanzas** las ventas, los gastos y la ganancia estimada corresponden a las fechas elegidas. La tarjeta de caja muestra el efectivo esperado para el turno abierto, incluso al consultar fechas anteriores. Para revisar el efectivo contado al final de otro turno, consulta su cierre en **Historial**.

Consulta [Cómo activar Google, Gmail e invitaciones QR](GOOGLE.md).

**PC de Underwater ya configurado**. Sigue [la guía de la beta](SABADO.md). Abre **Abrir ENSAYO.cmd** para practicar o **Abrir POS.cmd** para vender. Conserva el archivo .env actual. Las instrucciones de instalación que siguen son para una instalación nueva.

Versión independiente 1.0.0 para un servidor con Node.js 24. Incluye la aplicación compilada y su fuente. La instalación crea una base SQLite vacía de movimientos con el catálogo inicial de Underwater. Para trasladar el historial, lee la sección de migración antes de registrar ventas.

## Ayuda y capacitación

Pulsa **Ayuda** junto al título de cada sección o usa **F1** en el PC. En celulares busca el signo de interrogación. Puedes cerrar una guía con la X o con Escape. El botón de información junto a un campo muestra un ejemplo sin borrar lo que estabas escribiendo.

- **Recorrido** resalta los controles reales del negocio. Puedes continuar más tarde o volver al inicio desde **Preferencias**.
- **Prepara tu negocio** aparece para administración. El avance depende de los datos del negocio y de los pasos que decidas omitir. Las acciones que abras desde esta lista corresponden al negocio en el que estás trabajando.
- **Guías rápidas** permite buscar por temas o preguntas. Por ejemplo, escribe «¿Cómo borro una cerveza?». El buscador trabaja dentro del POS. Las guías están organizadas según tu cargo.
- **Modo de práctica** usa pedidos y cantidades inventadas. Puedes equivocarte y volver a intentar cada paso. Solo se guarda el avance del ejercicio. Administración tiene seis ejercicios, caja tiene cinco y servicio tiene tres.
- **Preferencias** permite ocultar las explicaciones o desactivar las ayudas automáticas. El centro de ayuda sigue disponible. El avance y las preferencias se guardan por usuario y negocio. Caja y ensayo usan bases separadas.

Si no puedes cerrar la caja, revisa la lista de cuentas y turnos abiertos. Pulsa el nombre de la mesa o del trabajador para resolver el pendiente. Después vuelve a Caja y revisa el efectivo antes de cerrar.

## 1. Probar en tu computador

Instala Node.js 24 con npm (probado en 24.24.0, usa al menos 24.14 dentro de la rama 24). Descomprime todo el ZIP en una carpeta privada con permiso de escritura. Abre una terminal en UnderwaterPOS, donde está package.json. No abras index.html directamente. En Windows PowerShell ejecuta lo siguiente.

```powershell
node -v
Copy-Item .env.example .env
npm.cmd run migrate
npm.cmd run admin -- rober
npm.cmd start
```

En Linux o macOS usa lo siguiente.

```sh
node -v
cp .env.example .env
npm run migrate
npm run admin -- rober
npm start
```

Copia la clave aleatoria que muestra el comando de administración y guárdala en un gestor. Abre http://127.0.0.1:3000 en ese computador. Usa exactamente esa dirección. Selecciona Mi perfil para cambiar tu contraseña. El cambio cierra tus sesiones. Cada empleado puede registrarse y recibir una invitación desde Equipo y permisos. Para detener el servidor usa Ctrl+C. Para volver a abrirlo basta npm start. Si olvidas la clave, con acceso administrativo al servidor y la misma base ejecuta `npm run admin -- rober --reset`. Protege el acceso a la terminal.

En una instalación nueva, instala las dependencias con npm ci antes de ejecutar los comandos de Node. El arranque usa public/pos.js y public/pos.css incluidos. Para recompilar o ejecutar todas las pruebas, desde la raíz y con acceso a npm, ejecuta lo siguiente.

```sh
npm ci --no-audit --no-fund
npm run build
npm test
```

En PowerShell puedes sustituir npm por npm.cmd. Recompila tras modificar app/. Reinicia el servidor tras cambiar código o configuración. Las pruebas emplean datos sintéticos y una base temporal.

### Venta, extras y precuenta

En **Venta**, toca la estrella para guardar un favorito en el navegador actual. **Más vendidos** ordena los productos por unidades vendidas con el historial disponible, excluyendo anulaciones. La barra superior muestra los pedidos abiertos. **Repetir ronda** deja elegir cuántas unidades de cada línea pendiente agregar.

En **Productos**, crea o abre un producto. Completa el nombre, el precio y la categoría. Puedes añadir una foto. Abre **Extras del producto** para elegir qué productos o recetas se pueden añadir. Para registrar costos o ingredientes, abre **Costos y receta**. Si quieres controlar las cantidades, abre **Inventario**. Por ejemplo, crea una porción de queso con su costo y precio y luego vincúlala a la hamburguesa. Cada opción se cobra una vez por unidad personalizada. Los ingredientes de una receta se descuentan al vender. Las observaciones son instrucciones de preparación y no cambian el inventario.

En el pedido usa **Editar** para personalizar una o varias unidades. **Precuenta** genera una vista para imprimir o guardar como PDF sin registrar el cobro. Si pasas al cobro desde esa vista, se conserva el descuento y se solicita confirmar cualquier propina. En efectivo los billetes se suman con cada pulsación. **Monto exacto** sustituye la cifra por el efectivo pendiente y **Limpiar** la borra.

### Mesas, pagos y propinas

En **Mesas** puedes filtrar por zona o estado. Usa **Gestionar** para asignar personal, número de personas o una reserva con nota. Administración puede crear, ordenar, renombrar y retirar mesas libres. En **Mover o unir**, indica las cantidades y el destino. Si ya tiene productos se unen los pedidos. Termina los pagos parciales antes de mover una cuenta. Usa **Actualizar** para ver cambios guardados desde otros puestos.

En **Venta → Dividir cuenta**, elige productos, partes iguales o un valor en pesos. Cada cobro admite el nombre de la persona o grupo y su propia propina. En partes iguales el sistema reparte los pesos sobrantes entre los primeros pagos. Usa **Cobrar saldo** para el último. El valor se asigna siguiendo el orden de los productos. Si se fracciona una unidad, su costo se prorratea y la unidad se descuenta del inventario al terminar de pagarla. Mientras tanto queda reservada y se bloquea la edición del pedido. Si necesitas deshacer pagos de una cuenta abierta con productos fraccionados, empieza por el último.

La propina inicia en cero y se calcula sobre el consumo con descuento. Antes de cobrar confirma la aceptación. En **Combinar pagos** selecciona un medio que cubra la propina completa. Las propinas se registran por separado de las ventas. En **Personal → Repartir propinas**, elige el fondo común o un saldo individual y registra cómo lo entregaste. La opción de entrega directa solo registra propinas ajenas a la cuenta. Una propina de caja aumenta el efectivo esperado al cobrarla y lo reduce al repartirla desde caja.

### Rondas de una misma cuenta

En **Venta**, el primer producto abre la ronda 1. Pulsa **Nueva ronda** y elige el primer producto para guardarla. La hora corresponde a ese primer registro. **Agregar** dirige los siguientes productos a una ronda pendiente. **Repetir ronda** copia sabores, observaciones y extras con precios actuales. Puedes ajustar cantidades antes de confirmar. Los pedidos antiguos sin separación se muestran como ronda 1.

Con caja abierta, pulsa **Pagar ronda** o marca varias casillas y usa el botón de pago al pie. Verifica los números, el valor y el saldo antes de confirmar. Cada cobro admite propina y varias formas de pago. Las rondas pagadas quedan disponibles para consulta, impresión y repetición mientras la cuenta esté abierta. Si quedan productos compartidos por valor, termina de cobrarlos antes de editar. Al saldar la cuenta, los comprobantes quedan en Historial. Si se unen mesas, las rondas trasladadas se agregan después de las del destino.

### Cocina, barra y control del servicio

En **Venta → Enviar a preparar** se envían las unidades pendientes. Hazlo antes de cobrar lo que deba prepararse. Los granizados, las cervezas y las categorías de bebidas van a Barra por defecto. En **Productos → Área de preparación** puedes elegir Cocina o Barra para cada producto. Los extras y notas viajan con el producto principal.

En **Mesas → Cocina y barra**, filtra por área y pulsa Preparar, Marcar listo y Entregar. El tablero consulta cambios cada cinco segundos. La entrega queda visible en el resumen durante una hora. Puedes usar otra pestaña del mismo equipo. El servidor local no admite conexiones desde otros dispositivos con la configuración predeterminada.

En **Mesas → Promociones**, administración puede activar o desactivar descuentos porcentuales, 2 × 1, combos de dos productos y descuentos de cliente frecuente con referencia manual. El horario diario usa la hora colombiana y puede cruzar medianoche. Se elige una promoción por cobro en la precuenta o al pagar. Para 2 × 1 y combos selecciona unidades completas en el mismo pago. Los extras mantienen su precio. Las cortesías de productos concretos se hacen desde **Dividir cuenta → Productos**. Las cortesías descuentan inventario y registran el costo.

Meseros, cajeros y administradores pueden retirar productos pendientes de pago, incluso si ya se enviaron o entregaron. Se pide confirmación sin PIN y el motivo es opcional. Las unidades pagadas quedan protegidas. Las cortesías y los descuentos manuales requieren administración y motivo.

En **Mesas → Actividad** se consultan los cambios por mesa, usuario y hora. Se muestra un aviso para revisar pedidos abiertos desde hace 90 minutos. El aviso no cierra la mesa.

En **Mi cuenta → Historial de actividad → Productos retirados en el último turno**, administración puede revisar productos, cantidades, ronda, mesa, valor y motivo cuando se haya escrito. El valor retirado incluye sustituciones y por sí solo no indica una pérdida de caja. Para consultar otros movimientos, quita los filtros. El informe distingue la cuenta que hizo el cambio del personal asignado a la mesa. Usa una cuenta por persona para identificar a cada integrante del equipo. Los registros anteriores pueden carecer del rol, navegador y sistema operativo.

**Mesas → Servicio** agrupa las cuentas terminadas por la fecha calendario colombiana del último pago. Mostrador y Para llevar se excluyen. Los promedios de personas y duración utilizan únicamente las cuentas con esos datos. Los indicadores de pedidos abiertos y saldo pendiente corresponden al momento actual.

### Inventario por medidas y presentaciones

En **Gastos y compras → Registrar compra**, elige el artículo o crea el ingrediente o material. Selecciona la medida y la presentación, escribe el contenido de cada envase, cuántos compraste y el valor total de la línea. Por ejemplo, 3 botellas de 750 ml por $45.000 ingresan 2.250 ml a $20 por ml antes de descontar el desperdicio. Para reventa por unidad, 2 cajas de 24 ingresan 48 unidades. Si compras parte de un envase, usa **A granel o por unidad** e indica directamente el peso o volumen.

El inventario usa g, ml o ud. Puedes cambiar entre kg y g, o entre L y ml. La presentación se recuerda como sugerencia para la compra siguiente. Cada factura conserva su contenido original. El costo promedio pondera las existencias previas y la entrada útil después del desperdicio.

En **Productos → Inventario**, filtra por peso, volumen, unidades o artículos en pedidos. **En inventario** incluye lo reservado para pedidos abiertos. **Disponible** indica cuánto queda para vender. La equivalencia en envases usa la presentación configurada y el desperdicio actual. Es una estimación de cantidad, sin seguimiento individual de envases abiertos o cerrados. Para ver el consumo de los ingredientes de una preparación, configura su receta.

Al editar una ficha, la calculadora cambia la cantidad del lote que sirve para calcular el costo. **Usar como cantidad en inventario** sustituye el saldo de la ficha al guardar. Para sumar una compra y registrar su valor, usa **Registrar compra**.

### Recetas y costos por producto

En **Productos → Recetas** abre un producto y elige **Crear receta**. Puedes crear ingredientes y materiales desde el formulario o usar existencias de **Ingredientes y materiales**. Incluye los empaques como ingredientes en unidades. Registra las cantidades del lote completo, los otros costos de ese lote y cuántas porciones produce. Si solo controlas los ingredientes, deja vacío el límite de porciones en inventario.

Para otro tamaño, usa **Copiar receta de otro producto**. Un factor de 200 % duplica pesos y volúmenes. Mantiene las cantidades en unidades, el rendimiento y los otros costos. Ajusta las líneas que cambien, por ejemplo, el vaso del nuevo tamaño. La copia es independiente de la receta original.

El costo por porción incluye ingredientes y materiales, desperdicio y costos adicionales de las preparaciones. Las compras actualizan los costos de las próximas ventas. Las ventas registradas conservan el costo al cobrar. Abre una receta y cambia **Porciones** para simular cantidades y faltantes sin registrar ventas. Las existencias disponibles excluyen reservas de pedidos abiertos. Si faltan controles de inventario, la capacidad es solo un límite según los ingredientes y materiales controlados.

**Simular un granizado** usa datos ficticios y no escribe en el inventario ni en el catálogo.

### Ganancia por producto

En **Productos → Ganancia por producto → Ventas anteriores** se agrupan los cobros válidos por producto. Para elegir fechas o una jornada, usa **Finanzas → ¿Cuánto gano por producto?**. Despliega una fila para revisar sus descuentos, la ganancia por unidad y los recibos de origen. El archivo de Finanzas incluye una hoja de ganancia por producto y **Excel de productos** exporta la selección visible.

La ganancia bruta es la venta neta menos el costo de venta. El margen divide esa ganancia entre la venta neta. No incluye propinas, gastos operativos ni nómina. Las cortesías conservan su costo y cuando el ingreso es cero no hay porcentaje de margen. Se excluyen las ventas anuladas. Los extras se agrupan con el producto principal. Las divisiones por valor cuentan fracciones según la parte del precio cobrada. Los descuentos generales se distribuyen en pesos según el valor de cada línea. Los de promociones se asignan a los productos participantes.

Si un producto tiene líneas sin costo completo, su ganancia queda pendiente. **Simular costos pendientes** aplica el costo faltante por unidad solo a esas líneas. La simulación se descarta al salir y queda fuera del Excel. Para registrar costos confirmados, entra en **Finanzas → Costos de ventas y consumos anteriores**.

En **Catálogo actual**, abre un producto para probar otro precio o costo sin guardarlo. La meta inicial del 35 % es ajustable y sirve de referencia para filtrar y calcular el precio objetivo. La simulación no actualiza precios. Usa **Editar producto** para hacer cambios reales.

### Costos de ventas y consumos anteriores

En **Finanzas → Costos de ventas y consumos anteriores**, administración puede revisar pendientes de todo el negocio, independientemente del filtro de fechas. **Simular con costos de ejemplo** compara la ganancia estimada con valores ficticios sin guardarlos.

Para registrar costos reales, sal de la simulación y escribe el costo faltante por unidad completa. Si hay extras con costo conocido, ingresa solo el valor que falta. El sistema prorratea las fracciones de cuentas divididas. Abre cada producto y desmarca las líneas de otras fechas si cambiaron los costos. Revisa la vista previa, indica la fuente y confirma. En **Historial de costos** puedes deshacer los ajustes en orden inverso. Los cierres originales se conservan. Los cambios afectan a Finanzas y al costo del consumo de personal, sin modificar cobros, sueldos, existencias ni los costos de ventas futuras.

### Revisar los cálculos financieros

En Windows abre **Auditar finanzas.cmd**. También puedes ejecutar `npm.cmd run audit:finance` desde la carpeta del proyecto. La revisión abre SQLite en modo de solo lectura. Reproduce cada cierre antes de aplicar correcciones posteriores y contrasta los valors de venta, medios de pago, efectivo esperado, flujo neto, nómina, consumos y ganancia estimada. Los números precedidos por # identifican movimientos internos.

Las diferencias señalan valors que requieren revisión. Los costos incompletos se muestran por separado. La ganancia solo descuenta costos conocidos y puede estar sobreestimada. Actualizar Productos afecta a los movimientos futuros. Este control no contrasta movimientos con extractos bancarios, conteos físicos ni facturas externas.

## 2. Configurar

Copia .env.example una sola vez. Las variables del proceso tienen prioridad sobre .env. Mantén el archivo privado y fuera de Git. En producción usa tu dominio real.

```dotenv
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
APP_ORIGIN=https://pos.ejemplo.com
DB_PATH=/var/lib/punto/pos.sqlite
SESSION_HOURS=10
```

- HOST define la interfaz de escucha. Usa 127.0.0.1 detrás de un proxy en el mismo equipo. En un contenedor privado usa 0.0.0.0 y limita el acceso al proxy.
- PORT es el puerto interno. APP_ORIGIN es el origen público exacto, con protocolo, sin ruta ni barra final. Se comprueba en cada escritura. En producción debe ser HTTPS. La aplicación se instala en la raíz de su propio dominio o subdominio.
- DB_PATH admite ruta absoluta o relativa al proyecto. La carpeta debe persistir tras cada actualización y permitir que SQLite cree archivos auxiliares. Usa un solo proceso, disco local persistente y una sola instancia. Evita alojamientos estáticos, de solo PHP, discos efímeros y carpetas sincronizadas.
- SESSION_HOURS define la vigencia máxima de la sesión, mayor que 0 y hasta 168 horas. Las cookies de sesión son HttpOnly y SameSite Strict, con Secure bajo HTTPS. Las contraseñas se procesan con scrypt y una sal aleatoria. No se incluye ninguna contraseña predeterminada.

## 3. Desplegar en un VPS Linux

Ejemplo para Debian o Ubuntu con systemd, Node 24 instalado para todo el sistema y Caddy instalado como servicio. Apunta el DNS del subdominio al servidor y permite HTTPS y HTTP para la emisión del certificado. Mantén el puerto interno cerrado al público. Verifica la ruta de Node con `command -v node`. Usa la ruta resultante en el servicio.

1. Sube el ZIP por SFTP a una carpeta privada. Ejecuta desde esa carpeta con privilegios de administración, en una instalación nueva.

```sh
sudo useradd --system --create-home --home-dir /var/lib/punto --shell /usr/sbin/nologin punto
sudo install -d -m 700 -o punto -g punto /var/lib/punto
sudo unzip UnderwaterPOS.zip -d /opt
cd /opt/UnderwaterPOS
sudo cp .env.example .env
sudo chown root:punto .env
sudo chmod 640 .env
sudoedit .env
```

2. Usa la configuración de producción de arriba con tu dominio. Verifica que el usuario punto pueda leer el proyecto. Crea el administrador desde una sesión privada.

```sh
sudo -u punto node --env-file=.env tools/migrate.mjs
sudo -u punto node --env-file=.env tools/admin.mjs rober
```

3. Guarda el siguiente contenido en /etc/systemd/system/punto.service.

```ini
[Unit]
Description=Punto POS
After=network.target
[Service]
User=punto
Group=punto
WorkingDirectory=/opt/UnderwaterPOS
ExecStart=/usr/bin/node --env-file=.env server/main.mjs
Restart=on-failure
RestartSec=5
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
[Install]
WantedBy=multi-user.target
```

4. Añade este bloque a /etc/caddy/Caddyfile, sustituyendo el dominio. Caddy termina HTTPS y reenvía al servidor local. No sirvas la carpeta del proyecto como directorio público.

```
pos.ejemplo.com {
    reverse_proxy 127.0.0.1:3000
}
```

5. Inicia y comprueba ambos servicios.

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now punto
sudo systemctl status punto
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
curl -i http://127.0.0.1:3000/api/me
```

Es normal recibir 401 sin sesión. Abre el dominio HTTPS desde tu PC y celular. Antes de usar datos reales, revisa las pruebas manuales del informe en una base aparte. Si el panel del hosting administra Node, configura las seis variables, el volumen persistente, el comando npm start y una única instancia. Ejecuta los comandos de migración y administrador en su consola con el mismo entorno. No ejecutes la creación de cuenta en cada despliegue.

## 4. Permisos y operación

| Acción | Administrador | Cajero | Mesero |
|---|---|---|---|
| Consultar productos, cambiar de negocio, editar o vaciar pedidos y ver pagos de cuentas abiertas | Sí | Sí | Sí |
| Cobrar, dividir pagos, aplicar descuentos y emitir recibos de ventas | Sí | Sí | No |
| Abrir y cerrar caja, anular ventas, administrar catálogo, personal, compras, historial, finanzas y usuarios | Sí | No | No |

Cada negocio tiene su propio equipo. Una ficha laboral es distinta de una cuenta de acceso. Al ingresar selecciona el negocio. En **Mi cuenta → Equipo y permisos** invita por ID o correo, asigna el cargo o suspende un acceso. Solo el propietario puede nombrar a otros administradores. Los cambios de permisos se aplican en el servidor. Al retirar a una persona se conserva el historial.

En **Mi perfil** consulta tu ID, asocia tu correo y cambia tu clave. Para ingresar usa tu nombre de usuario. Al registrarte no obtienes acceso automático a ningún negocio. Las invitaciones duran siete días. Por ID llegan al panel. Por correo se requiere el mismo correo en el perfil y un código que el administrador debe entregar a su titular por un canal privado. Si el propietario conecta Gmail, el envío es automático. Si el envío falla, el POS muestra el código para compartirlo por privado. El sistema funciona dentro de la instalación local. Las copias de respaldo contienen todos los negocios de la base y se deben proteger.

Revisa los precios iniciales, especialmente cervezas sin precio, los costos y el inventario antes de vender. Las operaciones se guardan en el servidor. Actualizar vuelve a cargar los datos y descarta formularios sin guardar. Si dos dispositivos escriben sobre la misma revisión, se rechaza la segunda escritura. Revisa el pedido actualizado antes de repetirla. Nequi y tarjeta son medios registrados manualmente. Los recibos son de control interno.

## 5. Migrar movimientos desde el sitio anterior

El control de acceso privado de la plataforma y el enlace a D1 no son portables. El servidor independiente sustituye ambos. Crea cuentas nuevas y asigna roles. El archivo conserva la estructura de eventos y las reglas de reconstrucción. No incluye registros operativos, contraseñas, sesiones ni copias de la base original.

1. Detén el registro de operaciones en la versión anterior durante la exportación. Con la sesión del propietario en la página original, abre la ruta /api/pos?since=0 en ese mismo dominio. Guarda la respuesta JSON privada como lote-001.json. Comprueba que sea una lista de eventos, nunca una página de inicio de sesión.
2. Si hay 250 registros, consulta la misma ruta sustituyendo 0 por el último id recibido. Guarda cada lote en orden hasta obtener menos de 250. Si el primero está vacío no hay nada que importar. Otra opción es una exportación autorizada de SELECT id,payload FROM events ORDER BY id en formato JSON. No compartas cookies, enlaces de sesión ni datos sensibles. Un CSV de ventas carece de información para reconstruir la caja.
3. En una instalación limpia con la aplicación detenida, usa los archivos en orden. El importador permite cuentas existentes, exige eventos consecutivos desde 1 y rechaza bases que ya tienen movimientos. Importa únicamente archivos originales de confianza. Elimina del comando los lotes inexistentes.

```sh
npm run import-events -- /ruta/lote-001.json /ruta/lote-002.json
```

4. En el VPS ejecuta el equivalente como punto desde /opt/UnderwaterPOS con `sudo -u punto node --env-file=.env tools/import.mjs /ruta/lote-001.json`. Da acceso de lectura restringido a los lotes. Compara el último id, cada negocio, cierres, ventas, inventario, saldos de personal y pedidos abiertos. Conserva el origen hasta conciliar. Si algo difiere, mantén la copia sin uso y vuelve a probar en otra base. No mezcles movimientos de ambas instalaciones.

## 6. Copias, recuperación y mantenimiento

Desde la raíz, `npm run backup` genera una copia en backups/, verifica su integridad y excluye las sesiones. En producción usa una ruta nueva fuera del proyecto con el usuario del servicio.

```sh
sudo -u punto node --env-file=.env tools/backup.mjs "/var/lib/punto/respaldo-$(date +%Y%m%d-%H%M%S).sqlite"
```

Programa una copia diaria y otra antes de cada actualización. Cifra las copias y conserva una fuera del servidor. Incluyen cuentas con hashes y datos del negocio. Para restaurar detén el servicio, conserva el archivo actual y sus auxiliares, copia el respaldo a un nombre nuevo, asigna propietario punto y permisos 600, cambia DB_PATH a ese nombre, ejecuta la migración y vuelve a iniciar. Comprueba acceso, último cierre y existencias. Evita sustituir un archivo SQLite abierto o reutilizar archivos WAL de otra base. Para revertir vuelve al código y DB_PATH previos con el servicio detenido.

Las migraciones SQL se aplican en orden una vez por nombre dentro de transacciones. Agrega archivos numerados nuevos para cambios futuros. No modifiques migraciones aplicadas. La versión 0000 define events(id,payload). La 0001 añade accounts, sessions y audit. El arranque crea migrations(name,applied_at). Los negocios, artículos, pedidos, jornadas y pagos se reconstruyen aplicando eventos en orden sobre app/model.js. No cambies el catálogo inicial en código cuando haya historial. Usa Productos.

## 7. Mapa del proyecto y diagnóstico

- app/ contiene React, estilos, gráficos SVG, reglas de negocio, reportes y exportaciones. public/ contiene la compilación y favicon. server/ contiene HTTP, permisos, persistencia y validación. tools/ contiene los comandos. tests/ contiene las verificaciones.
- package-lock.json fija las versiones transitivas y las integridades. React y React DOM 19.2.6, scheduler 0.27.0, lucide-react 1.31.0, fflate 0.7.4 y esbuild 0.28.0. Licencias en docs/licenses. No se precisa CDN.
- docs/original conserva como texto los archivos históricos sustituidos o modificados, incluida la antigua ruta y el esquema. Son referencia para comparar y no se cargan en ejecución. Los demás archivos del producto se conservan directamente. Desde la raíz verifica el conjunto original con `sha256sum -c docs/original/SHA256.txt`.
- Ante 403 al entrar revisa el origen exacto, puerto, protocolo y proxy. Ante 401 vuelve a iniciar sesión. Ante 429 espera diez minutos y revisa intentos fallidos. Ante errores de SQLite comprueba permisos y espacio. Para revisar el servicio usa `sudo journalctl -u punto -n 80`. Si falla la compilación comprueba node -v y reinstala con npm ci.
