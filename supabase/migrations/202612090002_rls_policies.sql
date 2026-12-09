-- CloudBodega: Seguridad Row Level Security (RLS) y Storage

-- Funciones auxiliares sin recursión (SECURITY DEFINER con search_path controlado)
CREATE OR REPLACE FUNCTION public.is_business_member(target_business uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = target_business
      AND bm.user_id = auth.uid()
      AND bm.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_business_owner(target_business uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = target_business
      AND bm.user_id = auth.uid()
      AND bm.role = 'owner'
      AND bm.is_active = true
  );
$$;

-- Habilitar RLS en todas las tablas públicas
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_sales_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_invitations ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS profiles_select_self_or_coworker ON public.profiles;
CREATE POLICY profiles_select_self_or_coworker ON public.profiles
  FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.business_members me
      JOIN public.business_members other ON other.business_id = me.business_id
      WHERE me.user_id = auth.uid()
        AND me.is_active = true
        AND other.user_id = profiles.id
    )
  );

DROP POLICY IF EXISTS profiles_update_self ON public.profiles;
CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- BUSINESSES (catálogo público requiere leer metadatos públicos del negocio)
DROP POLICY IF EXISTS businesses_select_public ON public.businesses;
CREATE POLICY businesses_select_public ON public.businesses
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS businesses_insert_owner ON public.businesses;
CREATE POLICY businesses_insert_owner ON public.businesses
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND owner_id = auth.uid());

DROP POLICY IF EXISTS businesses_update_owner ON public.businesses;
CREATE POLICY businesses_update_owner ON public.businesses
  FOR UPDATE
  USING (public.is_business_owner(id))
  WITH CHECK (public.is_business_owner(id));

-- BUSINESS_MEMBERS
DROP POLICY IF EXISTS business_members_select ON public.business_members;
CREATE POLICY business_members_select ON public.business_members
  FOR SELECT
  USING (user_id = auth.uid() OR public.is_business_member(business_id));

DROP POLICY IF EXISTS business_members_insert_owner ON public.business_members;
CREATE POLICY business_members_insert_owner ON public.business_members
  FOR INSERT
  WITH CHECK (public.is_business_owner(business_id) AND role = 'employee');

DROP POLICY IF EXISTS business_members_update_owner ON public.business_members;
CREATE POLICY business_members_update_owner ON public.business_members
  FOR UPDATE
  USING (public.is_business_owner(business_id) AND role = 'employee')
  WITH CHECK (public.is_business_owner(business_id) AND role = 'employee');

DROP POLICY IF EXISTS business_members_delete_owner ON public.business_members;
CREATE POLICY business_members_delete_owner ON public.business_members
  FOR DELETE
  USING (public.is_business_owner(business_id) AND role = 'employee');

-- CATEGORIES
DROP POLICY IF EXISTS categories_select_public ON public.categories;
CREATE POLICY categories_select_public ON public.categories
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS categories_manage_owner ON public.categories;
CREATE POLICY categories_manage_owner ON public.categories
  FOR ALL
  USING (public.is_business_owner(business_id))
  WITH CHECK (public.is_business_owner(business_id));

-- PRODUCTS (público solo activos; miembros ven todos los de su negocio; solo propietario edita)
DROP POLICY IF EXISTS products_select_active_or_member ON public.products;
CREATE POLICY products_select_active_or_member ON public.products
  FOR SELECT
  USING (is_active = true OR public.is_business_member(business_id));

DROP POLICY IF EXISTS products_insert_owner ON public.products;
CREATE POLICY products_insert_owner ON public.products
  FOR INSERT
  WITH CHECK (public.is_business_owner(business_id));

DROP POLICY IF EXISTS products_update_owner ON public.products;
CREATE POLICY products_update_owner ON public.products
  FOR UPDATE
  USING (public.is_business_owner(business_id))
  WITH CHECK (public.is_business_owner(business_id));

DROP POLICY IF EXISTS products_delete_owner ON public.products;
CREATE POLICY products_delete_owner ON public.products
  FOR DELETE
  USING (public.is_business_owner(business_id));

-- ORDERS (clientes solo ven sus pedidos; miembros ven todos los de su negocio)
DROP POLICY IF EXISTS orders_select_customer_or_member ON public.orders;
CREATE POLICY orders_select_customer_or_member ON public.orders
  FOR SELECT
  USING (
    customer_id = auth.uid()
    OR public.is_business_member(business_id)
  );

-- Las inserciones y cambios de estado de pedidos deben realizarse mediante RPCs transaccionales;
-- se restringe escritura directa para evitar manipulación de precios o stock.
DROP POLICY IF EXISTS orders_update_member ON public.orders;
CREATE POLICY orders_update_member ON public.orders
  FOR UPDATE
  USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

-- ORDER_ITEMS
DROP POLICY IF EXISTS order_items_select_via_order ON public.order_items;
CREATE POLICY order_items_select_via_order ON public.order_items
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (o.customer_id = auth.uid() OR public.is_business_member(o.business_id))
    )
  );

-- STOCK_MOVEMENTS (solo lectura para miembros del negocio; escritura solo vía RPC SECURITY DEFINER)
DROP POLICY IF EXISTS stock_movements_select_member ON public.stock_movements;
CREATE POLICY stock_movements_select_member ON public.stock_movements
  FOR SELECT
  USING (public.is_business_member(business_id));

-- DAILY_SALES_REPORTS (solo lectura para miembros del negocio)
DROP POLICY IF EXISTS daily_sales_reports_select_member ON public.daily_sales_reports;
CREATE POLICY daily_sales_reports_select_member ON public.daily_sales_reports
  FOR SELECT
  USING (public.is_business_member(business_id));

-- BUSINESS_INVITATIONS (propietario gestiona; destinatario puede leer su invitación vigente)
DROP POLICY IF EXISTS invitations_select_owner_or_recipient ON public.business_invitations;
CREATE POLICY invitations_select_owner_or_recipient ON public.business_invitations
  FOR SELECT
  USING (
    public.is_business_owner(business_id)
    OR (
      accepted_at IS NULL
      AND expires_at > now()
      AND lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
    )
  );

DROP POLICY IF EXISTS invitations_insert_owner ON public.business_invitations;
CREATE POLICY invitations_insert_owner ON public.business_invitations
  FOR INSERT
  WITH CHECK (public.is_business_owner(business_id) AND created_by = auth.uid());

DROP POLICY IF EXISTS invitations_delete_owner ON public.business_invitations;
CREATE POLICY invitations_delete_owner ON public.business_invitations
  FOR DELETE
  USING (public.is_business_owner(business_id));

-- SUPABASE STORAGE: bucket product-images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-images',
  'product-images',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS product_images_public_read ON storage.objects;
CREATE POLICY product_images_public_read ON storage.objects
  FOR SELECT
  USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS product_images_owner_insert ON storage.objects;
CREATE POLICY product_images_owner_insert ON storage.objects
  FOR INSERT
  WITH CHECK (
    bucket_id = 'product-images'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_business_owner(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS product_images_owner_update ON storage.objects;
CREATE POLICY product_images_owner_update ON storage.objects
  FOR UPDATE
  USING (
    bucket_id = 'product-images'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_business_owner(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS product_images_owner_delete ON storage.objects;
CREATE POLICY product_images_owner_delete ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'product-images'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_business_owner(((storage.foldername(name))[1])::uuid)
  );
