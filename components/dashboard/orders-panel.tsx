'use client'

import { useMemo, useState } from 'react'
import { ClipboardList, Eye, Plus, Search, Trash2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDateTimeLima, formatMoney } from '@/lib/format'
import type { Order, OrderStatus, Product } from '@/types'

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  prepared: 'Preparado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

export function OrdersPanel({
  businessId,
  products,
  initialOrders,
  onOrdersChange,
}: {
  businessId: string
  products: Product[]
  initialOrders: Order[]
  onOrdersChange?: (orders: Order[]) => void
}) {
  const [orders, setOrders] = useState<Order[]>(initialOrders)
  const [showForm, setShowForm] = useState(false)
  const [detailOrder, setDetailOrder] = useState<Order | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all')
  const [query, setQuery] = useState('')
  const [lines, setLines] = useState<{ product_id: string; quantity: number }[]>([
    { product_id: '', quantity: 1 },
  ])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const activeProducts = useMemo(() => products.filter((p) => p.is_active), [products])

  const filteredOrders = useMemo(() => {
    return orders.filter((ord) => {
      if (statusFilter !== 'all' && ord.status !== statusFilter) return false
      if (query.trim()) {
        const needle = query.toLowerCase()
        const hay = `${ord.order_number ?? ''} ${ord.customer_name} ${ord.customer_phone}`.toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
  }, [orders, statusFilter, query])

  function syncOrders(next: Order[]) {
    setOrders(next)
    onOrdersChange?.(next)
  }

  function addLine() {
    setLines((curr) => [...curr, { product_id: '', quantity: 1 }])
  }

  function removeLine(index: number) {
    setLines((curr) => (curr.length > 1 ? curr.filter((_, i) => i !== index) : curr))
  }

  function updateLine(index: number, patch: Partial<{ product_id: string; quantity: number }>) {
    setLines((curr) => curr.map((item, i) => (i === index ? { ...item, ...patch } : item)))
  }

  async function createOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFeedback('')

    const form = new FormData(event.currentTarget)
    const aggregated = new Map<string, number>()
    for (const line of lines) {
      if (line.product_id && line.quantity > 0) {
        aggregated.set(line.product_id, (aggregated.get(line.product_id) ?? 0) + line.quantity)
      }
    }
    const requestedItems = Array.from(aggregated, ([product_id, quantity]) => ({
      product_id,
      quantity,
    }))

    if (
      !requestedItems.length ||
      requestedItems.some((item) => !Number.isInteger(item.quantity) || item.quantity > 1000)
    ) {
      setError('Agrega al menos un producto con una cantidad válida.')
      return
    }

    setPending(true)
    const supabase = createClient()
    const { data, error: rpcError } = await supabase.rpc('create_order', {
      target_business: businessId,
      buyer_name: String(form.get('customer_name') ?? '').trim(),
      buyer_phone: String(form.get('customer_phone') ?? '').trim(),
      buyer_notes: String(form.get('notes') ?? '').trim(),
      requested_items: requestedItems,
    })

    if (rpcError) {
      setPending(false)
      setError(
        rpcError.message.includes('insufficient_stock')
          ? 'El pedido supera el stock disponible de uno de los productos.'
          : 'No se pudo registrar el pedido. Verifica los datos e inténtalo otra vez.',
      )
      return
    }

    const { data: created, error: readError } = await supabase
      .from('orders')
      .select(
        'id,business_id,customer_id,created_by,order_number,status,subtotal,total,customer_name,customer_phone,notes,created_at,updated_at,prepared_at,delivered_at,cancelled_at,order_items(id,order_id,product_id,product_name,quantity,unit_price,subtotal,created_at)',
      )
      .eq('id', data)
      .single()
    setPending(false)

    if (readError || !created) {
      setError('El pedido se registró, pero no se pudo actualizar la vista. Recarga la página.')
      return
    }

    syncOrders([created as unknown as Order, ...orders])
    setLines([{ product_id: '', quantity: 1 }])
    setShowForm(false)
    setFeedback('Pedido creado como pendiente. El stock se descontará al confirmarlo como preparado.')
  }

  async function changeStatus(order: Order, nextStatus: 'prepared' | 'delivered' | 'cancelled') {
    setPending(true)
    setError('')
    setFeedback('')

    const { data, error: rpcError } = await createClient().rpc('update_order_status', {
      target_order: order.id,
      next_status: nextStatus,
    })
    setPending(false)

    if (rpcError) {
      setError(
        rpcError.message.includes('insufficient_stock')
          ? 'No hay stock suficiente para preparar este pedido.'
          : 'No se pudo actualizar el estado del pedido.',
      )
      return
    }

    const updatedOrder = { ...order, ...(data as Partial<Order>) }
    syncOrders(orders.map((item) => (item.id === order.id ? updatedOrder : item)))
    if (detailOrder?.id === order.id) setDetailOrder(updatedOrder)

    setFeedback(
      nextStatus === 'prepared'
        ? 'Pedido preparado; el stock se descontó de forma transaccional.'
        : nextStatus === 'cancelled'
          ? 'Pedido cancelado.'
          : 'Pedido marcado como entregado.',
    )
  }

  return (
    <section className="orders-panel">
      <div className="surface-card orders-toolbar flex-wrap">
        <div>
          <h2>Pedidos del negocio</h2>
          <p>Flujo transaccional: Pendiente → Preparado (descuenta stock) → Entregado.</p>
        </div>
        <button
          className="button button-primary"
          onClick={() => {
            setShowForm((value) => !value)
            setError('')
          }}
        >
          <Plus size={16} /> Nuevo pedido
        </button>
      </div>

      {(error || feedback) && (
        <div
          className={`feedback ${error ? 'feedback-error' : ''}`}
          role={error ? 'alert' : 'status'}
        >
          {error || feedback}
          <button
            onClick={() => {
              setError('')
              setFeedback('')
            }}
            aria-label="Cerrar mensaje"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {showForm && (
        <section className="surface-card order-form-card">
          <div className="card-heading">
            <div>
              <h2>Registrar pedido</h2>
              <p>Los precios vigentes y el total se calculan exclusivamente en el servidor.</p>
            </div>
            <button
              className="icon-button"
              onClick={() => setShowForm(false)}
              aria-label="Cerrar"
            >
              <X size={17} />
            </button>
          </div>
          <form className="product-form" onSubmit={createOrder}>
            <label>
              Nombre del cliente
              <input name="customer_name" required minLength={2} maxLength={120} />
            </label>
            <label>
              Teléfono
              <input name="customer_phone" required minLength={6} maxLength={32} />
            </label>
            <label className="form-wide">
              Notas <span className="optional">Opcional</span>
              <textarea name="notes" maxLength={1000} rows={2} />
            </label>
            <div className="order-line-list">
              {lines.map((line, index) => (
                <div className="flex flex-wrap items-end gap-3" key={index}>
                  <label className="min-w-[220px] flex-1">
                    Producto
                    <select
                      value={line.product_id}
                      onChange={(e) => updateLine(index, { product_id: e.target.value })}
                    >
                      <option value="">Seleccionar producto</option>
                      {activeProducts.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.name} · {formatMoney(product.price)} · disp. {product.stock}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="w-28">
                    Cantidad
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={line.quantity}
                      onChange={(e) =>
                        updateLine(index, { quantity: Math.max(1, Number(e.target.value || 1)) })
                      }
                    />
                  </label>
                  {lines.length > 1 && (
                    <button
                      type="button"
                      className="icon-button text-red-700"
                      onClick={() => removeLine(index)}
                      aria-label="Quitar producto"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
              <div>
                <button
                  type="button"
                  onClick={addLine}
                  className="button button-quiet button-small"
                >
                  <Plus size={14} /> Agregar otro producto
                </button>
              </div>
            </div>
            <div className="form-actions">
              <button
                type="button"
                className="button button-quiet"
                onClick={() => setShowForm(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="button button-primary" disabled={pending}>
                {pending ? 'Guardando…' : 'Crear pedido'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="surface-card p-4">
        <div className="table-toolbar flex-wrap mb-0">
          <div className="search-field">
            <Search size={16} />
            <input
              aria-label="Buscar pedido"
              placeholder="Buscar por número, cliente o teléfono"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Filtrar por estado"
            className="filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
          >
            <option value="all">Todos los estados</option>
            <option value="pending">Pendiente</option>
            <option value="prepared">Preparado</option>
            <option value="delivered">Entregado</option>
            <option value="cancelled">Cancelado</option>
          </select>
          <span className="result-count">{filteredOrders.length} pedidos</span>
        </div>
      </section>

      {filteredOrders.length ? (
        <div className="orders-list">
          {filteredOrders.map((order) => (
            <article className="surface-card order-card" key={order.id}>
              <div className="order-card-head">
                <div>
                  <p className="eyebrow">PEDIDO {order.order_number ?? order.id.slice(0, 8)}</p>
                  <h3>{order.customer_name}</h3>
                  <p>
                    {order.customer_phone} · {formatDateTimeLima(order.created_at)}
                  </p>
                </div>
                <span className={`order-status order-status-${order.status}`}>
                  {STATUS_LABEL[order.status] ?? order.status}
                </span>
              </div>
              <div className="order-items">
                {order.order_items?.map((item, index) => (
                  <div key={`${order.id}-${index}`}>
                    <span>
                      {item.quantity} × {item.product_name}
                    </span>
                    <strong>{formatMoney(item.subtotal)}</strong>
                  </div>
                ))}
              </div>
              <div className="order-card-foot flex-wrap">
                <strong>
                  Total <span>{formatMoney(order.total)}</span>
                </strong>
                <div className="order-actions">
                  <button
                    type="button"
                    className="button button-quiet button-small"
                    onClick={() => setDetailOrder(order)}
                  >
                    <Eye size={14} /> Detalle
                  </button>
                  {order.status === 'pending' && (
                    <>
                      <button
                        disabled={pending}
                        className="button button-primary button-small"
                        onClick={() => changeStatus(order, 'prepared')}
                      >
                        Preparar
                      </button>
                      <button
                        disabled={pending}
                        className="button button-quiet button-small"
                        onClick={() => changeStatus(order, 'cancelled')}
                      >
                        Cancelar
                      </button>
                    </>
                  )}
                  {order.status === 'prepared' && (
                    <>
                      <button
                        disabled={pending}
                        className="button button-primary button-small"
                        onClick={() => changeStatus(order, 'delivered')}
                      >
                        Marcar entregado
                      </button>
                      <button
                        disabled={pending}
                        className="button button-quiet button-small"
                        onClick={() => changeStatus(order, 'cancelled')}
                      >
                        Cancelar y devolver stock
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="surface-card orders-empty">
          <ClipboardList size={25} />
          <strong>Sin pedidos que coincidan</strong>
          <span>Ajusta los filtros o crea un pedido nuevo.</span>
        </div>
      )}

      {detailOrder && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailOrder(null)
          }}
        >
          <section className="movement-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">PEDIDO {detailOrder.order_number}</p>
                <h2>{detailOrder.customer_name}</h2>
                <p>
                  Tel: {detailOrder.customer_phone} · Estado:{' '}
                  <strong>{STATUS_LABEL[detailOrder.status] ?? detailOrder.status}</strong>
                </p>
              </div>
              <button
                className="icon-button"
                onClick={() => setDetailOrder(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="space-y-1 rounded-lg border border-border p-3">
                {detailOrder.order_items?.map((item, i) => (
                  <div key={i} className="flex justify-between">
                    <span>
                      {item.quantity} × {item.product_name} ({formatMoney(item.unit_price)})
                    </span>
                    <strong>{formatMoney(item.subtotal)}</strong>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold">
                  <span>Total</span>
                  <span>{formatMoney(detailOrder.total)}</span>
                </div>
              </div>
              {detailOrder.notes && (
                <p className="rounded-lg bg-neutral-50 p-3 text-muted-foreground">
                  <strong>Notas:</strong> {detailOrder.notes}
                </p>
              )}
              <div className="space-y-1 text-[11px] text-muted-foreground">
                <div>Creado: {formatDateTimeLima(detailOrder.created_at)}</div>
                {detailOrder.prepared_at && (
                  <div>Preparado: {formatDateTimeLima(detailOrder.prepared_at)}</div>
                )}
                {detailOrder.delivered_at && (
                  <div>Entregado: {formatDateTimeLima(detailOrder.delivered_at)}</div>
                )}
                {detailOrder.cancelled_at && (
                  <div>Cancelado: {formatDateTimeLima(detailOrder.cancelled_at)}</div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
