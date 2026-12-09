# Pruebas Automatizadas — CloudBodega

## 1. Tipos de pruebas implementadas

### Pruebas Unitarias (`tests/unit/domain.test.ts` — Vitest)
- Validación de esquemas de producto y pedido con Zod (`productSchema`, `createOrderSchema`).
- Cálculo de subtotales y totales sin errores de punto flotante (`calculateOrderTotals`).
- Validación de transiciones válidas e inválidas de pedidos (`isValidOrderTransition`).
- Reglas de inventario y prohibición de stock negativo (`computeStockAfterMovement`).
- Formateo regional para Perú (`formatMoney`, `formatDateLima`, `toLimaDateKey`, `slugify`).

### Pruebas de Integración (`tests/integration/api-routes.test.ts` — Vitest)
- Verificación de rechazo `401` sin sesión en `/api/v1/products`.
- Verificación de control de roles (`403` si un empleado intenta crear productos).
- Creación de producto como propietario (`201`).
- Registro de movimiento de inventario invocando el RPC `record_inventory_movement`.
- Creación de pedido invocando el RPC `create_order`.
- Protección de `/api/cron/daily-sales` con `CRON_SECRET`.

### Pruebas E2E de Navegador (`tests/e2e/cloudbodega.spec.ts` — Playwright)
Cubre los 10 casos críticos definidos para el sistema:
1. Inicio de sesión.
2. Creación de producto.
3. Consulta/búsqueda de producto.
4. Edición de producto.
5. Registro de entrada de inventario.
6. Creación de pedido.
7. Cambio de estado a Preparado.
8. Verificación del descuento correcto de stock.
9. Consulta de reporte de ventas.
10. Verificación de que un cliente no puede acceder al dashboard administrativo.

### Pruebas de Carga y Rendimiento (`tests/k6/`)
- `tests/k6/catalog-load.js`: consulta `/api/health` y `/catalog/[slug]` con escenario progresivo de **20 → 50 → 100 usuarios virtuales**.
- `tests/k6/authenticated-operations.js`: consulta autenticada de `/api/v1/products` y `/api/v1/orders` con el mismo perfil progresivo.
- Umbrales configurados: `p(95) <= 500 ms` y tasa de fallos `< 1 %`.

---

## 2. Comandos de ejecución

```bash
# Unitarias e integración
pnpm test

# E2E con Playwright (requiere navegador Chromium instalado y entorno de pruebas configurado)
pnpm exec playwright install chromium
E2E_OWNER_EMAIL=... E2E_OWNER_PASSWORD=... E2E_CUSTOMER_EMAIL=... E2E_CUSTOMER_PASSWORD=... pnpm test:e2e

# Carga con k6 (solo contra entorno de pruebas / staging, nunca destructivo en producción)
k6 run -e BASE_URL=https://tu-staging.vercel.app -e CATALOG_SLUG=bodega-don-pepe-demo tests/k6/catalog-load.js
k6 run -e BASE_URL=https://tu-staging.vercel.app -e TEST_SESSION_COOKIE="..." tests/k6/authenticated-operations.js
```

---

## 3. Registro de resultados (completar tras ejecutar contra entorno conectado)

- **Vitest (unitarias + integración):** ver salida local de `pnpm test`.
- **Playwright E2E:** pendiente de ejecución contra instancia conectada a Supabase con cuentas de prueba dedicadas.
- **k6 desde Perú (20 / 50 / 100 VUs):** pendiente de ejecución contra entorno de staging en Vercel + Supabase para registrar latencia `p95` y tasa de errores reales.
