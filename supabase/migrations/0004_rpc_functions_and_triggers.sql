-- ==============================================================================
-- UNDERWATER POS - Migración 0004: Funciones RPC Transaccionales, Inventario y QR
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Helper de Auditoría
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_business_id UUID,
  p_action TEXT,
  p_module TEXT,
  p_record_id UUID DEFAULT NULL,
  p_before JSONB DEFAULT NULL,
  p_after JSONB DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_name TEXT;
  v_user_role app_role;
BEGIN
  SELECT full_name, role INTO v_user_name, v_user_role
  FROM public.profiles WHERE id = auth.uid();

  INSERT INTO public.audit_logs (
    business_id, user_id, user_name, user_role, action, module, record_id, before_data, after_data
  ) VALUES (
    p_business_id, auth.uid(), v_user_name, v_user_role, p_action, p_module, p_record_id, p_before, p_after
  );
END;
$$;

-- ------------------------------------------------------------------------------
-- Ajuste manual / entrada / merma de inventario (con lock y auditoría)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.adjust_inventory(
  p_ingredient_id UUID,
  p_movement_type inventory_movement_type,
  p_quantity_delta NUMERIC,
  p_unit_cost NUMERIC DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business_id UUID;
  v_inv RECORD;
  v_ing RECORD;
  v_new_stock NUMERIC(12,3);
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado para modificar inventario';
  END IF;

  IF p_idempotency_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.inventory_movements WHERE idempotency_key = p_idempotency_key
  ) THEN
    RETURN jsonb_build_object('status', 'duplicate', 'message', 'Movimiento ya procesado');
  END IF;

  SELECT * INTO v_ing FROM public.ingredients WHERE id = p_ingredient_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ingrediente no encontrado';
  END IF;

  v_business_id := public.current_user_business_id();
  IF NOT public.is_superadmin() AND v_ing.business_id <> v_business_id THEN
    RAISE EXCEPTION 'Acceso denegado a otro establecimiento';
  END IF;

  INSERT INTO public.inventory (business_id, ingredient_id, quantity)
  VALUES (v_ing.business_id, v_ing.id, 0)
  ON CONFLICT (ingredient_id) DO NOTHING;

  SELECT * INTO v_inv FROM public.inventory WHERE ingredient_id = p_ingredient_id FOR UPDATE;
  v_new_stock := v_inv.quantity + p_quantity_delta;

  IF v_new_stock < 0 THEN
    RAISE EXCEPTION 'Stock insuficiente para % (actual: %, delta: %)', v_ing.name, v_inv.quantity, p_quantity_delta;
  END IF;

  UPDATE public.inventory SET quantity = v_new_stock WHERE id = v_inv.id;

  IF p_unit_cost IS NOT NULL AND p_unit_cost >= 0 THEN
    UPDATE public.ingredients SET unit_cost = p_unit_cost WHERE id = v_ing.id;
  END IF;

  INSERT INTO public.inventory_movements (
    business_id, ingredient_id, movement_type, quantity_delta,
    previous_stock, new_stock, unit_cost, reference_type, idempotency_key, notes, created_by
  ) VALUES (
    v_ing.business_id, v_ing.id, p_movement_type, p_quantity_delta,
    v_inv.quantity, v_new_stock, COALESCE(p_unit_cost, v_ing.unit_cost), 'manual', p_idempotency_key, p_notes, auth.uid()
  );

  IF v_new_stock <= v_ing.min_stock THEN
    INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
    VALUES (
      v_ing.business_id, 'business_admin',
      'Inventario bajo: ' || v_ing.name,
      'Existencias actuales: ' || v_new_stock || ' ' || v_ing.unit || ' (mínimo: ' || v_ing.min_stock || ')',
      'warning', 'ingredient', v_ing.id
    );
  END IF;

  PERFORM public.log_audit_event(
    v_ing.business_id,
    'inventory_' || p_movement_type::text,
    'inventory',
    v_ing.id,
    jsonb_build_object('quantity', v_inv.quantity),
    jsonb_build_object('quantity', v_new_stock, 'delta', p_quantity_delta, 'notes', p_notes)
  );

  RETURN jsonb_build_object('status', 'ok', 'previous_stock', v_inv.quantity, 'new_stock', v_new_stock);
END;
$$;

-- ------------------------------------------------------------------------------
-- Recepción atómica de compra
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.receive_purchase(p_purchase_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_purchase RECORD;
  v_item RECORD;
  v_inv RECORD;
  v_new_stock NUMERIC(12,3);
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado para recibir compras';
  END IF;

  SELECT * INTO v_purchase FROM public.purchases WHERE id = p_purchase_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Compra no encontrada';
  END IF;

  IF NOT public.is_superadmin() AND v_purchase.business_id <> public.current_user_business_id() THEN
    RAISE EXCEPTION 'Acceso denegado a otro establecimiento';
  END IF;

  IF v_purchase.status = 'received' THEN
    RETURN jsonb_build_object('status', 'already_received', 'message', 'La compra ya fue recibida');
  END IF;

  IF v_purchase.status = 'cancelled' THEN
    RAISE EXCEPTION 'No se puede recibir una compra cancelada';
  END IF;

  FOR v_item IN SELECT * FROM public.purchase_items WHERE purchase_id = p_purchase_id LOOP
    INSERT INTO public.inventory (business_id, ingredient_id, quantity)
    VALUES (v_purchase.business_id, v_item.ingredient_id, 0)
    ON CONFLICT (ingredient_id) DO NOTHING;

    SELECT * INTO v_inv FROM public.inventory WHERE ingredient_id = v_item.ingredient_id FOR UPDATE;
    v_new_stock := v_inv.quantity + v_item.quantity;

    UPDATE public.inventory SET quantity = v_new_stock WHERE id = v_inv.id;
    UPDATE public.ingredients SET unit_cost = v_item.unit_cost WHERE id = v_item.ingredient_id;

    INSERT INTO public.inventory_movements (
      business_id, ingredient_id, movement_type, quantity_delta,
      previous_stock, new_stock, unit_cost, reference_type, reference_id,
      idempotency_key, notes, created_by
    ) VALUES (
      v_purchase.business_id, v_item.ingredient_id, 'purchase', v_item.quantity,
      v_inv.quantity, v_new_stock, v_item.unit_cost, 'purchase', p_purchase_id,
      'purchase:' || p_purchase_id::text || ':' || v_item.id::text,
      'Recepción de compra #' || COALESCE(v_purchase.invoice_number, left(p_purchase_id::text, 8)),
      auth.uid()
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  END LOOP;

  UPDATE public.purchases
  SET status = 'received', received_at = now(), received_by = auth.uid()
  WHERE id = p_purchase_id;

  PERFORM public.log_audit_event(
    v_purchase.business_id, 'purchase_received', 'purchases', p_purchase_id,
    jsonb_build_object('status', v_purchase.status),
    jsonb_build_object('status', 'received', 'total_amount', v_purchase.total_amount)
  );

  RETURN jsonb_build_object('status', 'ok');
END;
$$;

-- ------------------------------------------------------------------------------
-- Descuento automático atómico de inventario por receta de pedido
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.deduct_order_inventory(p_order_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_req RECORD;
  v_inv RECORD;
  v_ing RECORD;
  v_new_stock NUMERIC(12,3);
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  IF v_order.stock_deducted THEN
    RETURN jsonb_build_object('status', 'already_deducted');
  END IF;

  -- Agregar consumo total de ingredientes (receta base + variante + adiciones)
  FOR v_req IN (
    WITH recipe_consumption AS (
      SELECT
        ri.ingredient_id,
        SUM((ri.quantity / GREATEST(r.yield_qty, 1)) * oi.quantity) AS total_qty
      FROM public.order_items oi
      JOIN public.products p ON p.id = oi.product_id
      JOIN public.recipes r ON r.product_id = p.id
      JOIN public.recipe_items ri ON ri.recipe_id = r.id
      WHERE oi.order_id = p_order_id
        AND p.track_recipe_stock = true
        AND (ri.variant_id IS NULL OR ri.variant_id = oi.variant_id)
      GROUP BY ri.ingredient_id
    ),
    addon_consumption AS (
      SELECT
        pa.ingredient_id,
        SUM(pa.ingredient_qty * oi.quantity) AS total_qty
      FROM public.order_items oi
      JOIN public.order_item_addons oia ON oia.order_item_id = oi.id
      JOIN public.product_addons pa ON pa.id = oia.addon_id
      WHERE oi.order_id = p_order_id
        AND pa.ingredient_id IS NOT NULL
        AND pa.ingredient_qty > 0
      GROUP BY pa.ingredient_id
    ),
    combined AS (
      SELECT ingredient_id, total_qty FROM recipe_consumption
      UNION ALL
      SELECT ingredient_id, total_qty FROM addon_consumption
    )
    SELECT ingredient_id, SUM(total_qty) AS qty_needed
    FROM combined
    GROUP BY ingredient_id
    ORDER BY ingredient_id -- Orden determinista para prevenir deadlocks
  ) LOOP
    SELECT * INTO v_ing FROM public.ingredients WHERE id = v_req.ingredient_id;
    SELECT * INTO v_inv FROM public.inventory WHERE ingredient_id = v_req.ingredient_id FOR UPDATE;

    IF NOT FOUND OR v_inv.quantity < v_req.qty_needed THEN
      RAISE EXCEPTION 'Stock insuficiente de % para procesar pedido #%', COALESCE(v_ing.name, 'ingrediente'), v_order.order_number;
    END IF;

    v_new_stock := v_inv.quantity - v_req.qty_needed;
    UPDATE public.inventory SET quantity = v_new_stock WHERE id = v_inv.id;

    INSERT INTO public.inventory_movements (
      business_id, ingredient_id, movement_type, quantity_delta,
      previous_stock, new_stock, unit_cost, reference_type, reference_id,
      idempotency_key, notes, created_by
    ) VALUES (
      v_order.business_id, v_req.ingredient_id, 'sale_deduction', -v_req.qty_needed,
      v_inv.quantity, v_new_stock, v_ing.unit_cost, 'order', p_order_id,
      'order:' || p_order_id::text || ':' || v_req.ingredient_id::text,
      'Descuento automático pedido #' || v_order.order_number,
      auth.uid()
    )
    ON CONFLICT (idempotency_key) DO NOTHING;

    IF v_new_stock <= v_ing.min_stock THEN
      INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
      VALUES (
        v_order.business_id, 'business_admin',
        'Stock bajo tras venta: ' || v_ing.name,
        'Quedan ' || v_new_stock || ' ' || v_ing.unit,
        'warning', 'ingredient', v_ing.id
      );
    END IF;
  END LOOP;

  UPDATE public.orders SET stock_deducted = true WHERE id = p_order_id;

  RETURN jsonb_build_object('status', 'ok');
END;
$$;

-- ------------------------------------------------------------------------------
-- Cambio de estado de pedido con historial y descuento automático
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_order_status(
  p_order_id UUID,
  p_new_status order_status,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_deduct_on order_status;
  v_table_status table_status;
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'cashier', 'waiter', 'kitchen', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  IF NOT public.is_superadmin() AND v_order.business_id <> public.current_user_business_id() THEN
    RAISE EXCEPTION 'Acceso denegado';
  END IF;

  IF v_order.status = p_new_status THEN
    RETURN jsonb_build_object('status', 'unchanged');
  END IF;

  SELECT deduct_inventory_on_status INTO v_deduct_on
  FROM public.business_settings WHERE business_id = v_order.business_id;

  IF p_new_status = COALESCE(v_deduct_on, 'confirmed') OR p_new_status IN ('preparing', 'ready', 'delivered', 'paid') THEN
    IF NOT v_order.stock_deducted AND p_new_status <> 'cancelled' THEN
      PERFORM public.deduct_order_inventory(p_order_id);
    END IF;
  END IF;

  UPDATE public.orders SET status = p_new_status WHERE id = p_order_id;

  INSERT INTO public.order_status_history (
    business_id, order_id, previous_status, new_status, changed_by, notes
  ) VALUES (
    v_order.business_id, p_order_id, v_order.status, p_new_status, auth.uid(), p_notes
  );

  -- Sincronizar estado de mesa si aplica
  IF v_order.table_id IS NOT NULL THEN
    v_table_status := CASE p_new_status
      WHEN 'received' THEN 'pending_order'::table_status
      WHEN 'confirmed' THEN 'pending_order'::table_status
      WHEN 'preparing' THEN 'preparing'::table_status
      WHEN 'ready' THEN 'ready'::table_status
      WHEN 'delivered' THEN 'occupied'::table_status
      WHEN 'paid' THEN 'available'::table_status
      WHEN 'cancelled' THEN 'available'::table_status
      ELSE 'occupied'::table_status
    END;

    UPDATE public.tables
    SET
      status = v_table_status,
      current_order_id = CASE WHEN p_new_status IN ('paid', 'cancelled') THEN NULL ELSE current_order_id END,
      opened_at = CASE WHEN p_new_status IN ('paid', 'cancelled') THEN NULL ELSE opened_at END
    WHERE id = v_order.table_id;
  END IF;

  IF p_new_status = 'ready' THEN
    INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
    VALUES (
      v_order.business_id, 'waiter',
      'Pedido #' || v_order.order_number || ' listo',
      'El pedido está listo para entregar.',
      'success', 'order', p_order_id
    );
  END IF;

  PERFORM public.log_audit_event(
    v_order.business_id, 'order_status_change', 'orders', p_order_id,
    jsonb_build_object('status', v_order.status),
    jsonb_build_object('status', p_new_status)
  );

  RETURN jsonb_build_object('status', 'ok', 'new_status', p_new_status);
END;
$$;

-- ------------------------------------------------------------------------------
-- Cierre atómico de caja
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.close_cash_session(
  p_session_id UUID,
  p_counted_cash NUMERIC,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session RECORD;
  v_expected NUMERIC(12,2);
  v_diff NUMERIC(12,2);
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'cashier', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado para cerrar caja';
  END IF;

  SELECT * INTO v_session FROM public.cash_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sesión de caja no encontrada';
  END IF;

  IF NOT public.is_superadmin() AND v_session.business_id <> public.current_user_business_id() THEN
    RAISE EXCEPTION 'Acceso denegado';
  END IF;

  IF v_session.status = 'closed' THEN
    RAISE EXCEPTION 'Esta sesión de caja ya está cerrada';
  END IF;

  v_expected := v_session.opening_amount + v_session.total_sales_cash + v_session.total_inflows - v_session.total_outflows;
  v_diff := p_counted_cash - v_expected;

  UPDATE public.cash_sessions
  SET
    status = 'closed',
    expected_cash = v_expected,
    counted_cash = p_counted_cash,
    difference = v_diff,
    notes = COALESCE(p_notes, notes),
    closed_at = now(),
    closed_by = auth.uid()
  WHERE id = p_session_id;

  INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
  VALUES (
    v_session.business_id, 'business_admin',
    'Caja cerrada',
    'Esperado: ' || v_expected || ' | Contado: ' || p_counted_cash || ' | Diferencia: ' || v_diff,
    CASE WHEN v_diff = 0 THEN 'info' ELSE 'warning' END,
    'cash_session', p_session_id
  );

  PERFORM public.log_audit_event(
    v_session.business_id, 'cash_session_closed', 'cash', p_session_id,
    jsonb_build_object('status', 'open'),
    jsonb_build_object('expected_cash', v_expected, 'counted_cash', p_counted_cash, 'difference', v_diff)
  );

  RETURN jsonb_build_object('status', 'ok', 'expected_cash', v_expected, 'difference', v_diff);
END;
$$;

-- ------------------------------------------------------------------------------
-- Registro atómico de pago sobre pedido existente (POS / Mesero / Cajera)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_order_payment(
  p_order_id UUID,
  p_payments JSONB, -- [{ "method": "cash", "amount": 15000, "reference_code": "..." }]
  p_cash_session_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_pay JSONB;
  v_method payment_method;
  v_amount NUMERIC(12,2);
  v_total_paid NUMERIC(12,2) := 0;
  v_already_paid NUMERIC(12,2) := 0;
  v_cash_add NUMERIC(12,2) := 0;
  v_other_add NUMERIC(12,2) := 0;
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'cashier', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado para registrar pagos';
  END IF;

  IF p_idempotency_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.payments WHERE idempotency_key = p_idempotency_key
  ) THEN
    RETURN jsonb_build_object('status', 'duplicate');
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;

  IF NOT public.is_superadmin() AND v_order.business_id <> public.current_user_business_id() THEN
    RAISE EXCEPTION 'Acceso denegado';
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_already_paid FROM public.payments WHERE order_id = p_order_id;

  FOR v_pay IN SELECT * FROM jsonb_array_elements(p_payments) LOOP
    v_method := (v_pay->>'method')::payment_method;
    v_amount := (v_pay->>'amount')::NUMERIC(12,2);
    IF v_amount <= 0 THEN
      RAISE EXCEPTION 'Monto de pago inválido';
    END IF;

    INSERT INTO public.payments (
      business_id, order_id, cash_session_id, method, amount, reference_code, received_by, idempotency_key
    ) VALUES (
      v_order.business_id, p_order_id, p_cash_session_id, v_method, v_amount,
      v_pay->>'reference_code', auth.uid(),
      CASE WHEN p_idempotency_key IS NOT NULL THEN p_idempotency_key || ':' || v_method::text || ':' || v_total_paid::text ELSE NULL END
    );

    v_total_paid := v_total_paid + v_amount;
    IF v_method = 'cash' THEN
      v_cash_add := v_cash_add + v_amount;
    ELSE
      v_other_add := v_other_add + v_amount;
    END IF;
  END LOOP;

  IF p_cash_session_id IS NOT NULL THEN
    UPDATE public.cash_sessions
    SET
      total_sales_cash = total_sales_cash + v_cash_add,
      total_sales_other = total_sales_other + v_other_add,
      expected_cash = opening_amount + total_sales_cash + v_cash_add + total_inflows - total_outflows
    WHERE id = p_cash_session_id AND status = 'open';
  END IF;

  IF (v_already_paid + v_total_paid) >= v_order.total_amount THEN
    PERFORM public.update_order_status(p_order_id, 'paid', 'Pago completado');
  END IF;

  PERFORM public.log_audit_event(
    v_order.business_id, 'payment_recorded', 'payments', p_order_id,
    NULL, jsonb_build_object('paid_now', v_total_paid, 'total_paid', v_already_paid + v_total_paid)
  );

  RETURN jsonb_build_object('status', 'ok', 'total_paid', v_already_paid + v_total_paid);
END;
$$;

-- ------------------------------------------------------------------------------
-- Menú y Pedido QR para Clientes (Anon seguro por token de mesa)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_qr_table_context(p_qr_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table RECORD;
  v_business RECORD;
  v_settings RECORD;
  v_categories JSONB;
  v_products JSONB;
  v_active_order JSONB;
BEGIN
  SELECT * INTO v_table FROM public.tables WHERE qr_token = p_qr_token AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Código QR no válido o mesa inactiva';
  END IF;

  SELECT id, name, slug, phone, address, logo_url, status INTO v_business
  FROM public.businesses WHERE id = v_table.business_id;

  IF v_business.status <> 'active' THEN
    RAISE EXCEPTION 'Este establecimiento no está disponible en este momento';
  END IF;

  SELECT wifi_ssid, wifi_password, currency, allow_qr_ordering, receipt_footer
  INTO v_settings FROM public.business_settings WHERE business_id = v_table.business_id;

  SELECT COALESCE(jsonb_agg(c ORDER BY c.sort_order), '[]'::jsonb) INTO v_categories
  FROM public.categories c
  WHERE c.business_id = v_table.business_id AND c.is_active = true;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'category_id', p.category_id,
      'name', p.name,
      'description', p.description,
      'image_url', p.image_url,
      'base_price', p.base_price,
      'is_featured', p.is_featured,
      'is_available', p.is_available AND NOT p.out_of_stock_manual,
      'variants', COALESCE((
        SELECT jsonb_agg(v ORDER BY v.sort_order)
        FROM public.product_variants v
        WHERE v.product_id = p.id AND v.is_active = true
      ), '[]'::jsonb),
      'addons', COALESCE((
        SELECT jsonb_agg(a)
        FROM public.product_addons a
        WHERE a.business_id = v_table.business_id AND a.is_active = true
          AND (a.product_id IS NULL OR a.product_id = p.id)
      ), '[]'::jsonb)
    )
  ), '[]'::jsonb) INTO v_products
  FROM public.products p
  WHERE p.business_id = v_table.business_id AND p.is_active = true;

  IF v_table.current_order_id IS NOT NULL THEN
    SELECT jsonb_build_object(
      'id', o.id,
      'order_number', o.order_number,
      'status', o.status,
      'total_amount', o.total_amount,
      'waiter_called', o.waiter_called,
      'bill_requested', o.bill_requested,
      'created_at', o.created_at,
      'items', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', oi.id,
          'product_name', oi.product_name,
          'variant_name', oi.variant_name,
          'quantity', oi.quantity,
          'line_total', oi.line_total,
          'notes', oi.notes
        )) FROM public.order_items oi WHERE oi.order_id = o.id
      ), '[]'::jsonb)
    ) INTO v_active_order
    FROM public.orders o WHERE o.id = v_table.current_order_id AND o.status NOT IN ('paid', 'cancelled');
  END IF;

  RETURN jsonb_build_object(
    'business', to_jsonb(v_business),
    'settings', to_jsonb(v_settings),
    'table', jsonb_build_object('id', v_table.id, 'table_number', v_table.table_number, 'name', v_table.name, 'status', v_table.status),
    'categories', v_categories,
    'products', v_products,
    'active_order', v_active_order
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_qr_order(
  p_qr_token TEXT,
  p_session_token TEXT,
  p_customer_name TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table RECORD;
  v_settings RECORD;
  v_session_id UUID;
  v_order_id UUID;
  v_order_number INTEGER;
  v_item JSONB;
  v_prod RECORD;
  v_var RECORD;
  v_addon RECORD;
  v_addon_id UUID;
  v_qty INTEGER;
  v_unit_price NUMERIC(12,2);
  v_unit_cost NUMERIC(12,2);
  v_addons_total NUMERIC(12,2);
  v_line_total NUMERIC(12,2);
  v_subtotal NUMERIC(12,2) := 0;
  v_order_item_id UUID;
  v_initial_status order_status;
BEGIN
  IF p_idempotency_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.orders WHERE idempotency_key = p_idempotency_key
  ) THEN
    SELECT id, order_number, status INTO v_order_id, v_order_number, v_initial_status
    FROM public.orders WHERE idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('status', 'duplicate', 'order_id', v_order_id, 'order_number', v_order_number);
  END IF;

  SELECT * INTO v_table FROM public.tables WHERE qr_token = p_qr_token AND is_active = true FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mesa no válida';
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE business_id = v_table.business_id;
  IF NOT COALESCE(v_settings.allow_qr_ordering, true) THEN
    RAISE EXCEPTION 'Los pedidos QR están deshabilitados temporalmente';
  END IF;

  -- Registrar o actualizar sesión QR
  INSERT INTO public.qr_sessions (business_id, table_id, session_token, client_label)
  VALUES (v_table.business_id, v_table.id, p_session_token, p_customer_name)
  ON CONFLICT (session_token) DO UPDATE SET last_seen_at = now()
  RETURNING id INTO v_session_id;

  v_initial_status := CASE WHEN COALESCE(v_settings.qr_auto_confirm, false) THEN 'confirmed'::order_status ELSE 'received'::order_status END;

  INSERT INTO public.orders (
    business_id, table_id, qr_session_id, source, status, waiter_id,
    customer_name, notes, idempotency_key
  ) VALUES (
    v_table.business_id, v_table.id, v_session_id, 'qr', v_initial_status, v_table.assigned_waiter_id,
    p_customer_name, p_notes, p_idempotency_key
  ) RETURNING id, order_number INTO v_order_id, v_order_number;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := GREATEST((v_item->>'quantity')::INTEGER, 1);

    SELECT * INTO v_prod FROM public.products
    WHERE id = (v_item->>'product_id')::UUID
      AND business_id = v_table.business_id
      AND is_active = true AND is_available = true AND NOT out_of_stock_manual;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Uno de los productos seleccionados ya no está disponible';
    END IF;

    v_unit_price := v_prod.base_price;
    v_unit_cost := v_prod.estimated_cost;
    v_var := NULL;

    IF (v_item->>'variant_id') IS NOT NULL AND (v_item->>'variant_id') <> '' THEN
      SELECT * INTO v_var FROM public.product_variants
      WHERE id = (v_item->>'variant_id')::UUID AND product_id = v_prod.id AND is_active = true;
      IF FOUND THEN
        v_unit_price := v_unit_price + v_var.price_delta;
        v_unit_cost := v_unit_cost + v_var.cost_delta;
      END IF;
    END IF;

    v_addons_total := 0;
    INSERT INTO public.order_items (
      business_id, order_id, product_id, variant_id, product_name, variant_name,
      quantity, unit_price, unit_cost, addons_total, line_total, notes
    ) VALUES (
      v_table.business_id, v_order_id, v_prod.id, v_var.id, v_prod.name, v_var.name,
      v_qty, v_unit_price, v_unit_cost, 0, 0, v_item->>'notes'
    ) RETURNING id INTO v_order_item_id;

    IF v_item ? 'addon_ids' AND jsonb_typeof(v_item->'addon_ids') = 'array' THEN
      FOR v_addon_id IN SELECT (val #>> '{}')::UUID FROM jsonb_array_elements(v_item->'addon_ids') AS val LOOP
        SELECT * INTO v_addon FROM public.product_addons
        WHERE id = v_addon_id AND business_id = v_table.business_id AND is_active = true;
        IF FOUND THEN
          v_addons_total := v_addons_total + v_addon.price;
          INSERT INTO public.order_item_addons (
            business_id, order_item_id, addon_id, addon_name, price, cost
          ) VALUES (
            v_table.business_id, v_order_item_id, v_addon.id, v_addon.name, v_addon.price, v_addon.estimated_cost
          );
        END IF;
      END LOOP;
    END IF;

    v_line_total := (v_unit_price + v_addons_total) * v_qty;
    UPDATE public.order_items SET addons_total = v_addons_total, line_total = v_line_total WHERE id = v_order_item_id;
    v_subtotal := v_subtotal + v_line_total;
  END LOOP;

  IF v_subtotal <= 0 THEN
    RAISE EXCEPTION 'El pedido debe contener al menos un producto válido';
  END IF;

  UPDATE public.orders
  SET subtotal = v_subtotal, total_amount = v_subtotal
  WHERE id = v_order_id;

  UPDATE public.tables
  SET
    status = 'pending_order',
    current_order_id = v_order_id,
    opened_at = COALESCE(opened_at, now())
  WHERE id = v_table.id;

  INSERT INTO public.order_status_history (business_id, order_id, new_status, notes)
  VALUES (v_table.business_id, v_order_id, v_initial_status, 'Pedido enviado desde QR Mesa ' || v_table.table_number);

  IF v_initial_status = 'confirmed' THEN
    PERFORM public.deduct_order_inventory(v_order_id);
  END IF;

  INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
  VALUES (
    v_table.business_id, 'waiter',
    'Nuevo pedido QR - ' || v_table.name,
    'Pedido #' || v_order_number || ' por ' || v_subtotal,
    'info', 'order', v_order_id
  );

  RETURN jsonb_build_object('status', 'ok', 'order_id', v_order_id, 'order_number', v_order_number, 'total_amount', v_subtotal);
END;
$$;

CREATE OR REPLACE FUNCTION public.qr_table_action(
  p_qr_token TEXT,
  p_action TEXT -- 'call_waiter' | 'request_bill'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_table RECORD;
BEGIN
  SELECT * INTO v_table FROM public.tables WHERE qr_token = p_qr_token AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mesa no encontrada';
  END IF;

  IF p_action = 'call_waiter' THEN
    IF v_table.current_order_id IS NOT NULL THEN
      UPDATE public.orders SET waiter_called = true WHERE id = v_table.current_order_id;
    END IF;
    INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
    VALUES (v_table.business_id, 'waiter', 'Llamado de mesa: ' || v_table.name, 'El cliente solicita atención en ' || v_table.name, 'warning', 'table', v_table.id);
  ELSIF p_action = 'request_bill' THEN
    IF v_table.current_order_id IS NOT NULL THEN
      UPDATE public.orders SET bill_requested = true WHERE id = v_table.current_order_id;
    END IF;
    UPDATE public.tables SET status = 'awaiting_payment' WHERE id = v_table.id;
    INSERT INTO public.notifications (business_id, target_role, title, message, type, reference_type, reference_id)
    VALUES (v_table.business_id, 'cashier', 'Cuenta solicitada: ' || v_table.name, 'El cliente en ' || v_table.name || ' solicitó la cuenta.', 'info', 'table', v_table.id);
  ELSE
    RAISE EXCEPTION 'Acción no válida';
  END IF;

  RETURN jsonb_build_object('status', 'ok');
END;
$$;
