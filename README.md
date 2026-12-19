# UNDERWATER — Sistema Integral de Gestión Comercial, POS, Inventarios y Pedidos QR

Plataforma comercial real construida con **React, TypeScript, Vite, Tailwind CSS, Supabase (PostgreSQL + Auth + Realtime + Storage), React Router, React Hook Form, Zod, Recharts y Lucide Icons**.

---

## 1. Arquitectura y Stack

- **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS v4.
- **Backend & Datos**: Supabase PostgreSQL con **Row Level Security (RLS)**, funciones **RPC transaccionales** (`FOR UPDATE` + idempotencia) y **Supabase Realtime**.
- **Seguridad de Usuarios**: Edge Function `manage-employees` en Deno usando `SUPABASE_SERVICE_ROLE_KEY` exclusivamente en servidor (nunca expuesta en el navegador).
- **Exportaciones**: Excel (`.xlsx`), PDF (`jspdf` + `jspdf-autotable`) y CSV.

---

## 2. Instalación Local

```bash
git clone <tu-repositorio>
cd UnderwaterPOS
npm install
cp .env.example .env.local
```

Completa `.env.local` con las credenciales públicas de tu proyecto Supabase (`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`) y ejecuta:

```bash
npm run dev
```

---

## 3. Configuración de Base de Datos y Edge Functions (Supabase)

1. Crea un proyecto en [Supabase](https://supabase.com).
2. En el **SQL Editor** (o con Supabase CLI), ejecuta en orden las migraciones de `supabase/migrations/`:
   - `0001_core_auth_businesses.sql`
   - `0002_catalog_inventory_recipes.sql`
   - `0003_tables_orders_pos_cash_finance.sql`
   - `0004_rpc_functions_and_triggers.sql`
   - `0005_rls_policies_and_storage.sql`
   - `0006_seed_roles_permissions.sql`
   - `0007_pos_and_table_rpcs.sql`
3. *(Solo para desarrollo/pruebas)*: Si deseas datos de ejemplo, ejecuta `supabase/seed.demo.sql`. **No lo ejecutes en producción.**
4. Despliega la Edge Function `manage-employees`:
   ```bash
   supabase functions deploy manage-employees
   ```

---

## 4. Crear el Primer Superadministrador

1. Crea un usuario en **Supabase Dashboard → Authentication → Users** (anota su `UUID` y correo).
2. Ejecuta en el **SQL Editor**:
   ```sql
   INSERT INTO public.profiles (id, business_id, role, full_name, username, email, is_active)
   VALUES (
     'UUID-DEL-USUARIO',
     NULL,
     'superadmin',
     'Superadministrador UNDERWATER',
     'superadmin',
     'admin@underwater.com',
     true
   );
   ```
3. Inicia sesión en `/login` con ese correo y contraseña. Desde `/superadmin` podrás crear establecimientos y sus administradores.

---

## 5. Despliegue en Vercel

1. Conecta el repositorio en Vercel (`Framework Preset: Vite`).
2. Configura las variables de entorno en Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_APP_URL` (ej. `https://tu-dominio.vercel.app`)
3. `vercel.json` ya incluye rewrites SPA para rutas como `/menu/:qrToken` y cabeceras de seguridad HTTP.

---

## 6. Manual Rápido de Operación

- **Administrador**: Configura productos, categorías, recetas (insumos por producto), proveedores, compras, empleados, mesas/QR, gastos y reportes.
- **Cajera (POS)**: Abre sesión en **Caja**, registra ventas rápidas en **Punto de Venta** (con pagos combinados), cobra pedidos QR en **Pedidos** y realiza el arqueo al cerrar caja.
- **Mesero**: Supervisa **Mesas y QR**, traslada pedidos entre mesas, atiende llamados y marca entregas.
- **Cocina / Preparación**: Visualiza comandas entrantes en tiempo real en **Preparación** y cambia estados a `En preparación` y `Listo`.
- **Cliente QR**: Escanea el código QR de su mesa (`/menu/:qrToken`), personaliza tamaño/adiciones, envía el pedido sin registrarse, ve el estado en vivo, consulta el Wi-Fi o solicita la cuenta.

---

## 7. Documentación Complementaria

- [docs/DATABASE_AND_ROLES.md](docs/DATABASE_AND_ROLES.md) — Esquema PostgreSQL, RPCs transaccionales y matriz RBAC/RLS.
- [docs/SUPABASE_AND_VERCEL.md](docs/SUPABASE_AND_VERCEL.md) — Checklist de producción, seguridad y respaldos.
