# Base de Datos, Roles y Seguridad (UNDERWATER)

## 1. Modelo Relacional Principal

Todas las tablas operativas están vinculadas a `businesses(id)` y protegidas con Row Level Security (RLS):

- **Núcleo & RBAC**: `businesses`, `business_settings`, `roles`, `permissions`, `role_permissions`, `profiles`, `employees`.
- **Catálogo & Recetas**: `categories`, `products`, `product_variants`, `product_addons`, `recipes`, `recipe_items`.
- **Inventarios & Compras**: `suppliers`, `ingredients`, `inventory`, `inventory_movements`, `purchases`, `purchase_items`.
- **Operación & Finanzas**: `tables`, `qr_sessions`, `orders`, `order_items`, `order_item_addons`, `order_status_history`, `cash_registers`, `cash_sessions`, `cash_movements`, `payments`, `expenses`, `notifications`, `audit_logs`.

## 2. Transacciones Atómicas e Idempotencia (RPCs)

- `create_staff_order`: Crea pedido POS/Mesero, calcula precios en servidor, descuenta inventario por receta y registra pagos en una sola transacción.
- `deduct_order_inventory`: Bloquea el pedido y filas de `inventory` en orden determinista (`FOR UPDATE`), previene stock negativo y usa `idempotency_key` para evitar descuentos duplicados.
- `receive_purchase`: Recibe compras pendientes e incrementa inventario una sola vez.
- `submit_qr_order`: Valida token de mesa activo, calcula precios en servidor (ignorando precios enviados por el cliente) y notifica en tiempo real.
- `close_cash_session`: Calcula efectivo esperado, diferencia y sella la sesión de caja.

## 3. Matriz de Roles

| Rol | Acceso Principal | Restricciones |
|---|---|---|
| `superadmin` | `/superadmin`, `/audit` | Gestión global de negocios y administradores |
| `business_admin` | Todos los módulos del negocio | Aislado estrictamente a su `business_id` |
| `cashier` | `/pos`, `/cash`, `/orders`, `/tables` | Sin acceso a finanzas globales, costos, recetas ni empleados |
| `waiter` | `/tables`, `/orders` | Sin acceso a caja, cobros ni administración |
| `kitchen` | `/kitchen`, `/inventory` (lectura) | Solo preparación de pedidos y consulta de insumos |
