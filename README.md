# CloudBodega

Plataforma web full-stack de gestión de productos, inventario, pedidos, clientes y reportes de ventas diseñada para pequeños comercios y bodegas de Perú (referencia: Trujillo, Perú).

- **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS + Recharts + Zod + Supabase (PostgreSQL, Auth, Storage, RLS) + Vercel (CDN, Functions, Cron Jobs, Analytics).
- **Moneda y localización:** Soles peruanos (`PEN`, formato `S/ 25.00`), zona horaria `America/Lima`, formato de fecha `dd/mm/aaaa`, idioma español.

---

## Estructura del repositorio

```text
├── app/
│   ├── (públicas) page.tsx, login/, register/, forgot-password/, auth/, catalog/[slug]/, invite/[token]/
│   ├── (clientes) my-orders/, checkout/, profile/
│   ├── (dashboard) dashboard/, dashboard/[section]/
│   └── api/
│       ├── health/
│       ├── cron/daily-sales/
│       └── v1/ (products, categories, orders, inventory, reports)
├── components/
│   ├── auth/, catalog/, dashboard/, inventory/, orders/, products/, profile/, reports/, ui/
├── lib/
│   ├── api/, auth/, domain/, supabase/, validations/, env.ts, format.ts, logger.ts
├── supabase/
│   ├── migrations/ (esquema, RLS, Storage y RPCs transaccionales)
│   └── seed.sql (datos de demostración)
├── tests/
│   ├── unit/, integration/, e2e/, k6/
├── docs/
│   ├── architecture.md, database-and-rls.md, api.md, backup-recovery.md, cost-estimation.md, testing.md
├── .env.example
└── vercel.json
```

---

## Instalación y puesta en marcha paso a paso

### 1. Instalar dependencias

```bash
pnpm install
```

### 2. Crear el proyecto en Supabase

1. Ingresa a [Supabase](https://supabase.com/) y crea un nuevo proyecto (elige la región sudamericana más cercana disponible, por ejemplo `sa-east-1` São Paulo).
2. En **Project Settings → API**, obtén:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (anon / publishable key)
   - `SUPABASE_SECRET_KEY` (service role / secret key — solo para servidor)
3. En **Authentication → URL Configuration**, agrega `http://localhost:3000/auth/callback` y tu URL de producción en Vercel a las **Redirect URLs**.

### 3. Ejecutar migraciones SQL

Aplica en orden los archivos ubicados en [`supabase/migrations/`](supabase/migrations/):

1. `202612090001_initial_schema.sql` — Tablas normalizadas, índices, restricciones y triggers.
2. `202612090002_rls_policies.sql` — Funciones auxiliares `SECURITY DEFINER`, políticas RLS y bucket `product-images`.
3. `202612090003_transactional_rpcs.sql` — RPCs transaccionales (`create_business`, `record_inventory_movement`, `create_order`, `update_order_status`, `accept_business_invitation`, `generate_daily_sales_summary`).

Puedes ejecutarlos desde el **SQL Editor** de Supabase o mediante Supabase CLI (`supabase db push`).

### 4. Configurar variables de entorno

Copia `.env.example` a `.env.local` (o `.env`) y completa los valores reales sin subir secretos al repositorio:

```bash
cp .env.example .env.local
```

Variables requeridas:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (requerida para Cron Jobs y operaciones administrativas de servidor)
- `CRON_SECRET` (secreto aleatorio para proteger `/api/cron/daily-sales`)

### 5. Cargar datos de prueba (solo desarrollo)

1. Registra al menos un usuario en la app (`/register`) o en Supabase Auth.
2. Ejecuta [`supabase/seed.sql`](supabase/seed.sql) en el SQL Editor de Supabase.
   Esto creará la bodega de demostración **Bodega Don Pepe (Demo)** (`/catalog/bodega-don-pepe-demo`), 4 categorías (`Abarrotes`, `Bebidas`, `Limpieza`, `Snacks`), 14 productos (incluyendo stock bajo) y pedidos en todos los estados.

### 6. Ejecutar localmente

```bash
pnpm dev
```

Abre `http://localhost:3000`.

### 7. Verificar compilación y pruebas

```bash
pnpm typecheck
pnpm build
pnpm test
```

Para pruebas E2E (Playwright) y de carga (k6), consulta [`docs/testing.md`](docs/testing.md).

### 8. Desplegar en Vercel

1. Conecta el repositorio en Vercel (o mediante la integración de v0/Vercel).
2. Configura las variables de entorno (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`) en **Project Settings → Environment Variables**.
3. [`vercel.json`](vercel.json) configura la región de funciones (`gru1`, São Paulo) y el Cron Job diario (`/api/cron/daily-sales` a las `15 5 * * *` UTC = `00:15 America/Lima`).
4. Verifica el endpoint `/api/health` tras el despliegue.

---

## Documentación técnica adicional

- [Arquitectura Cloud y Observabilidad](docs/architecture.md)
- [Esquema de Base de Datos y Políticas RLS](docs/database-and-rls.md)
- [Referencia de API REST](docs/api.md)
- [Respaldos y Recuperación ante Desastres](docs/backup-recovery.md)
- [Estimación de Costos (FinOps)](docs/cost-estimation.md)
- [Estrategia y Ejecución de Pruebas](docs/testing.md)
