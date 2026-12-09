'use client'

import { useMemo, useState } from 'react'
import { Search, Users } from 'lucide-react'
import { formatDateLima, formatMoney } from '@/lib/format'
import type { Order } from '@/types'

interface CustomerSummary {
  key: string
  name: string
  phone: string
  ordersCount: number
  deliveredTotal: number
  lastOrderAt: string
}

export function CustomersPanel({ orders }: { orders: Order[] }) {
  const [query, setQuery] = useState('')

  const customers = useMemo(() => {
    const map = new Map<string, CustomerSummary>()
    for (const order of orders) {
      const key = order.customer_id || order.customer_phone || order.customer_name
      const current = map.get(key) ?? {
        key,
        name: order.customer_name,
        phone: order.customer_phone,
        ordersCount: 0,
        deliveredTotal: 0,
        lastOrderAt: order.created_at,
      }
      current.ordersCount += 1
      if (order.status === 'delivered') {
        current.deliveredTotal += Number(order.total)
      }
      if (order.created_at > current.lastOrderAt) {
        current.lastOrderAt = order.created_at
      }
      map.set(key, current)
    }
    return Array.from(map.values()).sort((a, b) => b.lastOrderAt.localeCompare(a.lastOrderAt))
  }, [orders])

  const filtered = useMemo(() => {
    if (!query.trim()) return customers
    const q = query.toLowerCase()
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
    )
  }, [customers, query])

  return (
    <section className="surface-card table-card">
      <div className="table-toolbar flex-wrap">
        <div className="search-field">
          <Search size={16} />
          <input
            aria-label="Buscar cliente"
            placeholder="Buscar cliente por nombre o teléfono"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <span className="result-count">{filtered.length} clientes</span>
      </div>

      {filtered.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Teléfono</th>
                <th>Pedidos realizados</th>
                <th>Total comprado (entregado)</th>
                <th>Último pedido</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.key}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <span className="product-avatar">
                        <Users size={15} />
                      </span>
                      <strong>{c.name}</strong>
                    </div>
                  </td>
                  <td>{c.phone}</td>
                  <td>{c.ordersCount}</td>
                  <td className="money-cell">{formatMoney(c.deliveredTotal)}</td>
                  <td>{formatDateLima(c.lastOrderAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <strong>Aún no hay clientes registrados</strong>
          <p>Los clientes aparecerán automáticamente al registrar pedidos en tu negocio.</p>
        </div>
      )}
    </section>
  )
}
