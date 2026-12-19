-- ==============================================================================
-- UNDERWATER POS - Migración 0006: Catálogo inicial de Roles y Permisos RBAC
-- ==============================================================================

INSERT INTO roles (code, name, description) VALUES
  ('superadmin', 'Superadministrador', 'Administrador global de la plataforma UNDERWATER'),
  ('business_admin', 'Administrador del Negocio', 'Propietario o encargado con control total del establecimiento'),
  ('cashier', 'Cajera / Punto de Venta', 'Operación de POS, cobros, pedidos QR y control de su caja'),
  ('waiter', 'Mesero', 'Atención de mesas, toma de pedidos y entregas'),
  ('kitchen', 'Preparación / Cocina', 'Gestión de comandas en preparación y notificación de pedidos listos')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

INSERT INTO permissions (code, module, description) VALUES
  ('platform.manage', 'superadmin', 'Gestionar establecimientos y configuraciones globales'),
  ('dashboard.view', 'dashboard', 'Ver métricas y gráficas del negocio'),
  ('pos.operate', 'pos', 'Registrar ventas presenciales en POS'),
  ('cash.open_close', 'cash', 'Abrir, mover y cerrar sesiones de caja'),
  ('orders.view', 'orders', 'Consultar pedidos'),
  ('orders.create', 'orders', 'Crear pedidos'),
  ('orders.prepare', 'kitchen', 'Actualizar estados de preparación'),
  ('orders.deliver', 'tables', 'Marcar pedidos como entregados'),
  ('tables.manage', 'tables', 'Crear, editar y gestionar mesas y QR'),
  ('products.manage', 'products', 'Crear y editar productos y categorías'),
  ('inventory.manage', 'inventory', 'Gestionar ingredientes, stock y ajustes'),
  ('recipes.manage', 'recipes', 'Configurar recetas y costos'),
  ('purchases.manage', 'purchases', 'Registrar compras y proveedores'),
  ('finance.view', 'finance', 'Ver finanzas, gastos y rentabilidad'),
  ('reports.export', 'reports', 'Generar y exportar reportes'),
  ('employees.manage', 'employees', 'Crear, suspender y administrar empleados'),
  ('audit.view', 'audit', 'Consultar historial de auditoría'),
  ('settings.manage', 'settings', 'Configurar parámetros del establecimiento')
ON CONFLICT (code) DO NOTHING;

-- Asignación de permisos por rol
INSERT INTO role_permissions (role_code, permission_code)
SELECT 'superadmin', code FROM permissions
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_code, permission_code)
SELECT 'business_admin', code FROM permissions WHERE code <> 'platform.manage'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_code, permission_code) VALUES
  ('cashier', 'pos.operate'),
  ('cashier', 'cash.open_close'),
  ('cashier', 'orders.view'),
  ('cashier', 'orders.create'),
  ('cashier', 'orders.deliver')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_code, permission_code) VALUES
  ('waiter', 'orders.view'),
  ('waiter', 'orders.create'),
  ('waiter', 'orders.deliver')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_code, permission_code) VALUES
  ('kitchen', 'orders.view'),
  ('kitchen', 'orders.prepare')
ON CONFLICT DO NOTHING;
