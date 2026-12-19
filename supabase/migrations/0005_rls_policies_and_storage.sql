-- ==============================================================================
-- UNDERWATER POS - Migración 0005: Row Level Security (RLS), Realtime y Storage
-- ==============================================================================

-- Habilitar RLS en todas las tablas
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipe_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_item_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_registers ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE cash_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- Catálogos RBAC (lectura para usuarios autenticados)
-- ------------------------------------------------------------------------------
CREATE POLICY "rbac_roles_read" ON roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "rbac_permissions_read" ON permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY "rbac_role_permissions_read" ON role_permissions FOR SELECT TO authenticated USING (true);

-- ------------------------------------------------------------------------------
-- Businesses & Settings
-- ------------------------------------------------------------------------------
CREATE POLICY "businesses_select" ON businesses FOR SELECT TO authenticated
  USING (public.is_superadmin() OR id = public.current_user_business_id());

CREATE POLICY "businesses_superadmin_all" ON businesses FOR ALL TO authenticated
  USING (public.is_superadmin()) WITH CHECK (public.is_superadmin());

CREATE POLICY "business_settings_select" ON business_settings FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "business_settings_modify" ON business_settings FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

-- ------------------------------------------------------------------------------
-- Profiles & Employees
-- ------------------------------------------------------------------------------
CREATE POLICY "profiles_select" ON profiles FOR SELECT TO authenticated
  USING (public.is_superadmin() OR id = auth.uid() OR business_id = public.current_user_business_id());

CREATE POLICY "profiles_update_self" ON profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_admin_manage" ON profiles FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "employees_select" ON employees FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "employees_admin_manage" ON employees FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

-- ------------------------------------------------------------------------------
-- Catálogo (Categorías, Productos, Variantes, Adiciones)
-- ------------------------------------------------------------------------------
CREATE POLICY "categories_select" ON categories FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "categories_admin" ON categories FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "products_select" ON products FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "products_admin" ON products FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "variants_select" ON product_variants FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "variants_admin" ON product_variants FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "addons_select" ON product_addons FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "addons_admin" ON product_addons FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

-- ------------------------------------------------------------------------------
-- Inventario, Recetas, Proveedores y Compras
-- ------------------------------------------------------------------------------
CREATE POLICY "suppliers_select" ON suppliers FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'kitchen']::app_role[])));
CREATE POLICY "suppliers_admin" ON suppliers FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "ingredients_select" ON ingredients FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "ingredients_admin" ON ingredients FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "inventory_select" ON inventory FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "inv_movements_select" ON inventory_movements FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'kitchen']::app_role[])));

CREATE POLICY "recipes_select" ON recipes FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "recipes_admin" ON recipes FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "recipe_items_select" ON recipe_items FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "recipe_items_admin" ON recipe_items FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "purchases_select" ON purchases FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));
CREATE POLICY "purchases_admin" ON purchases FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "purchase_items_admin" ON purchase_items FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

-- ------------------------------------------------------------------------------
-- Mesas y Pedidos
-- ------------------------------------------------------------------------------
CREATE POLICY "tables_select" ON tables FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "tables_modify" ON tables FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier', 'waiter']::app_role[])))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier', 'waiter']::app_role[])));

CREATE POLICY "qr_sessions_select" ON qr_sessions FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "orders_select" ON orders FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "orders_insert" ON orders FOR INSERT TO authenticated
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier', 'waiter']::app_role[])));
CREATE POLICY "orders_update" ON orders FOR UPDATE TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id())
  WITH CHECK (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "order_items_all" ON order_items FOR ALL TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id())
  WITH CHECK (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "order_item_addons_all" ON order_item_addons FOR ALL TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id())
  WITH CHECK (public.is_superadmin() OR business_id = public.current_user_business_id());

CREATE POLICY "order_status_history_select" ON order_status_history FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "order_status_history_insert" ON order_status_history FOR INSERT TO authenticated
  WITH CHECK (public.is_superadmin() OR business_id = public.current_user_business_id());

-- ------------------------------------------------------------------------------
-- Caja, Pagos y Gastos
-- ------------------------------------------------------------------------------
CREATE POLICY "cash_registers_select" ON cash_registers FOR SELECT TO authenticated
  USING (public.is_superadmin() OR business_id = public.current_user_business_id());
CREATE POLICY "cash_registers_admin" ON cash_registers FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

CREATE POLICY "cash_sessions_select" ON cash_sessions FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier']::app_role[])));
CREATE POLICY "cash_sessions_insert" ON cash_sessions FOR INSERT TO authenticated
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier']::app_role[])));

CREATE POLICY "cash_movements_select" ON cash_movements FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier']::app_role[])));
CREATE POLICY "cash_movements_insert" ON cash_movements FOR INSERT TO authenticated
  WITH CHECK (
    public.is_superadmin() OR (
      business_id = public.current_user_business_id()
      AND public.has_any_role(ARRAY['business_admin', 'cashier']::app_role[])
      AND EXISTS (SELECT 1 FROM public.cash_sessions cs WHERE cs.id = cash_session_id AND cs.status = 'open')
    )
  );

CREATE POLICY "payments_select" ON payments FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.has_any_role(ARRAY['business_admin', 'cashier']::app_role[])));

CREATE POLICY "expenses_select" ON expenses FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));
CREATE POLICY "expenses_admin" ON expenses FOR ALL TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'))
  WITH CHECK (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));

-- ------------------------------------------------------------------------------
-- Notificaciones y Auditoría (Inmutable)
-- ------------------------------------------------------------------------------
CREATE POLICY "notifications_select" ON notifications FOR SELECT TO authenticated
  USING (
    public.is_superadmin() OR (
      business_id = public.current_user_business_id()
      AND (target_user_id = auth.uid() OR target_role = public.current_user_role() OR target_role IS NULL)
    )
  );
CREATE POLICY "notifications_update" ON notifications FOR UPDATE TO authenticated
  USING (business_id = public.current_user_business_id())
  WITH CHECK (business_id = public.current_user_business_id());

CREATE POLICY "audit_logs_select" ON audit_logs FOR SELECT TO authenticated
  USING (public.is_superadmin() OR (business_id = public.current_user_business_id() AND public.current_user_role() = 'business_admin'));
-- Nadie puede UPDATE o DELETE sobre audit_logs desde el cliente (solo INSERT vía SECURITY DEFINER)

-- ------------------------------------------------------------------------------
-- Permisos de ejecución RPC para anon (solo flujo QR seguro) y authenticated
-- ------------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.get_qr_table_context(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_qr_order(TEXT, TEXT, TEXT, TEXT, JSONB, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qr_table_action(TEXT, TEXT) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- Storage buckets para imágenes de productos y comprobantes
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "product_images_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'product-images');

CREATE POLICY "product_images_auth_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND public.has_any_role(ARRAY['business_admin', 'superadmin']::app_role[]));

CREATE POLICY "receipts_auth_access" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'receipts' AND public.has_any_role(ARRAY['business_admin', 'superadmin']::app_role[]))
  WITH CHECK (bucket_id = 'receipts' AND public.has_any_role(ARRAY['business_admin', 'superadmin']::app_role[]));

-- ------------------------------------------------------------------------------
-- Publicación Realtime
-- ------------------------------------------------------------------------------
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE tables;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notifications;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE inventory;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
