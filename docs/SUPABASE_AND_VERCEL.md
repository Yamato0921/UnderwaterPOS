# Guía de Producción: Supabase, Vercel y Respaldos

## Checklist Previo a Producción

1. **Variables de Entorno**:
   - Verificar `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` y `VITE_APP_URL` en Vercel.
   - Confirmar que `SUPABASE_SERVICE_ROLE_KEY` solo existe en los secrets de Supabase Edge Functions (`supabase secrets set`).
2. **Migraciones y Políticas**:
   - Ejecutar `0001` hasta `0007` en el proyecto productivo de Supabase.
   - Verificar que **no** se ejecutó `seed.demo.sql` en producción.
   - Confirmar que RLS está activo en todas las tablas (`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public'`).
3. **Edge Functions**:
   - Desplegar `manage-employees` para creación segura de empleados y restablecimiento de contraseñas.
4. **Copias de Seguridad**:
   - Activar Point-in-Time Recovery (PITR) o backups diarios automáticos en Supabase.
5. **Estado de Implementación**:
   - **Implementado y verificado en código/build**: Frontend React+TS, rutas protegidas RBAC, esquema SQL completo + RLS + RPCs, Edge Function, exportaciones Excel/PDF/CSV, pruebas unitarias Vitest y suite Playwright.
   - **Requiere configuración externa del propietario**: Creación del proyecto Supabase productivo, carga de migraciones SQL, despliegue de Edge Function, alta del primer superadmin y variables de entorno en Vercel.
