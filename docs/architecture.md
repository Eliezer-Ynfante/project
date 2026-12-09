# Arquitectura Cloud, Rendimiento y Observabilidad — CloudBodega

## 1. Diagrama de arquitectura

```mermaid
flowchart TD
    subgraph Usuarios
        U1["Propietario"]
        U2["Empleado"]
        U3["Cliente"]
    end

    subgraph Presentacion["Capa de Presentación (Vercel Edge & Next.js)"]
        Browser["Navegador Web (Desktop / Tablet / Móvil)"]
        CDN["Vercel CDN / HTTPS"]
        Next["Next.js App Router (Público, Cliente, Dashboard)"]
    end

    subgraph Aplicacion["Capa de Aplicación (Vercel Serverless)"]
        RSC["Server Components + Auth Guard"]
        RH["Route Handlers API REST (/api/v1/*, /api/health)"]
        Cron["Vercel Cron Job (/api/cron/daily-sales)"]
        LogsV["Vercel Runtime Logs & Analytics"]
    end

    subgraph Servicios["Capa de Servicios Administrados (Supabase)"]
        SupaAuth["Supabase Auth (JWT + Cookies SSR)"]
        SupaAPI["Supabase PostgREST API"]
        PG["Supabase PostgreSQL + RPCs Transaccionales + RLS"]
        Storage["Supabase Storage (Bucket: product-images)"]
        LogsS["Supabase Logs & Database Reports"]
    end

    U1 --> Browser
    U2 --> Browser
    U3 --> Browser

    Browser --> CDN
    CDN --> Next
    Next --> RSC
    Next --> RH
    Cron --> RH

    RSC --> SupaAuth
    RSC --> SupaAPI
    RH --> SupaAuth
    RH --> SupaAPI
    RH --> Storage
    SupaAPI --> PG

    RSC -.-> LogsV
    RH -.-> LogsV
    Cron -.-> LogsV
    PG -.-> LogsS
    SupaAuth -.-> LogsS
```

---

## 2. Responsabilidades de cada proveedor

### Vercel
- Alojamiento de la aplicación Next.js (App Router).
- Distribución global de activos estáticos y caché mediante **Vercel CDN** sobre HTTPS.
- Ejecución serverless de **Server Components** y **Route Handlers** en Vercel Functions (configuradas en región `gru1` en `vercel.json` para minimizar latencia hacia Sudamérica).
- Ejecución programada mediante **Vercel Cron Jobs** (`/api/cron/daily-sales` a las `05:15 UTC`, equivalente a `00:15 America/Lima`).
- Despliegue continuo desde Git, Runtime Logs y `@vercel/analytics`.

### Supabase
- Base de datos relacional administrada **PostgreSQL**.
- **Supabase Auth** con patrón SSR por cookies (`@supabase/ssr`) y confirmación de correo / recuperación de contraseña.
- **Row Level Security (RLS)** y funciones `SECURITY DEFINER` para aislamiento multi-inquilino por `business_id` y control estricto por rol (`owner`, `employee`, `customer`).
- **Supabase Storage** (`product-images`) protegido mediante políticas RLS sobre `storage.objects`.
- **Supabase Logs & Database Reports** y respaldos conforme al plan contratado.

> No se utilizan servidores VPS autoadministrados, Docker, Kubernetes, VPCs personalizadas ni NAT Gateways dentro de esta arquitectura.

---

## 3. Objetivos académicos de rendimiento, disponibilidad y tolerancia a fallos

- **Disponibilidad objetivo:** 99.5 % mensual (sujeta a los SLA y disponibilidad efectiva de Vercel y Supabase según el plan contratado).
- **Latencia objetivo:** `p95 <= 500 ms` en operaciones principales medidas desde Perú.
- **Carga objetivo:** prueba progresiva hasta 100 usuarios virtuales concurrentes con tasa de error `< 1 %`.
- **Escalabilidad:** escalado automático administrado por Vercel Functions y pool de conexiones administrado por Supabase (sin gestión manual de contenedores).
- **Tolerancia a fallos:**
  - Transacciones atómicas en PostgreSQL (`FOR UPDATE`) para movimientos de inventario y transiciones de pedidos (`update_order_status`), evitando condiciones de carrera y doble descuento de stock.
  - Idempotencia en `update_order_status` y `generate_daily_sales_summary` (`ON CONFLICT DO UPDATE`).
  - Validación anticipada de variables de entorno (`lib/env.ts`) y endpoint `/api/health`.
- **Objetivos de recuperación (no garantías contractuales):**
  - **RTO objetivo inicial:** hasta 4 horas.
  - **RPO objetivo inicial:** hasta 24 horas (sujeto a la frecuencia de respaldos habilitada en el plan de Supabase y a copias manuales de Storage).

---

## 4. Observabilidad y alertas

### Qué registra el código (`lib/logger.ts`)
- Logs estructurados en formato JSON emitidos a `stdout`/`stderr` (capturados por **Vercel Runtime Logs**):
  - Ruta y método HTTP (`route`, `method`).
  - Código de estado HTTP (`status`) y duración en milisegundos (`durationMs`).
  - Errores internos (`errorCode`, `detail`) sin exponer credenciales ni secretos.
  - Invocaciones no autorizadas al endpoint Cron y errores por negocio en la generación de resúmenes diarios.

### Qué se consulta en paneles oficiales de proveedores
- **Vercel:** Runtime Logs, Function Errors (5xx), duración p95/p99 de invocaciones y Analytics de tráfico (`@vercel/analytics`).
- **Supabase:** Auth Logs, Postgres Logs, API Gateway Logs, Database Reports (conexiones activas, uso de disco, consultas lentas) y consumo de Storage.

### Alertas recomendadas a configurar en consola
1. Incremento de errores HTTP `5xx` en Route Handlers de Vercel.
2. Latencia `p95 > 500 ms` sostenida en endpoints críticos (`/api/v1/orders`, `/api/v1/products`).
3. Picos de fallos `401`/`403` o errores en Supabase Auth Logs.
4. Fallos de conectividad con Supabase reflejados en `/api/health` (status `503`).
5. Consumo de base de datos o Storage superior al 80 % de la cuota del plan.
