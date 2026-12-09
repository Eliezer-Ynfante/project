'use client'

import Link from 'next/link'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  Clock,
  Package,
  TrendingUp,
} from 'lucide-react'
import { formatDateTimeLima, formatMoney, toLimaDateKey } from '@/lib/format'
import type { Order, Product, StockMovement } from '@/types'

const STATUS_META: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pendientes', color: '#d97706' },
  prepared: { label: 'Preparados', color: '#2b6e55' },
  delivered: { label: 'Entregados', color: '#174535' },
  cancelled: { label: 'Cancelados', color: '#9ca3af' },
}

const MOVEMENT_LABELS: Record<string, string> = {
  inbound: 'Entrada',
  outbound: 'Salida',
  adjustment: 'Ajuste',
  order_confirmation: 'Pedido preparado',
  cancellation_reversal: 'Reversión cancelación',
}

export function OverviewPanel({
  products,
  orders,
  movements,
}: {
  products: Product[]
  orders: Order[]
  movements: StockMovement[]
}) {
  const todayKey = toLimaDateKey(new Date())

  const todayOrders = orders.filter((order) => toLimaDateKey(order.created_at) === todayKey)
  const todaySales = todayOrders
    .filter((order) => order.status === 'delivered')
    .reduce((sum, order) => sum + Number(order.total), 0)

  const pendingCount = orders.filter((order) => order.status === 'pending').length
  const preparedCount = orders.filter((order) => order.status === 'prepared').length
  const lowStock = products.filter((product) => product.is_active && product.stock <= product.min_stock)
  const inventoryValue = products
    .filter((product) => product.is_active)
    .reduce((sum, product) => sum + Number(product.stock) * Number(product.cost_price ?? product.price), 0)

  // Gráfico 1: Evolución de ventas últimos 7 días (America/Lima)
  const weeklySales = Array.from({ length: 7 }, (_, index) => {
    const day = new Date()
    day.setDate(day.getDate() - (6 - index))
    const key = toLimaDateKey(day)
    const revenue = orders
      .filter((order) => order.status === 'delivered' && toLimaDateKey(order.created_at) === key)
      .reduce((sum, order) => sum + Number(order.total), 0)
    const label = new Intl.DateTimeFormat('es-PE', {
      timeZone: 'America/Lima',
      weekday: 'short',
    })
      .format(day)
      .replace('.', '')
    return { day: label, ventas: Number(revenue.toFixed(2)) }
  })

  // Gráfico 2: Pedidos por estado
  const statusChartData = (['pending', 'prepared', 'delivered', 'cancelled'] as const).map(
    (status) => ({
      status,
      label: STATUS_META[status].label,
      cantidad: orders.filter((order) => order.status === status).length,
      color: STATUS_META[status].color,
    }),
  )

  // Gráfico 3: Productos con mayores ventas
  const productSalesMap = new Map<string, { name: string; unidades: number; ingresos: number }>()
  for (const order of orders) {
    if (order.status === 'cancelled') continue
    for (const item of order.order_items ?? []) {
      const existing = productSalesMap.get(item.product_name) ?? {
        name: item.product_name,
        unidades: 0,
        ingresos: 0,
      }
      existing.unidades += item.quantity
      existing.ingresos += Number(item.subtotal)
      productSalesMap.set(item.product_name, existing)
    }
  }
  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.unidades - a.unidades)
    .slice(0, 5)
    .map((p) => ({
      ...p,
      shortName: p.name.length > 18 ? `${p.name.slice(0, 18)}…` : p.name,
    }))

  return (
    <div className="space-y-4">
      {/* 7 Indicadores reales solicitados */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicadores principales">
        <MetricCard
          label="Ventas del día"
          value={formatMoney(todaySales)}
          note="Pedidos entregados hoy (Lima)"
          icon={<ChartNoAxesCombined size={18} />}
        />
        <MetricCard
          label="Pedidos del día"
          value={String(todayOrders.length)}
          note="Registrados hoy"
          icon={<ClipboardList size={18} />}
        />
        <MetricCard
          label="Pedidos pendientes"
          value={String(pendingCount)}
          note="Por preparar"
          icon={<Clock size={18} />}
          tone={pendingCount > 0 ? 'warning' : 'default'}
        />
        <MetricCard
          label="Pedidos preparados"
          value={String(preparedCount)}
          note="Listos para entregar"
          icon={<Package size={18} />}
        />
        <MetricCard
          label="Productos registrados"
          value={String(products.length)}
          note={`${products.filter((p) => p.is_active).length} activos`}
          icon={<Boxes size={18} />}
        />
        <MetricCard
          label="Stock bajo"
          value={String(lowStock.length)}
          note="En o bajo mínimo definido"
          icon={<AlertTriangle size={18} />}
          tone={lowStock.length > 0 ? 'warning' : 'default'}
        />
        <MetricCard
          label="Valor del inventario"
          value={formatMoney(inventoryValue)}
          note="Valorizado al costo/venta vigente"
          icon={<Archive size={18} />}
          className="sm:col-span-2"
        />
      </section>

      {/* Gráficos 1 y 2 */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="surface-card p-5 lg:col-span-2">
          <div className="card-heading">
            <div>
              <h2>Evolución de ventas (7 días)</h2>
              <p>Pedidos entregados · zona horaria America/Lima</p>
            </div>
            <span className="chart-caption">
              <span className="chart-dot" /> Soles (PEN)
            </span>
          </div>
          <div className="chart-wrap">
            {orders.some((o) => o.status === 'delivered') ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklySales} margin={{ top: 12, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-ink)', fontSize: 12 }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--muted-ink)', fontSize: 11 }}
                    tickFormatter={(value) => `S/${value}`}
                  />
                  <Tooltip
                    formatter={(value) => [formatMoney(Number(value)), 'Ventas']}
                    cursor={{ fill: 'var(--forest-soft)' }}
                  />
                  <Bar dataKey="ventas" fill="var(--forest)" radius={[5, 5, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">
                <ChartNoAxesCombined size={24} />
                <strong>Sin ventas entregadas aún</strong>
                <span>El gráfico se actualizará cuando entregues pedidos.</span>
              </div>
            )}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="card-heading">
            <div>
              <h2>Pedidos por estado</h2>
              <p>Distribución actual</p>
            </div>
            <ClipboardList className="subtle-icon" size={18} />
          </div>
          <div className="chart-wrap">
            {orders.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} margin={{ top: 12, right: 8, left: -22, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 5" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-ink)', fontSize: 10 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-ink)', fontSize: 11 }} />
                  <Tooltip formatter={(value) => [String(value), 'Pedidos']} />
                  <Bar dataKey="cantidad" radius={[5, 5, 0, 0]} maxBarSize={32}>
                    {statusChartData.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">
                <ClipboardList size={24} />
                <strong>Sin pedidos registrados</strong>
                <span>Crea o recibe pedidos para ver su estado.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Gráfico 3 + Stock crítico */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-5">
          <div className="card-heading">
            <div>
              <h2>Productos con mayores ventas</h2>
              <p>Top 5 por unidades en pedidos activos/entregados</p>
            </div>
            <TrendingUp className="subtle-icon" size={18} />
          </div>
          <div className="chart-wrap">
            {topProducts.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topProducts} layout="vertical" margin={{ top: 8, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke="var(--line)" strokeDasharray="3 5" />
                  <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: 'var(--muted-ink)', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={115}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--ink)', fontSize: 11 }}
                  />
                  <Tooltip formatter={(value) => [String(value), 'Unidades']} />
                  <Bar dataKey="unidades" fill="var(--forest-light)" radius={[0, 5, 5, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="chart-empty">
                <TrendingUp size={24} />
                <strong>Sin rotación registrada</strong>
                <span>Aquí verás los productos más vendidos.</span>
              </div>
            )}
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="card-heading">
            <div>
              <h2>Productos con stock crítico</h2>
              <p>Existencias en o por debajo del mínimo</p>
            </div>
            <Link href="/dashboard/inventory" className="text-link">
              Ver inventario <ArrowRight size={14} />
            </Link>
          </div>
          {lowStock.length ? (
            <div className="compact-list">
              {lowStock.slice(0, 5).map((product) => (
                <div key={product.id} className="compact-row">
                  <span className="product-avatar">
                    <Package size={15} />
                  </span>
                  <span className="compact-name">
                    <strong>{product.name}</strong>
                    <small>{product.sku}</small>
                  </span>
                  <span className="stock-state">
                    <strong className="text-amber-700">{product.stock}</strong>
                    <small>mín. {product.min_stock}</small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <strong>Todo en orden</strong>
              <p>No hay productos activos por debajo del stock mínimo.</p>
            </div>
          )}
        </div>
      </section>

      {/* Últimos pedidos y Actividad reciente */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-5">
          <div className="card-heading">
            <div>
              <h2>Últimos pedidos</h2>
              <p>Movimientos comerciales recientes</p>
            </div>
            <Link href="/dashboard/orders" className="text-link">
              Ver todos <ArrowRight size={14} />
            </Link>
          </div>
          {orders.length ? (
            <div className="compact-list">
              {orders.slice(0, 5).map((order) => (
                <div key={order.id} className="compact-row">
                  <span className="product-avatar">
                    <ClipboardList size={15} />
                  </span>
                  <span className="compact-name">
                    <strong>
                      {order.order_number} · {order.customer_name}
                    </strong>
                    <small>{formatDateTimeLima(order.created_at)}</small>
                  </span>
                  <span className="stock-state">
                    <strong>{formatMoney(order.total)}</strong>
                    <small>{STATUS_META[order.status]?.label ?? order.status}</small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <strong>Aún no hay pedidos</strong>
              <p>Los pedidos nuevos aparecerán aquí automáticamente.</p>
            </div>
          )}
        </div>

        <div className="surface-card p-5">
          <div className="card-heading">
            <div>
              <h2>Actividad reciente</h2>
              <p>Últimos movimientos auditables de inventario</p>
            </div>
            <Link href="/dashboard/inventory" className="text-link">
              Ver historial <ArrowRight size={14} />
            </Link>
          </div>
          {movements.length ? (
            <div className="compact-list">
              {movements.slice(0, 5).map((mov) => (
                <div key={mov.id} className="compact-row">
                  <span className="product-avatar">
                    <Archive size={15} />
                  </span>
                  <span className="compact-name">
                    <strong>{mov.product?.name ?? 'Producto'}</strong>
                    <small>
                      {MOVEMENT_LABELS[mov.movement_type] ?? mov.movement_type} ·{' '}
                      {formatDateTimeLima(mov.created_at)}
                    </small>
                  </span>
                  <span className="stock-state">
                    <strong className={mov.quantity_delta > 0 ? 'text-emerald-700' : 'text-amber-700'}>
                      {mov.quantity_delta > 0 ? `+${mov.quantity_delta}` : mov.quantity_delta}
                    </strong>
                    <small>Stock: {mov.new_stock}</small>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <strong>Sin actividad reciente</strong>
              <p>Los ingresos, salidas y ajustes quedarán auditados aquí.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function MetricCard({
  label,
  value,
  note,
  icon,
  tone = 'default',
  className = '',
}: {
  label: string
  value: string
  note: string
  icon: React.ReactNode
  tone?: 'default' | 'warning'
  className?: string
}) {
  return (
    <article className={`metric-card ${className}`}>
      <div className="metric-top">
        <span>{label}</span>
        <span className={`metric-icon ${tone === 'warning' ? 'metric-icon-warning' : ''}`}>
          {icon}
        </span>
      </div>
      <strong className="metric-value">{value}</strong>
      <span className="metric-note">{note}</span>
    </article>
  )
}
