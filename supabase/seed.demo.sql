// Datos iniciales de prueba y demostración (SEPARADOS de las migraciones de producción).
-- Ejecutar manualmente en entorno de desarrollo o pruebas, NUNCA en producción.

DO $$
DECLARE
  v_biz_id UUID := '11111111-1111-1111-1111-111111111111';
  v_cat_granizados UUID := gen_random_uuid();
  v_cat_bebidas UUID := gen_random_uuid();
  v_cat_adiciones UUID := gen_random_uuid();
  v_sup_id UUID := gen_random_uuid();
  v_ing_fresa UUID := gen_random_uuid();
  v_ing_azucar UUID := gen_random_uuid();
  v_ing_hielo UUID := gen_random_uuid();
  v_ing_vaso UUID := gen_random_uuid();
  v_ing_tapa UUID := gen_random_uuid();
  v_prod_fresa UUID := gen_random_uuid();
  v_rec_fresa UUID := gen_random_uuid();
BEGIN
  INSERT INTO businesses (id, name, slug, tax_id, phone, email, address, status, plan)
  VALUES (v_biz_id, 'UNDERWATER Sede Principal', 'underwater-principal', '900123456-7', '3001234567', 'contacto@underwater.com', 'Calle del Océano #12-34', 'active', 'pro')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO business_settings (business_id, wifi_ssid, wifi_password, currency, tax_rate, allow_qr_ordering)
  VALUES (v_biz_id, 'UNDERWATER_GUEST', 'Oceano2026', 'COP', 0, true)
  ON CONFLICT (business_id) DO NOTHING;

  INSERT INTO cash_registers (business_id, name) VALUES (v_biz_id, 'Caja Principal') ON CONFLICT DO NOTHING;

  INSERT INTO categories (id, business_id, name, description, sort_order) VALUES
    (v_cat_granizados, v_biz_id, 'Granizados', 'Granizados artesanales con pulpa natural', 1),
    (v_cat_bebidas, v_biz_id, 'Bebidas Frías', 'Sodas saborizadas, jugos y malteadas', 2),
    (v_cat_adiciones, v_biz_id, 'Adiciones', 'Toppings, lecherita, gomitas y extras', 3);

  INSERT INTO suppliers (id, business_id, name, contact_name, phone, email)
  VALUES (v_sup_id, v_biz_id, 'Frutas & Pulpa del Pacífico', 'Carlos Marino', '3109876543', 'ventas@frutaspacifico.com');

  INSERT INTO ingredients (id, business_id, supplier_id, name, unit, min_stock, unit_cost) VALUES
    (v_ing_fresa, v_biz_id, v_sup_id, 'Pulpa de Fresa', 'g', 1000, 18),
    (v_ing_azucar, v_biz_id, v_sup_id, 'Azúcar Refinada', 'g', 1000, 5),
    (v_ing_hielo, v_biz_id, v_sup_id, 'Hielo Triturado', 'g', 5000, 2),
    (v_ing_vaso, v_biz_id, v_sup_id, 'Vaso 16oz UNDERWATER', 'und', 50, 350),
    (v_ing_tapa, v_biz_id, v_sup_id, 'Tapa Domo 16oz', 'und', 50, 150);

  INSERT INTO inventory (business_id, ingredient_id, quantity) VALUES
    (v_biz_id, v_ing_fresa, 5000),
    (v_biz_id, v_ing_azucar, 4000),
    (v_biz_id, v_ing_hielo, 25000),
    (v_biz_id, v_ing_vaso, 300),
    (v_biz_id, v_ing_tapa, 300);

  INSERT INTO products (id, business_id, category_id, name, description, base_price, estimated_cost, is_featured)
  VALUES (v_prod_fresa, v_biz_id, v_cat_granizados, 'Granizado de Fresa Oceánica', 'Refrescante granizado con pulpa natural de fresa y toque cítrico.', 12000, 2950, true);

  INSERT INTO product_variants (business_id, product_id, name, price_delta, cost_delta, sort_order) VALUES
    (v_biz_id, v_prod_fresa, 'Mediano 16oz', 0, 0, 1),
    (v_biz_id, v_prod_fresa, 'Grande 22oz', 3500, 800, 2);

  INSERT INTO product_addons (business_id, product_id, name, price, estimated_cost) VALUES
    (v_biz_id, NULL, 'Leche Condensada', 2000, 450),
    (v_biz_id, NULL, 'Chamoy & Tajín', 2500, 500);

  INSERT INTO recipes (id, business_id, product_id, yield_qty)
  VALUES (v_rec_fresa, v_biz_id, v_prod_fresa, 1);

  INSERT INTO recipe_items (business_id, recipe_id, ingredient_id, quantity, unit) VALUES
    (v_biz_id, v_rec_fresa, v_ing_fresa, 100, 'g'),
    (v_biz_id, v_rec_fresa, v_ing_azucar, 30, 'g'),
    (v_biz_id, v_rec_fresa, v_ing_hielo, 250, 'g'),
    (v_biz_id, v_rec_fresa, v_ing_vaso, 1, 'und'),
    (v_biz_id, v_rec_fresa, v_ing_tapa, 1, 'und');

  INSERT INTO tables (business_id, table_number, name, capacity) VALUES
    (v_biz_id, 1, 'Mesa 1 - Coral', 4),
    (v_biz_id, 2, 'Mesa 2 - Arrecife', 4),
    (v_biz_id, 3, 'Mesa 3 - Marea', 2),
    (v_biz_id, 4, 'Mesa 4 - Abisal', 6);
END $$;
