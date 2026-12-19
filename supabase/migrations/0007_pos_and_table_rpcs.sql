-- ==============================================================================
-- UNDERWATER POS - Migración 0007: RPCs de POS, Mesas y Movimientos de Caja
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.create_staff_order(
  p_source order_source,
  p_table_id UUID DEFAULT NULL,
  p_customer_name TEXT DEFAULT NULL,
  p_customer_phone TEXT DEFAULT NULL,
  p_discount_amount NUMERIC DEFAULT 0,
  p_notes TEXT DEFAULT NULL,
  p_items JSONB DEFAULT '[]'::jsonb,
  p_payments JSONB DEFAULT '[]'::jsonb,
  p_cash_session_id UUID DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business_id UUID;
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
  v_total NUMERIC(12,2);
  v_order_item_id UUID;
  v_initial_status order_status;
  v_has_payments BOOLEAN;
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'cashier', 'waiter', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado para crear pedidos';
  END IF;

  v_business_id := public.current_user_business_id();
  IF v_business_id IS NULL THEN
    RAISE EXCEPTION 'Usuario sin establecimiento asignado';
  END IF;

  IF p_idempotency_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.orders WHERE idempotency_key = p_idempotency_key
  ) THEN
    SELECT id, order_number INTO v_order_id, v_order_number
    FROM public.orders WHERE idempotency_key = p_idempotency_key;
    RETURN jsonb_build_object('status', 'duplicate', 'order_id', v_order_id, 'order_number', v_order_number);
  END IF;

  v_has_payments := jsonb_array_length(COALESCE(p_payments, '[]'::jsonb)) > 0;
  v_initial_status := CASE WHEN p_source = 'pos' AND v_has_payments THEN 'confirmed'::order_status ELSE 'confirmed'::order_status END;

  INSERT INTO public.orders (
    business_id, table_id, source, status,
    waiter_id, cashier_id, customer_name, customer_phone,
    discount_amount, notes, idempotency_key
  ) VALUES (
    v_business_id, p_table_id, p_source, v_initial_status,
    CASE WHEN public.current_user_role() = 'waiter' THEN auth.uid() ELSE NULL END,
    CASE WHEN public.current_user_role() IN ('cashier', 'business_admin') THEN auth.uid() ELSE NULL END,
    p_customer_name, p_customer_phone,
    GREATEST(COALESCE(p_discount_amount, 0), 0), p_notes, p_idempotency_key
  ) RETURNING id, order_number INTO v_order_id, v_order_number;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := GREATEST((v_item->>'quantity')::INTEGER, 1);

    SELECT * INTO v_prod FROM public.products
    WHERE id = (v_item->>'product_id')::UUID AND business_id = v_business_id AND is_active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Producto no encontrado o inactivo';
    END IF;

    v_unit_price := v_prod.base_price;
    v_unit_cost := v_prod.estimated_cost;
    v_var := NULL;

    IF (v_item->>'variant_id') IS NOT NULL AND (v_item->>'variant_id') <> '' THEN
      SELECT * INTO v_var FROM public.product_variants
      WHERE id = (v_item->>'variant_id')::UUID AND product_id = v_prod.id;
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
      v_business_id, v_order_id, v_prod.id, v_var.id, v_prod.name, v_var.name,
      v_qty, v_unit_price, v_unit_cost, 0, 0, v_item->>'notes'
    ) RETURNING id INTO v_order_item_id;

    IF v_item ? 'addon_ids' AND jsonb_typeof(v_item->'addon_ids') = 'array' THEN
      FOR v_addon_id IN SELECT (val #>> '{}')::UUID FROM jsonb_array_elements(v_item->'addon_ids') AS val LOOP
        SELECT * INTO v_addon FROM public.product_addons
        WHERE id = v_addon_id AND business_id = v_business_id;
        IF FOUND THEN
          v_addons_total := v_addons_total + v_addon.price;
          INSERT INTO public.order_item_addons (
            business_id, order_item_id, addon_id, addon_name, price, cost
          ) VALUES (
            v_business_id, v_order_item_id, v_addon.id, v_addon.name, v_addon.price, v_addon.estimated_cost
          );
        END IF;
      END LOOP;
    END IF;

    v_line_total := (v_unit_price + v_addons_total) * v_qty;
    UPDATE public.order_items SET addons_total = v_addons_total, line_total = v_line_total WHERE id = v_order_item_id;
    v_subtotal := v_subtotal + v_line_total;
  END LOOP;

  IF v_subtotal <= 0 THEN
    RAISE EXCEPTION 'El pedido debe tener al menos un ítem válido';
  END IF;

  v_total := GREATEST(v_subtotal - GREATEST(COALESCE(p_discount_amount, 0), 0), 0);

  UPDATE public.orders
  SET subtotal = v_subtotal, total_amount = v_total
  WHERE id = v_order_id;

  INSERT INTO public.order_status_history (business_id, order_id, new_status, changed_by, notes)
  VALUES (v_business_id, v_order_id, v_initial_status, auth.uid(), 'Pedido creado desde ' || p_source::text);

  -- Descontar inventario automáticamente por receta
  PERFORM public.deduct_order_inventory(v_order_id);

  IF p_table_id IS NOT NULL THEN
    UPDATE public.tables
    SET status = 'pending_order', current_order_id = v_order_id, opened_at = COALESCE(opened_at, now())
    WHERE id = p_table_id AND business_id = v_business_id;
  END IF;

  -- Si hay pagos inmediatos (POS directo), registrarlos
  IF v_has_payments THEN
    PERFORM public.record_order_payment(v_order_id, p_payments, p_cash_session_id, p_idempotency_key);
  END IF;

  PERFORM public.log_audit_event(
    v_business_id, 'order_created', 'orders', v_order_id,
    NULL, jsonb_build_object('order_number', v_order_number, 'source', p_source, 'total', v_total)
  );

  RETURN jsonb_build_object('status', 'ok', 'order_id', v_order_id, 'order_number', v_order_number, 'total_amount', v_total);
END;
$$;

-- ------------------------------------------------------------------------------
-- Traslado de pedido entre mesas
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transfer_table_order(
  p_from_table_id UUID,
  p_to_table_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_from RECORD;
  v_to RECORD;
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'cashier', 'waiter', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  SELECT * INTO v_from FROM public.tables WHERE id = p_from_table_id FOR UPDATE;
  SELECT * INTO v_to FROM public.tables WHERE id = p_to_table_id FOR UPDATE;

  IF NOT FOUND OR v_from.business_id <> v_to.business_id THEN
    RAISE EXCEPTION 'Mesas inválidas';
  END IF;

  IF v_from.current_order_id IS NULL THEN
    RAISE EXCEPTION 'La mesa de origen no tiene pedido activo';
  END IF;

  IF v_to.current_order_id IS NOT NULL THEN
    RAISE EXCEPTION 'La mesa destino ya tiene un pedido activo';
  END IF;

  UPDATE public.orders SET table_id = v_to.id WHERE id = v_from.current_order_id;
  UPDATE public.tables SET status = v_from.status, current_order_id = v_from.current_order_id, opened_at = v_from.opened_at WHERE id = v_to.id;
  UPDATE public.tables SET status = 'available', current_order_id = NULL, opened_at = NULL WHERE id = v_from.id;

  PERFORM public.log_audit_event(
    v_from.business_id, 'table_transfer', 'tables', v_from.current_order_id,
    jsonb_build_object('from_table', v_from.table_number),
    jsonb_build_object('to_table', v_to.table_number)
  );

  RETURN jsonb_build_object('status', 'ok');
END;
$$;

-- ------------------------------------------------------------------------------
-- Registro de movimiento de caja (entrada/salida) actualizando totales de sesión
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_cash_movement(
  p_session_id UUID,
  p_movement_type TEXT,
  p_amount NUMERIC,
  p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session RECORD;
BEGIN
  IF NOT public.has_any_role(ARRAY['business_admin', 'cashier', 'superadmin']::app_role[]) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  IF p_movement_type NOT IN ('inflow', 'outflow') OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Movimiento inválido';
  END IF;

  SELECT * INTO v_session FROM public.cash_sessions WHERE id = p_session_id FOR UPDATE;
  IF NOT FOUND OR v_session.status <> 'open' THEN
    RAISE EXCEPTION 'Sesión de caja no encontrada o ya cerrada';
  END IF;

  INSERT INTO public.cash_movements (business_id, cash_session_id, movement_type, amount, reason, created_by)
  VALUES (v_session.business_id, p_session_id, p_movement_type, p_amount, p_reason, auth.uid());

  UPDATE public.cash_sessions
  SET
    total_inflows = total_inflows + CASE WHEN p_movement_type = 'inflow' THEN p_amount ELSE 0 END,
    total_outflows = total_outflows + CASE WHEN p_movement_type = 'outflow' THEN p_amount ELSE 0 END,
    expected_cash = opening_amount + total_sales_cash
      + (total_inflows + CASE WHEN p_movement_type = 'inflow' THEN p_amount ELSE 0 END)
      - (total_outflows + CASE WHEN p_movement_type = 'outflow' THEN p_amount ELSE 0 END)
  WHERE id = p_session_id;

  PERFORM public.log_audit_event(
    v_session.business_id, 'cash_movement_' || p_movement_type, 'cash', p_session_id,
    NULL, jsonb_build_object('amount', p_amount, 'reason', p_reason)
  );

  RETURN jsonb_build_object('status', 'ok');
END;
$$;
