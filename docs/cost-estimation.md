# Estimación de Costos (FinOps) — CloudBodega

> **Advertencia:** Las cifras presentadas a continuación son **estimaciones orientativas** basadas en las tarifas públicas de referencia vigentes (2026) de Vercel y Supabase. **No representan una factura real** ni incluyen impuestos locales o variaciones de consumo extraordinarias.

---

## 1. Diferencia entre escenarios

1. **Escenario Académico / Demostrativo (US$ 0 / mes):**
   - Apto únicamente para evaluación académica, prototipado personal y pruebas en laboratorio.
   - **Importante:** El plan **Vercel Hobby** prohíbe el uso comercial o sitios de negocio en producción; además, el plan **Supabase Free** pausa el proyecto tras 7 días de inactividad y no incluye respaldos diarios automáticos.
2. **Escenario de Producción Comercial (desde ~US$ 45 / mes base):**
   - Requerido para operar bodegas reales de manera continua: **Vercel Pro** (US$ 20/mes por asiento de despliegue) + **Supabase Pro** (US$ 25/mes por organización).
   - Elimina la pausa por inactividad, habilita respaldos diarios automáticos (7 días de retención en Supabase Pro), controles de gasto (**Spend Cap**) y límites comerciales amplios.

---

## 2. Tabla de estimación mensual

### A. Escenario Académico / Demostrativo
| Servicio | Plan | Cuota incluida | Uso estimado | Costo mensual estimado | Posibles costos adicionales |
| --- | --- | --- | --- | --- | --- |
| **Vercel** (Hosting, CDN, Functions, Cron) | Hobby (solo no comercial) | 100 GB transferencia, 1M invocaciones, 1M req CDN | < 5 GB transferencia, < 50k invocaciones | US$ 0.00 | Sin sobreconsumo facturable (se pausa al exceder cuota) |
| **Supabase** (PostgreSQL + Auth) | Free | 500 MB BD, 50,000 MAU | ~25 MB BD, < 100 usuarios | US$ 0.00 | Se pausa tras 1 semana sin tráfico; sin backups automáticos |
| **Supabase Storage** (`product-images`) | Free | 1 GB almacenamiento, 5 GB egress | ~100 MB (imágenes optimizadas) | US$ 0.00 | Límite estricto de 1 GB |
| **Respaldos** | Manual (`pg_dump`) | N/A | Exportaciones locales semanales | US$ 0.00 | — |

### B. Escenario de Producción Comercial (1–5 bodegas piloto)
| Servicio | Plan | Cuota incluida | Uso estimado | Costo mensual estimado | Posibles costos adicionales |
| --- | --- | --- | --- | --- | --- |
| **Vercel** (Hosting, CDN, Functions, Cron) | Pro | 1 TB transferencia, 10M edge requests, US$ 20 crédito de uso incluido | ~30 GB transferencia, ~400k invocaciones | US$ 20.00 / asiento | ~US$ 0.15/GB adicional de transferencia; cómputo de funciones sobre el crédito |
| **Supabase** (PostgreSQL + Auth + Backups) | Pro | 8 GB BD, 100,000 MAU, backups diarios (7 días), US$ 10 crédito compute | ~500 MB BD, ~500 usuarios, 1 instancia Micro | US$ 25.00 / org | ~US$ 0.125/GB extra BD; PITR o instancias compute superiores (~US$ 10+/mes) |
| **Supabase Storage** (`product-images`) | Pro (incluido) | 100 GB almacenamiento | ~2 GB | US$ 0.00 (incluido) | ~US$ 0.0213/GB adicional |
| **Tráfico / Egress Supabase** | Pro (incluido) | 250 GB origin + 250 GB cached egress | ~15 GB/mes | US$ 0.00 (incluido) | ~US$ 0.09/GB origin o ~US$ 0.03/GB cached extra |
| **Servicios adicionales** (p. ej. SMTP transaccional dedicado) | Opcional | Según proveedor | < 5,000 correos/mes | US$ 0.00 – US$ 15.00 | Solo si se supera el envío integrado para producción |

**Total base estimado en producción:** ~**US$ 45.00 / mes** (1 asiento Vercel Pro + 1 organización Supabase Pro).

---

## 3. Estrategias de optimización y control de costos

1. **Optimización de consultas SQL e índices:** índices compuestos (`idx_orders_business_status_created`, `idx_products_business_active`, `idx_stock_movements_business_created`) para evitar escaneos completos.
2. **Paginación obligatoria:** tanto en la interfaz como en `/api/v1/*` (`page`, `pageSize` acotado a máx. 100) para reducir egress y memoria.
3. **Reducción de solicitudes innecesarias:** consolidación de lecturas iniciales en Server Components (`Promise.all`) y cálculo de agregados diarios en `daily_sales_reports` mediante Cron.
4. **Optimización y límites de imágenes:** restricción estricta en cliente y en el bucket `product-images` (`2 MB` máximo y formatos `JPG/PNG/WebP`).
5. **Control de registros (logs):** emisión de logs JSON concisos sin payloads completos de tablas.
6. **Monitoreo de cuotas y alertas:** mantener activo **Spend Cap** en Supabase Pro y configurar **Spend Management** (alertas al 75 % y 90 % de cuota) en Vercel Pro.
