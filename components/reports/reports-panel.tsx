'use client'

import { useMemo, useState } from 'react'
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDateLima, formatMoney, toLimaDateKey } from '@/lib/format'
import type { DailySalesReport, Order } from '@/types'

export function ReportsPanel({
  businessId,
  orders,
  initialDailyReports,
}: {
  businessId: string
  orders: Order[]
  initialDailyReports: DailySalesReport[]
}) {
  const todayKey = toLimaDateKey(new Date())
  const monthAgo = new Date()
  monthAgo.setDate(monthAgo.getDate() - 30)

  const [fromDate, setFromDate] = useState(toLimaDateKey(monthAgo))
  const [toDate, setToDate] = useState(todayKey)
  const [dailyReports, setDailyReports] = useState<DailySalesReport[]>(initialDailyReports)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const key = toLimaDateKey(order.created_at)
      if (fromDate && key < fromDate) return false
      if (toDate && key > toDate) return false
      return true
    })
  }, [orders, fromDate, toDate])

  const weekAgoKey = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 6)
    return toLimaDateKey(d)
  }, [])

  const monthStartKey = `${todayKey.slice(0, 7)}-01`

  const dailyTotal = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'delivered' && toLimaDateKey(o.created_at) === todayKey)
        .reduce((s, o) => s + Number(o.total), 0),
    [orders, todayKey],
  )

  const weeklyTotal = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'delivered' && toLimaDateKey(o.created_at) >= weekAgoKey)
        .reduce((s, o) => s + Number(o.total), 0),
    [orders, weekAgoKey],
  )

  const monthlyTotal = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'delivered' && toLimaDateKey(o.created_at) >= monthStartKey)
        .reduce((s, o) => s + Number(o.total), 0),
    [orders, monthStartKey],
  )

  const periodSalesValue = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status === 'delivered')
        .reduce((s, o) => s + Number(o.total), 0),
    [filteredOrders],
  )

  const byStatus = useMemo(() => {
    return {
      pending: filteredOrders.filter((o) => o.status === 'pending').length,
      prepared: filteredOrders.filter((o) => o.status === 'prepared').length,
      delivered: filteredOrders.filter((o) => o.status === 'delivered').length,
      cancelled: filteredOrders.filter((o) => o.status === 'cancelled').length,
    }
  }, [filteredOrders])

  const topProducts = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; revenue: number }>()
    for (const order of filteredOrders) {
      if (order.status === 'cancelled') continue
      for (const item of order.order_items ?? []) {
        const curr = map.get(item.product_name) ?? {
          name: item.product_name,
          quantity: 0,
          revenue: 0,
        }
        curr.quantity += item.quantity
        curr.revenue += Number(item.subtotal)
        map.set(item.product_name, curr)
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue)
  }, [filteredOrders])

  async function generateTodaySummary() {
    setPending(true)
    setMessage('')
    const { data, error } = await createClient().rpc('generate_daily_sales_summary', {
      target_business: businessId,
      target_date: todayKey,
    })
    setPending(false)

    if (error || !data) {
      setMessage('No se pudo generar el resumen diario.')
      return
    }

    const row = data as DailySalesReport
    setDailyReports((curr) => {
      const withoutSame = curr.filter((item) => item.report_date !== row.report_date)
      return [row, ...withoutSame].sort((a, b) => b.report_date.localeCompare(a.report_date))
    })
    setMessage(`Resumen generado para ${formatDateLima(`${row.report_date}T12:00:00-05:00`)}.`)
  }

  function exportCsv() {
    const header = ['Numero', 'Fecha', 'Cliente', 'Telefono', 'Estado', 'Total_PEN']
    const rows = filteredOrders.map((o) => [
      o.order_number,
      formatDateLima(o.created_at),
      `"${o.customer_name.replace(/"/g, '""')}"`,
      `"${o.customer_phone.replace(/"/g, '""')}"`,
      o.status,
      Number(o.total).toFixed(2),
    ])
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `cloudbodega-reporte-${fromDate}-a-${toDate}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="metric-card">
          <div className="metric-top">
            <span>Ventas hoy</span>
          </div>
          <strong className="metric-value">{formatMoney(dailyTotal)}</strong>
          <span className="metric-note">America/Lima · entregados</span>
        </article>
        <article className="metric-card">
          <div className="metric-top">
            <span>Ventas últimos 7 días</span>
          </div>
          <strong className="metric-value">{formatMoney(weeklyTotal)}</strong>
          <span className="metric-note">Semanal móvil</span>
        </article>
        <article className="metric-card">
          <div className="metric-top">
            <span>Ventas del mes</span>
          </div>
          <strong className="metric-value">{formatMoney(monthlyTotal)}</strong>
          <span className="metric-note">Mes en curso</span>
        </article>
        <article className="metric-card">
          <div className="metric-top">
            <span>Valor en rango filtrado</span>
          </div>
          <strong className="metric-value">{formatMoney(periodSalesValue)}</strong>
          <span className="metric-note">{filteredOrders.length} pedidos en el rango</span>
        </article>
      </section>

      <section className="surface-card p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap gap-3">
            <label className="grid gap-1 text-xs font-semibold">
              Desde
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-9 rounded-lg border border-border bg-white px-3 text-xs"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Hasta
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-9 rounded-lg border border-border bg-white px-3 text-xs"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={generateTodaySummary}
              disabled={pending}
              className="button button-quiet button-small"
            >
              <RefreshCw size={14} /> Generar resumen de hoy
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="button button-primary button-small"
            >
              <Download size={14} /> Exportar CSV
            </button>
          </div>
        </div>
        {message && <p className="form-success mt-3">{message}</p>}

        <div className="mt-4 grid gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-lg border border-border p-3">
            <span className="text-muted-foreground">Pendientes</span>
            <p className="mt-1 text-lg font-semibold">{byStatus.pending}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <span className="text-muted-foreground">Preparados</span>
            <p className="mt-1 text-lg font-semibold">{byStatus.prepared}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <span className="text-muted-foreground">Entregados</span>
            <p className="mt-1 text-lg font-semibold">{byStatus.delivered}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <span className="text-muted-foreground">Cancelados</span>
            <p className="mt-1 text-lg font-semibold">{byStatus.cancelled}</p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="surface-card p-5">
          <h2 className="mb-3 text-sm font-semibold">Productos más vendidos en el rango</h2>
          {topProducts.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Unidades</th>
                    <th>Ingresos</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.slice(0, 10).map((item) => (
                    <tr key={item.name}>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td>{item.quantity}</td>
                      <td className="money-cell">{formatMoney(item.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <strong>Sin ventas en el rango</strong>
              <p>Amplía el rango de fechas para analizar la rotación.</p>
            </div>
          )}
        </div>

        <div className="surface-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Historial de resúmenes diarios</h2>
            <FileSpreadsheet size={16} className="text-muted-foreground" />
          </div>
          {dailyReports.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Pedidos</th>
                    <th>Entregados</th>
                    <th>Total ventas</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyReports.map((rep) => (
                    <tr key={rep.id}>
                      <td>{formatDateLima(`${rep.report_date}T12:00:00-05:00`)}</td>
                      <td>{rep.orders_count}</td>
                      <td>{rep.delivered_orders_count}</td>
                      <td className="money-cell">{formatMoney(rep.total_sales)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <strong>Aún no hay resúmenes diarios guardados</strong>
              <p>Se generan automáticamente vía Vercel Cron o de forma manual.</p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
