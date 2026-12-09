-- CloudBodega: Funciones transaccionales (RPCs)

-- 1. Crear negocio y asignar al creador como propietario en una única transacción
CREATE OR REPLACE FUNCTION public.create_business(
  business_name text,
  business_slug text,
  business_phone text DEFAULT NULL,
  business_address text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_uid uuid := auth.uid();
  new_business_id uuid;
  user_email text;
  user_full_name text;
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT email, COALESCE(NULLIF(trim(raw_user_meta_data ->> 'full_name'), ''), split_part(email, '@', 1), 'Propietario')
  INTO user_email, user_full_name
  FROM auth.users
  WHERE id = current_uid;

  INSERT INTO public.profiles (id, full_name, phone)
  VALUES (current_uid, left(user_full_name, 120), NULLIF(trim(business_phone), ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.businesses (name, slug, phone, address, email, owner_id, currency, timezone)
  VALUES (
    trim(business_name),
    trim(business_slug),
    NULLIF(trim(business_phone), ''),
    NULLIF(trim(business_address), ''),
    user_email,
    current_uid,
    'PEN',
    'America/Lima'
  )
  RETURNING id INTO new_business_id;

  INSERT INTO public.business_members (business_id, user_id, role, is_active)
  VALUES (new_business_id, current_uid, 'owner', true);

  RETURN new_business_id;
END;
$$;

-- 2. Registrar movimiento de inventario de forma atómica (sin stock negativo)
CREATE OR REPLACE FUNCTION public.record_inventory_movement(
  target_business uuid,
  target_product uuid,
  delta integer,
  kind text,
  note text DEFAULT NULL
)
RETURNS public.stock_movements
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_uid uuid := auth.uid();
  prev_stock integer;
  updated_stock integer;
  movement_row public.stock_movements;
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT public.is_business_member(target_business) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF kind NOT IN ('inbound', 'outbound', 'adjustment') THEN
    RAISE EXCEPTION 'invalid_movement_type';
  END IF;

  IF delta = 0 THEN
    RAISE EXCEPTION 'zero_delta_not_allowed';
  END IF;

  SELECT stock
  INTO prev_stock
  FROM public.products
  WHERE id = target_product
    AND business_id = target_business
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'product_not_found';
  END IF;

  updated_stock := prev_stock + delta;
  IF updated_stock < 0 THEN
    RAISE EXCEPTION 'insufficient_stock';
  END IF;

  UPDATE public.products
  SET stock = updated_stock, updated_at = now()
  WHERE id = target_product;

  INSERT INTO public.stock_movements (
    business_id,
    product_id,
    user_id,
    movement_type,
    quantity_delta,
    previous_stock,
    new_stock,
    notes
  )
  VALUES (
    target_business,
    target_product,
    current_uid,
    kind,
    delta,
    prev_stock,
    updated_stock,
    NULLIF(trim(note), '')
  )
  RETURNING * INTO movement_row;

  RETURN movement_row;
END;
$$;

-- 3. Crear pedido recalculando precios y totales exclusivamente en el servidor
CREATE OR REPLACE FUNCTION public.create_order(
  target_business uuid,
  buyer_name text,
  buyer_phone text,
  buyer_notes text DEFAULT NULL,
  requested_items jsonb DEFAULT '[]'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_uid uuid := auth.uid();
  is_staff boolean;
  new_order_id uuid;
  computed_subtotal numeric(12, 2) := 0;
  seq_count bigint;
  generated_number text;
  ord_num_type text;
  ord_num_identity text;
  ord_num_default text;
  item_record jsonb;
  v_product_id uuid;
  v_qty integer;
  prod_row record;
  line_subtotal numeric(12, 2);
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.businesses WHERE id = target_business) THEN
    RAISE EXCEPTION 'business_not_found';
  END IF;

  IF requested_items IS NULL OR jsonb_typeof(requested_items) <> 'array' OR jsonb_array_length(requested_items) = 0 THEN
    RAISE EXCEPTION 'empty_order_items';
  END IF;

  is_staff := public.is_business_member(target_business);

  -- Validar ítems y calcular subtotal desde precios vigentes en PostgreSQL
  FOR item_record IN SELECT * FROM jsonb_array_elements(requested_items)
  LOOP
    v_product_id := (item_record ->> 'product_id')::uuid;
    v_qty := (item_record ->> 'quantity')::integer;

    IF v_qty IS NULL OR v_qty <= 0 OR v_qty > 1000 THEN
      RAISE EXCEPTION 'invalid_quantity';
    END IF;

    SELECT id, name, price, stock, is_active
    INTO prod_row
    FROM public.products
    WHERE id = v_product_id
      AND business_id = target_business
    FOR SHARE;

    IF NOT FOUND OR prod_row.is_active = false THEN
      RAISE EXCEPTION 'product_unavailable';
    END IF;

    IF prod_row.stock < v_qty THEN
      RAISE EXCEPTION 'insufficient_stock';
    END IF;

    line_subtotal := round(prod_row.price * v_qty, 2);
    computed_subtotal := computed_subtotal + line_subtotal;
  END LOOP;

  SELECT data_type, is_identity, column_default
  INTO ord_num_type, ord_num_identity, ord_num_default
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'orders'
    AND column_name = 'order_number';

  IF ord_num_identity = 'YES' OR ord_num_default IS NOT NULL THEN
    INSERT INTO public.orders (
      business_id,
      customer_id,
      created_by,
      status,
      subtotal,
      total,
      customer_name,
      customer_phone,
      notes
    )
    VALUES (
      target_business,
      CASE WHEN is_staff THEN NULL ELSE current_uid END,
      current_uid,
      'pending',
      computed_subtotal,
      computed_subtotal,
      trim(buyer_name),
      trim(buyer_phone),
      NULLIF(trim(buyer_notes), '')
    )
    RETURNING id INTO new_order_id;
  ELSIF ord_num_type IN ('bigint', 'integer', 'smallint', 'numeric') THEN
    EXECUTE 'SELECT COALESCE(MAX(order_number::bigint), 0) + 1 FROM public.orders WHERE business_id = $1'
    INTO seq_count USING target_business;

    EXECUTE 'INSERT INTO public.orders (business_id, customer_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, notes)
             VALUES ($1, $2, $3, $4, ''pending'', $5, $6, $7, $8, $9) RETURNING id'
    INTO new_order_id
    USING target_business,
      CASE WHEN is_staff THEN NULL ELSE current_uid END,
      current_uid,
      seq_count,
      computed_subtotal,
      computed_subtotal,
      trim(buyer_name),
      trim(buyer_phone),
      NULLIF(trim(buyer_notes), '');
  ELSE
    SELECT COUNT(*) + 1 INTO seq_count
    FROM public.orders
    WHERE business_id = target_business;

    generated_number := 'CB-' || lpad(seq_count::text, 5, '0');

    EXECUTE 'INSERT INTO public.orders (business_id, customer_id, created_by, order_number, status, subtotal, total, customer_name, customer_phone, notes)
             VALUES ($1, $2, $3, $4, ''pending'', $5, $6, $7, $8, $9) RETURNING id'
    INTO new_order_id
    USING target_business,
      CASE WHEN is_staff THEN NULL ELSE current_uid END,
      current_uid,
      generated_number,
      computed_subtotal,
      computed_subtotal,
      trim(buyer_name),
      trim(buyer_phone),
      NULLIF(trim(buyer_notes), '');
  END IF;

  FOR item_record IN SELECT * FROM jsonb_array_elements(requested_items)
  LOOP
    v_product_id := (item_record ->> 'product_id')::uuid;
    v_qty := (item_record ->> 'quantity')::integer;

    SELECT id, name, price
    INTO prod_row
    FROM public.products
    WHERE id = v_product_id AND business_id = target_business;

    line_subtotal := round(prod_row.price * v_qty, 2);

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      quantity,
      unit_price,
      subtotal
    )
    VALUES (
      new_order_id,
      prod_row.id,
      prod_row.name,
      v_qty,
      prod_row.price,
      line_subtotal
    );
  END LOOP;

  RETURN new_order_id;
END;
$$;

-- 4. Actualizar estado de pedido con descuento/reversión transaccional e idempotente
CREATE OR REPLACE FUNCTION public.update_order_status(
  target_order uuid,
  next_status text
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_uid uuid := auth.uid();
  ord public.orders;
  is_staff boolean;
  item_rec record;
  prod_stock integer;
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF next_status NOT IN ('prepared', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'invalid_status';
  END IF;

  SELECT *
  INTO ord
  FROM public.orders
  WHERE id = target_order
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  is_staff := public.is_business_member(ord.business_id);

  -- El cliente solo puede cancelar su propio pedido mientras esté pendiente
  IF NOT is_staff THEN
    IF ord.customer_id = current_uid AND ord.status = 'pending' AND next_status = 'cancelled' THEN
      NULL;
    ELSE
      RAISE EXCEPTION 'forbidden';
    END IF;
  END IF;

  -- Idempotencia ante solicitudes repetidas
  IF ord.status = next_status THEN
    RETURN ord;
  END IF;

  -- Transiciones válidas:
  -- pending -> prepared | cancelled
  -- prepared -> delivered | cancelled
  IF ord.status = 'pending' AND next_status = 'prepared' THEN
    FOR item_rec IN
      SELECT product_id, quantity
      FROM public.order_items
      WHERE order_id = ord.id
      ORDER BY product_id
    LOOP
      SELECT stock
      INTO prod_stock
      FROM public.products
      WHERE id = item_rec.product_id AND business_id = ord.business_id
      FOR UPDATE;

      IF NOT FOUND OR prod_stock < item_rec.quantity THEN
        RAISE EXCEPTION 'insufficient_stock';
      END IF;

      UPDATE public.products
      SET stock = prod_stock - item_rec.quantity, updated_at = now()
      WHERE id = item_rec.product_id;

      INSERT INTO public.stock_movements (
        business_id,
        product_id,
        user_id,
        movement_type,
        quantity_delta,
        previous_stock,
        new_stock,
        reference_order_id,
        notes
      )
      VALUES (
        ord.business_id,
        item_rec.product_id,
        current_uid,
        'order_confirmation',
        -item_rec.quantity,
        prod_stock,
        prod_stock - item_rec.quantity,
        ord.id,
        'Descuento por preparación de pedido ' || COALESCE(ord.order_number::text, ord.id::text)
      );
    END LOOP;

    UPDATE public.orders
    SET status = 'prepared', prepared_at = now(), updated_at = now()
    WHERE id = ord.id
    RETURNING * INTO ord;

  ELSIF ord.status = 'prepared' AND next_status = 'delivered' THEN
    UPDATE public.orders
    SET status = 'delivered', delivered_at = now(), updated_at = now()
    WHERE id = ord.id
    RETURNING * INTO ord;

  ELSIF ord.status = 'pending' AND next_status = 'cancelled' THEN
    UPDATE public.orders
    SET status = 'cancelled', cancelled_at = now(), updated_at = now()
    WHERE id = ord.id
    RETURNING * INTO ord;

  ELSIF ord.status = 'prepared' AND next_status = 'cancelled' THEN
    FOR item_rec IN
      SELECT product_id, quantity
      FROM public.order_items
      WHERE order_id = ord.id
      ORDER BY product_id
    LOOP
      SELECT stock
      INTO prod_stock
      FROM public.products
      WHERE id = item_rec.product_id AND business_id = ord.business_id
      FOR UPDATE;

      IF FOUND THEN
        UPDATE public.products
        SET stock = prod_stock + item_rec.quantity, updated_at = now()
        WHERE id = item_rec.product_id;

        INSERT INTO public.stock_movements (
          business_id,
          product_id,
          user_id,
          movement_type,
          quantity_delta,
          previous_stock,
          new_stock,
          reference_order_id,
          notes
        )
        VALUES (
          ord.business_id,
          item_rec.product_id,
          current_uid,
          'cancellation_reversal',
          item_rec.quantity,
          prod_stock,
          prod_stock + item_rec.quantity,
          ord.id,
          'Reversión por cancelación de pedido ' || COALESCE(ord.order_number::text, ord.id::text)
        );
      END IF;
    END LOOP;

    UPDATE public.orders
    SET status = 'cancelled', cancelled_at = now(), updated_at = now()
    WHERE id = ord.id
    RETURNING * INTO ord;

  ELSE
    RAISE EXCEPTION 'invalid_status_transition';
  END IF;

  RETURN ord;
END;
$$;

-- 5. Aceptar invitación de empleado validando correo, expiración y hash SHA-256
CREATE OR REPLACE FUNCTION public.accept_business_invitation(invite_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_uid uuid := auth.uid();
  current_email text;
  computed_hash text;
  inv public.business_invitations;
BEGIN
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT email INTO current_email FROM auth.users WHERE id = current_uid;
  computed_hash := encode(digest(trim(invite_token), 'sha256'), 'hex');

  SELECT *
  INTO inv
  FROM public.business_invitations
  WHERE token_hash = computed_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'invitation_not_found';
  END IF;

  IF inv.accepted_at IS NOT NULL THEN
    RAISE EXCEPTION 'invitation_already_accepted';
  END IF;

  IF inv.expires_at <= now() THEN
    RAISE EXCEPTION 'invitation_expired';
  END IF;

  IF lower(inv.email) <> lower(COALESCE(current_email, '')) THEN
    RAISE EXCEPTION 'invitation_email_mismatch';
  END IF;

  INSERT INTO public.business_members (business_id, user_id, role, is_active)
  VALUES (inv.business_id, current_uid, inv.role, true)
  ON CONFLICT (business_id, user_id) DO UPDATE
  SET is_active = true, role = EXCLUDED.role;

  UPDATE public.business_invitations
  SET accepted_at = now()
  WHERE id = inv.id;

  RETURN inv.business_id;
END;
$$;

-- 6. Generar resumen diario de ventas por negocio y fecha (America/Lima)
CREATE OR REPLACE FUNCTION public.generate_daily_sales_summary(
  target_business uuid,
  target_date date
)
RETURNS public.daily_sales_reports
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  start_utc timestamptz := (target_date::text || ' 00:00:00 America/Lima')::timestamptz;
  end_utc timestamptz := start_utc + interval '1 day';
  v_total_sales numeric(12, 2);
  v_orders_count integer;
  v_delivered_count integer;
  report_row public.daily_sales_reports;
BEGIN
  SELECT
    COALESCE(SUM(total) FILTER (WHERE status = 'delivered'), 0)::numeric(12, 2),
    COUNT(*)::integer,
    COUNT(*) FILTER (WHERE status = 'delivered')::integer
  INTO v_total_sales, v_orders_count, v_delivered_count
  FROM public.orders
  WHERE business_id = target_business
    AND created_at >= start_utc
    AND created_at < end_utc;

  INSERT INTO public.daily_sales_reports (
    business_id,
    report_date,
    total_sales,
    orders_count,
    delivered_orders_count,
    generated_at
  )
  VALUES (
    target_business,
    target_date,
    v_total_sales,
    v_orders_count,
    v_delivered_count,
    now()
  )
  ON CONFLICT (business_id, report_date) DO UPDATE
  SET
    total_sales = EXCLUDED.total_sales,
    orders_count = EXCLUDED.orders_count,
    delivered_orders_count = EXCLUDED.delivered_orders_count,
    generated_at = now()
  RETURNING * INTO report_row;

  RETURN report_row;
END;
$$;
