# Base de Datos PostgreSQL y Políticas RLS

## 1. Tablas del sistema (`supabase/migrations/202612090001_initial_schema.sql`)

| Tabla | Propósito | Restricciones clave |
| --- | --- | --- |
| `profiles` | Datos personales vinculados 1:1 a `auth.users` | Trigger `on_auth_user_created` crea el perfil automáticamente |
| `businesses` | Comercios registrados en CloudBodega | `slug` único, `currency = 'PEN'`, `owner_id` FK a `profiles` |
| `business_members` | Membresías de personal (`owner`, `employee`) | `UNIQUE (business_id, user_id)` |
| `categories` | Categorías de productos por negocio | `UNIQUE (business_id, name)` |
| `products` | Catálogo de productos del negocio | `price >= 0`, `stock >= 0`, `UNIQUE (business_id, sku)`, trigger bloquea `DELETE` si existen `order_items` |
| `orders` | Pedidos de clientes o mostrador | Estados `pending`, `prepared`, `delivered`, `cancelled`; `UNIQUE (business_id, order_number)` |
| `order_items` | Líneas del pedido con snapshot de nombre y precio | Preserva precios históricos ante cambios posteriores del producto |
| `stock_movements` | Auditoría inmutable de inventario | Tipos `inbound`, `outbound`, `adjustment`, `order_confirmation`, `cancellation_reversal` |
| `daily_sales_reports` | Resumen diario agregado por negocio | `UNIQUE (business_id, report_date)` |
| `business_invitations` | Invitaciones de empleados por correo | `token_hash` SHA-256 único, `expires_at`, `accepted_at` |

---

## 2. Funciones transaccionales (`supabase/migrations/202612090003_transactional_rpcs.sql`)

- **`create_business(...)`:** crea el negocio y registra al usuario autenticado como `owner` en `business_members` dentro de la misma transacción.
- **`record_inventory_movement(...)`:** bloquea la fila del producto (`FOR UPDATE`), impide `stock < 0` (`insufficient_stock`), actualiza `products.stock` e inserta en `stock_movements`.
- **`create_order(...)`:** verifica productos activos y stock inicial, recalcula `subtotal` y `total` exclusivamente con precios vigentes de PostgreSQL, genera `order_number` correlativo y crea `orders` + `order_items` en estado `pending`.
- **`update_order_status(...)`:** aplica transiciones válidas con bloqueo `FOR UPDATE` e idempotencia:
  - `pending -> prepared`: verifica stock nuevamente, descuenta inventario y registra `order_confirmation` en `stock_movements`.
  - `prepared -> delivered`: marca entrega.
  - `pending -> cancelled`: cancela sin tocar stock (puede ejecutarlo el cliente dueño del pedido).
  - `prepared -> cancelled`: restaura existencias y registra `cancellation_reversal` en `stock_movements`.
- **`accept_business_invitation(invite_token)`:** verifica sesión, hash SHA-256 del token, vigencia (`expires_at > now()`) y coincidencia exacta del correo del usuario autenticado.
- **`generate_daily_sales_summary(target_business, target_date)`:** calcula ventas entregadas y conteo de pedidos del día según `America/Lima` con `ON CONFLICT (business_id, report_date) DO UPDATE`.

---

## 3. Seguridad RLS (`supabase/migrations/202612090002_rls_policies.sql`)

Para evitar recursión en políticas sobre `business_members`, se utilizan dos funciones `SECURITY DEFINER` con `SET search_path = public, pg_temp`:
- `public.is_business_member(target_business uuid)`
- `public.is_business_owner(target_business uuid)`

Reglas aplicadas:
- **Aislamiento por negocio:** ningún miembro de un negocio puede leer ni escribir registros de otro negocio.
- **Protección de clientes:** los clientes solo ven y cancelan (en estado `pending`) sus propios pedidos (`customer_id = auth.uid()`), y en el catálogo público solo consultan productos con `is_active = true`.
- **Protección contra escalamiento de privilegios:** el usuario no puede modificarse el rol en `profiles` ni insertarse como `owner` en `business_members`.
- **Auditoría inmutable:** `stock_movements` no permite inserciones/actualizaciones directas desde PostgREST; toda modificación ocurre vía RPCs `SECURITY DEFINER`.
- **Storage (`storage.objects`):** lectura pública para el bucket `product-images` y escritura restringida al propietario cuya carpeta raíz coincide con su `business_id`.
