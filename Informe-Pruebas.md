# Informe de exportación y pruebas · Punto POS

16 de diciembre de 2026 · Versión independiente 1.0.0

**Resultado.** Pasaron 13 de 13 suites automatizadas en Linux con Node.js 24.24.0 y SQLite. La copia puede arrancar sin una sesión de ChatGPT ni servicios de la plataforma. Falta validar el despliegue real, la navegación en navegador y la migración de datos operativos. El sitio original sigue intacto.

## Procedencia y alcance

Se tomó la versión publicada 16, commit 317121840dbf2b210e548e6b117a7de8e995df04. El manifiesto docs/original/SHA256.txt verifica 41 archivos de aplicación, esquema, migración, recursos y pruebas contra el origen. Los archivos adaptados conservan una copia histórica en texto. Se excluyeron las herramientas internas del proveedor, componentes de plantilla sin uso, archivos de cuenta y configuración privada.

| Área | Contenido de la entrega |
|---|---|
| Venta y pedidos | Mostrador, para llevar, 16 mesas, sabores, cantidades, descuentos, pagos parciales, mixtos, cambio, recibos y anulaciones |
| Negocios y catálogo | Restaurante, bar o licorera, ropa y comercio general, productos, variantes, insumos, recetas, preparaciones, mermas y existencias |
| Caja y análisis | Apertura, cierre, diferencias, historial, filtros, jornada comercial o calendario, costos, utilidades estimadas y exportaciones |
| Gastos y compras | Proveedores, facturas, medios de pago, compras, ajustes, duplicados y reversión de inventario |
| Personal | Perfiles, programación, asistencia, turnos nocturnos, tarifas, consumos, adelantos, liquidaciones y comprobantes |
| Acceso nuevo | Inicio de sesión, administración de cuentas, roles, revocación y actividad reciente |

Se mantuvieron los estilos y gráficos originales. Se agregaron el inicio de sesión y la barra de cuenta. El servidor Node sustituye al entorno administrado, calcula la venta con datos propios, valida permisos y devuelve el estado permitido para cada rol. SQLite conserva la secuencia de eventos de D1. El acceso anterior dependía de la plataforma y no proporcionaba contraseñas transferibles. Hay que crear las cuentas. La guía README.md detalla cómo migrar el historial desde JSON privado. El importador exige una base sin movimientos. La copia entregada no contiene la base operativa.

## Resultados reproducibles

| Prueba | Resultado observado |
|---|---|
| Archivo y compilación | ZIP extraído en directorio temporal. Arranque HTTP con archivos compilados sin node_modules. npm ci sin conexión con caché local y npm run build generaron JS y CSS con SHA-256 idéntico. Una instalación sin caché necesita internet para recompilar. |
| Interfaz | React generó las 8 secciones de administración y las 2 de cada rol operativo. Se verificó el número de pestañas y que el mesero no vea Pago mixto. Se sirvieron HTML, CSS, JS y favicon. |
| Sesión y permisos | Rechazo de contraseña incorrecta y acceso sin sesión, origen ajeno, mesero intentando cobrar y cajero intentando abrir caja. Se comprobaron desactivación de usuario, salida, aislamiento de costos y personal, y actividad. |
| Caja sintética | Base de $30.000. Dos granizados en mesa 7, $10.000 por Nequi y $10.000 en efectivo. Mismo número de cuenta, saldo final cero. Otra venta por $20.000 dividida en $12.000 por Nequi y $8.000 en efectivo. |
| Compras y cierre | Gasto de luz de $5.000 y 500 g de lechuga por $3.000 desde caja. Se rechazó la factura repetida. Ventas por $40.000 y efectivo esperado y contado de $40.000. Diferencia de $0. |
| Persistencia | Migraciones repetidas sin duplicación, rechazo de una revisión desactualizada con HTTP 409, perfil laboral y segundo negocio de ropa. Respaldo con integridad verificada y sin sesiones. Importación de eventos sintéticos en otra base, igualdad de filas y rechazo de segunda importación. |
| Reglas originales | Pasaron agenda, consumos, historial, liquidación, dinero, salidas, pagos, jornadas comerciales, revisiones, reversión de inventario y personal. |

Para reproducir desde la raíz usa `node tests/external.mjs` con el paquete recién extraído. Ejecuta `npm ci`, `npm run build` y `npm test` para la batería completa. Las suites nuevas son external.mjs y views.mjs. El entorno de ensayo mostró avisos de npm sobre su configuración de proxy y el instalador de esbuild. La instalación y compilación finalizaron correctamente.

## Límites y comprobaciones previas al uso real

1. **Navegador pendiente.** Chromium no pudo iniciarse porque faltaba el ejecutable. El renderizado de React no comprueba interacción, diseño adaptable ni impresión. En un entorno de prueba, abre el dominio desde Safari en el iPhone y desde el PC. Comprueba el teclado, desplazamiento, selección de mesa, cobro separado, impresión de recibos, PDF y apertura de archivos de Excel y CSV.
2. **Infraestructura pendiente.** No se desplegó en un dominio externo. Verifica HTTPS, redirecciones, permisos del servicio y persistencia tras reiniciar. Restaura una copia en otra ruta y comprueba el último cierre antes de confiar en los respaldos.
3. **Datos reales pendientes.** Se verificó el importador con registros sintéticos. Compara origen y destino antes de cambiar de sistema. No registres ventas simultáneamente en ambos durante el traslado.
4. **Escala y acceso.** Usa una instancia con disco local. La administración recibe el historial completo y el servidor reconstruye el estado al iniciar. Mide tiempos con tu volumen real. Las vistas se actualizan al recargar o guardar. Los roles abarcan todos los negocios. No se hizo una prueba de carga ni una auditoría de seguridad independiente.
5. **Alcance comercial.** Los comprobantes son internos. No se agregó facturación electrónica DIAN, validación bancaria automática ni lectura de facturas por foto. Estas integraciones no formaban parte de la versión publicada.
