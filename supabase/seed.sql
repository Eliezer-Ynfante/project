-- CloudBodega: Datos de demostración (SOLO ENTORNO DE DESARROLLO / PRUEBAS)
-- No mezclar con datos comerciales reales.
-- Nota: Requiere al menos un usuario registrado en auth.users para asignar owner_id.

DO $$
DECLARE
  demo_owner_id uuid;
  demo_business_id uuid;
  cat_abarrotes uuid;
  cat_bebidas uuid;
  cat_limpieza uuid;
  cat_snacks uuid;
  p1 uuid; p2 uuid; p3 uuid; p4 uuid;
  o_pending uuid; o_prepared uuid; o_delivered uuid; o_cancelled uuid;
  ord_num_type text;
  ord_num_identity text;
  ord_num_default text;
  next_num bigint;
BEGIN
  SELECT id INTO demo_owner_id FROM auth.users ORDER BY created_at ASC LIMIT 1;

  IF demo_owner_id IS NULL THEN
    RAISE NOTICE 'Seed omitido: crea primero un usuario en Supabase Auth para asociar la bodega de demostración.';
    RETURN;
  END IF;

  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (demo_owner_id, 'Pepe Mendoza (Demo)', '+51 944 123 456')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.businesses (name, slug, description, address, phone, email, owner_id)
  VALUES (
    'Bodega Don Pepe (Demo)',
    'bodega-don-pepe-demo',
    'Bodega demostrativa de abarrotes, bebidas y artículos del hogar en Trujillo.',
    'Jr. Pizarro 412, Trujillo, La Libertad',
    '+51 944 123 456',
    'demo@cloudbodega.local',
    demo_owner_id
  )
  ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
  RETURNING id INTO demo_business_id;

  INSERT INTO public.business_members (business_id, user_id, role, is_active)
  VALUES (demo_business_id, demo_owner_id, 'owner', true)
  ON CONFLICT (business_id, user_id) DO NOTHING;

  INSERT INTO public.categories (business_id, name, description)
  VALUES (demo_business_id, 'Abarrotes', 'Productos básicos de despensa')
  ON CONFLICT (business_id, name) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO cat_abarrotes;

  INSERT INTO public.categories (business_id, name, description)
  VALUES (demo_business_id, 'Bebidas', 'Gaseosas, aguas, jugos y lácteos')
  ON CONFLICT (business_id, name) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO cat_bebidas;

  INSERT INTO public.categories (business_id, name, description)
  VALUES (demo_business_id, 'Limpieza', 'Detergentes, lejías y cuidado del hogar')
  ON CONFLICT (business_id, name) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO cat_limpieza;

  INSERT INTO public.categories (business_id, name, description)
  VALUES (demo_business_id, 'Snacks', 'Galletas, chocolates y piqueos')
  ON CONFLICT (business_id, name) DO UPDATE SET description = EXCLUDED.description
  RETURNING id INTO cat_snacks;

  -- 14 productos de ejemplo (incluyendo varios con stock bajo <= min_stock)
  INSERT INTO public.products (business_id, category_id, name, sku, description, price, cost_price, stock, min_stock, is_active)
  VALUES
    (demo_business_id, cat_abarrotes, 'Arroz Extra Costeño 1 kg', 'AB-001', 'Arroz superior seleccionado bolsa 1 kg', 5.20, 4.10, 48, 12, true),
    (demo_business_id, cat_abarrotes, 'Azúcar Rubia Cartavio 1 kg', 'AB-002', 'Azúcar rubia doméstica', 4.30, 3.40, 8, 10, true),
    (demo_business_id, cat_abarrotes, 'Aceite Vegetal Primor 900 ml', 'AB-003', 'Botella de aceite vegetal', 9.80, 7.90, 22, 8, true),
    (demo_business_id, cat_abarrotes, 'Fideos Spaghetti Don Vittorio 500 g', 'AB-004', 'Pasta larga de sémola', 3.60, 2.70, 5, 10, true),
    (demo_business_id, cat_abarrotes, 'Atún Filete Florida 170 g', 'AB-005', 'Conserva de atún en aceite vegetal', 6.50, 5.10, 30, 10, true),
    (demo_business_id, cat_bebidas, 'Gaseosa Inca Kola 1.5 L', 'BE-001', 'Botella no retornable', 7.50, 5.60, 26, 8, true),
    (demo_business_id, cat_bebidas, 'Agua Mineral San Mateo 600 ml', 'BE-002', 'Agua sin gas', 2.00, 1.20, 60, 15, true),
    (demo_business_id, cat_bebidas, 'Leche Evaporada Gloria 400 g', 'BE-003', 'Lata azul tradicional', 4.50, 3.70, 6, 12, true),
    (demo_business_id, cat_limpieza, 'Detergente Bolívar Floral 750 g', 'LI-001', 'Detergente en polvo', 8.90, 7.00, 18, 6, true),
    (demo_business_id, cat_limpieza, 'Lejía Clorox Tradicional 1 L', 'LI-002', 'Desinfectante multiusos', 5.40, 4.00, 3, 6, true),
    (demo_business_id, cat_limpieza, 'Papel Higiénico Suave x 4 rollos', 'LI-003', 'Doble hoja', 6.20, 4.80, 24, 8, true),
    (demo_business_id, cat_snacks, 'Galletas Soda Field 6 pack', 'SN-001', 'Paquete familiar', 4.80, 3.50, 32, 10, true),
    (demo_business_id, cat_snacks, 'Papas Lays Clásicas 85 g', 'SN-002', 'Bolsa mediana', 4.50, 3.20, 4, 8, true),
    (demo_business_id, cat_snacks, 'Chocolate Sublime Clásico 30 g', 'SN-003', 'Tableta con maní', 2.20, 1.50, 40, 10, true)
  ON CONFLICT (business_id, sku) DO NOTHING;

  SELECT id INTO p1 FROM public.products WHERE business_id = demo_business_id AND sku = 'AB-001';
  SELECT id INTO p2 FROM public.products WHERE business_id = demo_business_id AND sku = 'BE-001';
  SELECT id INTO p3 FROM public.products WHERE business_id = demo_business_id AND sku = 'LI-001';
  SELECT id INTO p4 FROM public.products WHERE business_id = demo_business_id AND sku = 'SN-001';

  -- Insertar pedidos demostrativos adaptándose automáticamente al tipo de order_number (bigint o text)
  IF NOT EXISTS (SELECT 1 FROM public.orders WHERE business_id = demo_business_id) THEN
    SELECT data_type, is_identity, column_default
    INTO ord_num_type, ord_num_identity, ord_num_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'orders'
      AND column_name = 'order_number';

    IF ord_num_identity = 'YES' OR ord_num_default IS NOT NULL THEN
      INSERT INTO public.orders (business_id, created_by, status, subtotal, total, customer_name, customer_phone, notes)
      VALUES (demo_business_id, demo_owner_id, 'pending', 17.90, 17.90, 'Lucía Paredes (Demo)', '949111222', 'Recoger en tienda a las 6 pm')
      RETURNING id INTO o_pending;

      INSERT INTO public.orders (business_id, created_by, status, subtotal, total, customer_name, customer_phone, prepared_at)
      VALUES (demo_business_id, demo_owner_id, 'prepared', 13.70, 13.70, 'Carlos Ríos (Demo)', '948333444', now() - interval '2 hours')
      RETURNING id INTO o_prepared;

      INSERT INTO public.orders (business_id, created_by, status, subtotal, total, customer_name, customer_phone, prepared_at, delivered_at, created_at)
      VALUES (demo_business_id, demo_owner_id, 'delivered', 22.70, 22.70, 'María Quispe (Demo)', '947555666', now() - interval '1 day', now() - interval '22 hours', now() - interval '1 day')
      RETURNING id INTO o_delivered;

      INSERT INTO public.orders (business_id, created_by, status, subtotal, total, customer_name, customer_phone, cancelled_at)
      VALUES (demo_business_id, demo_owner_id, 'cancelled', 7.50, 7.50, 'Jorge Chávez (Demo)', '946777888', now() - interval '3 hours')
      RETURNING id INTO o_cancelled;

    ELSIF ord_num_type IN ('bigint', 'integer', 'smallint', 'numeric') THEN
      EXECUTE 'SELECT COALESCE(MAX(order_number::bigint), 1000) FROM public.orders' INTO next_num;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, notes)
               VALUES ($1, $2, $3, ''pending'', 17.90, 17.90, ''Lucía Paredes (Demo)'', ''949111222'', ''Recoger en tienda a las 6 pm'') RETURNING id'
      INTO o_pending USING demo_business_id, demo_owner_id, next_num + 1;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, prepared_at)
               VALUES ($1, $2, $3, ''prepared'', 13.70, 13.70, ''Carlos Ríos (Demo)'', ''948333444'', now() - interval ''2 hours'') RETURNING id'
      INTO o_prepared USING demo_business_id, demo_owner_id, next_num + 2;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, prepared_at, delivered_at, created_at)
               VALUES ($1, $2, $3, ''delivered'', 22.70, 22.70, ''María Quispe (Demo)'', ''947555666'', now() - interval ''1 day'', now() - interval ''22 hours'', now() - interval ''1 day'') RETURNING id'
      INTO o_delivered USING demo_business_id, demo_owner_id, next_num + 3;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, cancelled_at)
               VALUES ($1, $2, $3, ''cancelled'', 7.50, 7.50, ''Jorge Chávez (Demo)'', ''946777888'', now() - interval ''3 hours'') RETURNING id'
      INTO o_cancelled USING demo_business_id, demo_owner_id, next_num + 4;

    ELSE
      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, notes)
               VALUES ($1, $2, ''CB-DEMO-001'', ''pending'', 17.90, 17.90, ''Lucía Paredes (Demo)'', ''949111222'', ''Recoger en tienda a las 6 pm'') RETURNING id'
      INTO o_pending USING demo_business_id, demo_owner_id;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, prepared_at)
               VALUES ($1, $2, ''CB-DEMO-002'', ''prepared'', 13.70, 13.70, ''Carlos Ríos (Demo)'', ''948333444'', now() - interval ''2 hours'') RETURNING id'
      INTO o_prepared USING demo_business_id, demo_owner_id;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, prepared_at, delivered_at, created_at)
               VALUES ($1, $2, ''CB-DEMO-003'', ''delivered'', 22.70, 22.70, ''María Quispe (Demo)'', ''947555666'', now() - interval ''1 day'', now() - interval ''22 hours'', now() - interval ''1 day'') RETURNING id'
      INTO o_delivered USING demo_business_id, demo_owner_id;

      EXECUTE 'INSERT INTO public.orders (business_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, cancelled_at)
               VALUES ($1, $2, ''CB-DEMO-004'', ''cancelled'', 7.50, 7.50, ''Jorge Chávez (Demo)'', ''946777888'', now() - interval ''3 hours'') RETURNING id'
      INTO o_cancelled USING demo_business_id, demo_owner_id;
    END IF;

    INSERT INTO public.order_items (order_id, product_id, product_name, quantity, unit_price, subtotal)
    VALUES
      (o_pending, p1, 'Arroz Extra Costeño 1 kg', 2, 5.20, 10.40),
      (o_pending, p2, 'Gaseosa Inca Kola 1.5 L', 1, 7.50, 7.50),
      (o_prepared, p3, 'Detergente Bolívar Floral 750 g', 1, 8.90, 8.90),
      (o_prepared, p4, 'Galletas Soda Field 6 pack', 1, 4.80, 4.80),
      (o_delivered, p1, 'Arroz Extra Costeño 1 kg', 3, 5.20, 15.60),
      (o_delivered, p2, 'Gaseosa Inca Kola 1.5 L', 1, 7.10, 7.10),
      (o_cancelled, p2, 'Gaseosa Inca Kola 1.5 L', 1, 7.50, 7.50);

    INSERT INTO public.stock_movements (business_id, product_id, user_id, movement_type, quantity_delta, previous_stock, new_stock, notes)
    VALUES
      (demo_business_id, p1, demo_owner_id, 'inbound', 48, 0, 48, 'Carga inicial de demostración'),
      (demo_business_id, p2, demo_owner_id, 'inbound', 26, 0, 26, 'Carga inicial de demostración');
  END IF;
END $$;
