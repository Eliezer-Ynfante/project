# Documentación de API REST — CloudBodega

Todos los endpoints bajo `/api/v1` responden en JSON con una estructura uniforme.

## Formato estándar de respuesta

**Éxito:**
```json
{
  "success": true,
  "data": {},
  "message": "Operación realizada correctamente",
  "meta": {
    "page": 1,
    "pageSize": 20,
    "total": 45,
    "totalPages": 3
  }
}
```

**Error:**
```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "message": "Descripción legible del error"
}
```

---

## Endpoints

### Salud y Cron
| Método | Ruta | Autenticación | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Pública | Verifica configuración de entorno y conectividad con Supabase (`200` o `503`). |
| `GET` | `/api/cron/daily-sales` | `Authorization: Bearer <CRON_SECRET>` | Genera el resumen diario de ventas del día anterior (`America/Lima`) para todos los negocios. |

### Productos
| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/products` | Miembro (`owner`/`employee`) | Lista paginada con filtros `search`, `categoryId`, `active`, `page`, `pageSize`. |
| `POST` | `/api/v1/products` | Propietario (`owner`) | Crea un producto validado con Zod y registra movimiento inicial si `stock > 0`. |
| `GET` | `/api/v1/products/[id]` | Miembro | Obtiene el detalle de un producto del negocio. |
| `PATCH` | `/api/v1/products/[id]` | Propietario | Actualiza atributos del producto (sin alterar `stock` directamente). |
| `DELETE` | `/api/v1/products/[id]` | Propietario | Elimina producto si no tiene pedidos históricos asociados (`409` en caso contrario). |

### Categorías
| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/categories` | Miembro | Lista paginada de categorías del negocio. |
| `POST` | `/api/v1/categories` | Propietario | Crea una categoría única por negocio. |
| `PATCH` | `/api/v1/categories/[id]` | Propietario | Actualiza nombre o descripción de categoría. |
| `DELETE` | `/api/v1/categories/[id]` | Propietario | Elimina categoría. |

### Pedidos
| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/orders` | Autenticado | Staff ve pedidos del negocio; cliente ve solo sus propios pedidos. Filtros: `status`, `search`. |
| `POST` | `/api/v1/orders` | Autenticado | Crea pedido vía `create_order` recalculando precios y totales en PostgreSQL. |
| `GET` | `/api/v1/orders/[id]` | Autenticado (propio o staff) | Obtiene detalle del pedido protegido por RLS. |
| `PATCH` | `/api/v1/orders/[id]/status` | Staff o cliente (solo cancelar `pending`) | Ejecuta `update_order_status` con descuento/reversión transaccional. |

### Inventario
| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/inventory` | Miembro | Lista productos activos y existencias (soporta `?lowStock=true`). |
| `GET` | `/api/v1/inventory/movements` | Miembro | Historial paginado de `stock_movements` (filtros `productId`, `type`, `from`, `to`). |
| `POST` | `/api/v1/inventory/movements` | Miembro | Registra entrada, salida o ajuste vía `record_inventory_movement`. |

### Reportes
| Método | Ruta | Permiso | Descripción |
| --- | --- | --- | --- |
| `GET` | `/api/v1/reports/sales` | Miembro | Total de ventas entregadas y conteo por estado en un rango (`from`, `to`). |
| `GET` | `/api/v1/reports/products` | Miembro | Ranking de productos más vendidos por unidades e ingresos. |
| `GET` | `/api/v1/reports/daily` | Miembro | Historial paginado de `daily_sales_reports`. |
