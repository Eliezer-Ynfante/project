# Respaldos y Recuperación ante Desastres — CloudBodega

> **Nota importante:** Este documento define procedimientos operativos y objetivos académicos iniciales (**RTO objetivo: hasta 4 horas**, **RPO objetivo: hasta 24 horas**). Dichos valores son objetivos de diseño y **no constituyen garantías contractuales**. No se asume la ejecución de respaldos automáticos hasta que hayan sido habilitados y verificados en la consola de Supabase según el plan contratado.

---

## 1. Separación entre Base de Datos y Storage

En Supabase, los respaldos de PostgreSQL **no incluyen los archivos almacenados en Supabase Storage** (como las imágenes del bucket `product-images`):

1. **Base de datos PostgreSQL:** contiene tablas transaccionales, esquema, funciones RPC, políticas RLS y registros de `auth.users`.
2. **Supabase Storage (`product-images`):** almacena objetos binarios (imágenes de productos). Requiere respaldo independiente mediante sincronización o exportación de objetos.

---

## 2. Respaldos disponibles según el plan de Supabase

- **Plan Free:** no incluye respaldos diarios automáticos gestionados ni Point-in-Time Recovery (PITR) en la consola. Es obligatorio realizar exportaciones manuales periódicas (`pg_dump`).
- **Plan Pro:** incluye respaldos diarios automáticos (con retención según plan) y opción de habilitar PITR como complemento de pago según requerimiento de RPO.

---

## 3. Exportaciones manuales de PostgreSQL

Se recomienda programar exportaciones lógicas periódicas en un entorno seguro fuera del repositorio:

```bash
# Respaldo completo (esquema + datos de negocio) usando la cadena de conexión directa/pooler de Supabase
pg_dump "postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="cloudbodega_$(date +%Y%m%d_%H%M).dump"
```

---

## 4. Restauración de la base de datos

1. Crear o limpiar una base de datos destino en Supabase (preferentemente validando primero en un entorno de staging).
2. Aplicar primero las migraciones oficiales si se parte de un proyecto limpio, o restaurar el archivo `.dump`:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl \
     --dbname="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@..." \
     cloudbodega_YYYYMMDD_HHMM.dump
   ```
3. Verificar que RLS siga habilitado en todas las tablas (`supabase/migrations/202612090002_rls_policies.sql`) y validar `/api/health`.

---

## 5. Recuperación de archivos de Storage (`product-images`)

- Los archivos del bucket `product-images` deben respaldarse periódicamente mediante la Storage API de Supabase (listando objetos por carpeta `{business_id}/` y descargándolos hacia almacenamiento seguro externo).
- Si se pierde un objeto de Storage, los productos siguen funcionando en la base de datos (mostrando el icono predeterminado) y las imágenes se restauran re-subiendo los archivos manteniendo la misma ruta `image_path` en `products`.

---

## 6. Protección de secretos

- Nunca almacenar `SUPABASE_SECRET_KEY`, `CRON_SECRET` ni contraseñas de PostgreSQL en el código fuente o dentro de los respaldos en texto plano.
- Mantener los secretos en el gestor de **Environment Variables** de Vercel (separados por entorno: Development, Preview, Production).
- Rotar inmediatamente `SUPABASE_SECRET_KEY` y `CRON_SECRET` si se sospecha exposición.

---

## 7. Procedimiento ante eliminación accidental de productos o pedidos

1. **Productos:** el sistema bloquea mediante trigger SQL (`trg_prevent_product_delete_with_orders`) la eliminación física de productos con pedidos históricos y fomenta la **desactivación lógica** (`is_active = false`). Si se desactivó por error, puede reactivarse desde `/dashboard/products` o mediante `UPDATE products SET is_active = true`.
2. **Pedidos o movimientos:** los pedidos no se eliminan desde la interfaz; las anulaciones pasan al estado `cancelled` conservando trazabilidad e insertando una reversión auditable (`cancellation_reversal`) en `stock_movements`.
3. Ante una eliminación manual directa por SQL en producción:
   - Detener operaciones administrativas críticas.
   - Restaurar el último respaldo en un proyecto temporal de Supabase.
   - Extraer exclusivamente las filas afectadas e reimportarlas conservando sus UUIDs originales.

---

## 8. Procedimiento general de recuperación del sistema

1. Diagnosticar si la falla proviene de la aplicación en Vercel (`/api/health` y Vercel Runtime Logs) o de Supabase (Supabase Dashboard / Status).
2. Si es un fallo de despliegue en Vercel, ejecutar **Rollback instantáneo** al deployment estable anterior desde el panel de Vercel.
3. Si es una corrupción o pérdida de datos en PostgreSQL, restaurar desde el respaldo verificado más reciente (PITR si está contratado, respaldo diario del plan o último `pg_dump`).
4. Restaurar objetos faltantes en el bucket `product-images`.
5. Verificar autenticación, consultas RLS, creación de un pedido de prueba en entorno controlado y monitoreo de métricas post-recuperación.
