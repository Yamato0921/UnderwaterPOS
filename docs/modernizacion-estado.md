# Modernización de Underwater POS

## Estado de esta etapa

El proyecto utiliza React 19, JavaScript/JSX, esbuild y un servidor Node.js. El código de acceso a datos incluye PostgreSQL. La compilación genera `public/pos.js` y `public/pos.css`.

Se conservó el proyecto existente. La carpeta de trabajo no se identificó como repositorio Git, por lo que no se creó una rama.

## Cambios realizados

- `app/selling.jsx` incorpora un encabezado con el número de productos visibles y comunica la categoría seleccionada a tecnologías de asistencia.
- `app/visual.css` mejora la jerarquía del catálogo, el contraste de precios y la indicación de foco.
- `public/pos.js` y `public/pos.css` se regeneraron mediante la compilación.

## Verificación

`npm run build` y `node tests/selling.mjs` finalizaron correctamente. No se realizó una comprobación visual en navegador ni se ejecutó la suite completa.

## Pendiente

La modernización integral continúa pendiente. No se implementaron roles nuevos, pedidos QR públicos ni una nueva vista de cocina en esta etapa. Tampoco se modificaron datos ni se aplicaron migraciones. No se ha validado la preparación para producción.

## Segunda etapa

- `app/floor.jsx` permite buscar por zona sin distinguir tildes, muestra el número de resultados y permite limpiar filtros.
- `app/operations.jsx` amplía el filtro de estaciones de cocina, muestra observaciones y demoras de 20 minutos o más y presenta la acción de aceptación cuando corresponde.
- `app/visual.css` incorpora los indicadores visuales correspondientes.
- Se regeneraron los archivos públicos con `npm run build`.

Finalizaron correctamente la compilación y las pruebas `tests/service.mjs`, `tests/selling.mjs` y `tests/rounds.mjs`. No se verificó la interfaz en navegador. Siguen pendientes los pedidos QR públicos, la modernización integral y la validación de producción. No se aplicaron migraciones ni se modificaron datos.

## Tercera etapa

Se incorporó `app/dashboard.jsx` con resumen de ventas, pedidos, preparación, caja, mesas, inventario bajo, productos vendidos y actividad. `app/page.jsx` abre el resumen para administradores y enlaza los módulos existentes. `app/visual.css` incorpora su diseño adaptable. Se actualizaron las pruebas de vistas en `tests/views.mjs`.

La compilación y las pruebas locales de dinero, ganancias, pagos, recetas, medidas, servicio, venta, rondas, gastos, consumos, liquidación, períodos, reversión, personal, vistas, propinas e históricos finalizaron correctamente. La prueba de vistas inicialmente esperaba ocho opciones; se actualizó para cubrir las trece vistas por rol.

No se aplicaron migraciones ni se modificaron datos reales. Los pedidos QR públicos y la validación de producción siguen pendientes. No se realizó una prueba visual en navegador ni una revisión de ciberseguridad.
