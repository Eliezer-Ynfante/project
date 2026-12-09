'use client'

import { useMemo, useState } from 'react'
import { Archive, History, Package, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDateTimeLima, toLimaDateKey } from '@/lib/format'
import type { Product, StockMovement } from '@/types'

const MOVEMENT_LABELS: Record<string, string> = {
  inbound: 'Entrada',
  outbound: 'Salida',
  adjustment: 'Ajuste',
  order_confirmation: 'Pedido preparado',
  cancellation_reversal: 'Reversión cancelación',
}

export function InventoryPanel({
  businessId,
  products,
  initialMovements,
  onProductsChange,
  onMovementsChange,
}: {
  businessId: string
  products: Product[]
  initialMovements: StockMovement[]
  onProductsChange: (products: Product[]) => void
  onMovementsChange: (movements: StockMovement[]) => void
}) {
  const [movements, setMovements] = useState<StockMovement[]>(initialMovements)
  const [movementProduct, setMovementProduct] = useState<Product | null>(null)
  const [tab, setTab] = useState<'stock' | 'history'>('stock')
  const [typeFilter, setTypeFilter] = useState('all')
  const [productFilter, setProductFilter] = useState('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const activeProducts = useMemo(() => products.filter((p) => p.is_active), [products])

  const filteredMovements = useMemo(() => {
    return movements.filter((mov) => {
      if (typeFilter !== 'all' && mov.movement_type !== typeFilter) return false
      if (productFilter !== 'all' && mov.product_id !== productFilter) return false
      const key = toLimaDateKey(mov.created_at)
      if (fromDate && key < fromDate) return false
      if (toDate && key > toDate) return false
      return true
    })
  }, [movements, typeFilter, productFilter, fromDate, toDate])

  async function saveMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!movementProduct) return
    setError('')
    setFeedback('')

    const form = new FormData(event.currentTarget)
    const type = String(form.get('type'))
    const amount = Number(form.get('quantity'))
    const note = String(form.get('note') ?? '').trim()

    if (!Number.isInteger(amount) || amount < 0 || amount > 100000) {
      setError('Ingresa una cantidad entera válida entre 0 y 100 000.')
      return
    }
    if (type !== 'adjustment' && amount < 1) {
      setError('La cantidad para entradas y salidas debe ser al menos 1.')
      return
    }

    const delta =
      type === 'outbound'
        ? -amount
        : type === 'adjustment'
          ? amount - movementProduct.stock
          : amount

    if (delta === 0) {
      setError('El ajuste debe ser distinto al stock actual.')
      return
    }

    setPending(true)
    const supabase = createClient()
    const { data, error: movementError } = await supabase.rpc('record_inventory_movement', {
      target_business: businessId,
      target_product: movementProduct.id,
      delta,
      kind: type,
      note: note || null,
    })
    setPending(false)

    if (movementError) {
      setError(
        movementError.message.includes('insufficient_stock')
          ? 'La salida supera el stock disponible. No se permite stock negativo.'
          : 'No se pudo registrar el movimiento.',
      )
      return
    }

    const nextStock = movementProduct.stock + delta
    const updatedProducts = products.map((item) =>
      item.id === movementProduct.id ? { ...item, stock: nextStock } : item,
    )
    onProductsChange(updatedProducts)

    if (data) {
      const inserted: StockMovement = {
        ...(data as StockMovement),
        product: { id: movementProduct.id, name: movementProduct.name, sku: movementProduct.sku },
      }
      const nextMovements = [inserted, ...movements]
      setMovements(nextMovements)
      onMovementsChange(nextMovements)
    }

    setMovementProduct(null)
    setFeedback('Movimiento guardado de forma atómica en el historial.')
  }

  return (
    <div className="space-y-4">
      {(feedback || error) && (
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

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab('stock')}
          className={`button button-small ${tab === 'stock' ? 'button-primary' : 'button-quiet'}`}
        >
          <Archive size={15} /> Existencias ({activeProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`button button-small ${tab === 'history' ? 'button-primary' : 'button-quiet'}`}
        >
          <History size={15} /> Historial de movimientos ({movements.length})
        </button>
      </div>

      {tab === 'stock' ? (
        <section className="surface-card table-card">
          <div className="table-toolbar inventory-toolbar">
            <div>
              <h2>Control de existencias</h2>
              <p>Toda entrada, salida o ajuste es atómico y queda registrado.</p>
            </div>
            <span className="result-count">{activeProducts.length} activos</span>
          </div>

          {activeProducts.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Stock disponible</th>
                    <th>Stock mínimo</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {activeProducts.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="product-cell">
                          <span className="product-avatar">
                            <Package size={16} />
                          </span>
                          <span>
                            <strong>{product.name}</strong>
                            <small>{product.sku}</small>
                          </span>
                        </div>
                      </td>
                      <td className={product.stock <= product.min_stock ? 'stock-low' : 'stock-normal'}>
                        {product.stock}
                      </td>
                      <td>{product.min_stock}</td>
                      <td>
                        <span
                          className={`product-status ${
                            product.stock <= product.min_stock
                              ? 'product-status-low'
                              : 'product-status-on'
                          }`}
                        >
                          <span />
                          {product.stock <= product.min_stock ? 'Stock bajo' : 'Disponible'}
                        </span>
                      </td>
                      <td>
                        <div className="flex justify-end gap-3">
                          <button
                            type="button"
                            className="table-action"
                            onClick={() => {
                              setProductFilter(product.id)
                              setTab('history')
                            }}
                          >
                            Ver historial
                          </button>
                          <button
                            type="button"
                            className="table-action"
                            onClick={() => {
                              setError('')
                              setMovementProduct(product)
                            }}
                          >
                            Registrar movimiento
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <strong>Todavía no hay existencias</strong>
              <p>Registra productos activos primero para controlar su inventario.</p>
            </div>
          )}
        </section>
      ) : (
        <section className="surface-card table-card">
          <div className="table-toolbar flex-wrap">
            <select
              aria-label="Filtrar por producto"
              className="filter-select"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
            >
              <option value="all">Todos los productos</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por tipo de movimiento"
              className="filter-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">Todos los tipos</option>
              {Object.entries(MOVEMENT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Desde fecha"
              className="filter-select"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
            <input
              type="date"
              aria-label="Hasta fecha"
              className="filter-select"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
            <span className="result-count">{filteredMovements.length} movimientos</span>
          </div>

          {filteredMovements.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Producto</th>
                    <th>Tipo</th>
                    <th>Cambio</th>
                    <th>Anterior → Nuevo</th>
                    <th>Responsable</th>
                    <th>Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.map((mov) => (
                    <tr key={mov.id}>
                      <td>{formatDateTimeLima(mov.created_at)}</td>
                      <td>
                        <strong>{mov.product?.name ?? 'Producto'}</strong>
                        <small className="table-sub">{mov.product?.sku ?? ''}</small>
                      </td>
                      <td>{MOVEMENT_LABELS[mov.movement_type] ?? mov.movement_type}</td>
                      <td
                        className={
                          mov.quantity_delta > 0
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {mov.quantity_delta > 0 ? `+${mov.quantity_delta}` : mov.quantity_delta}
                      </td>
                      <td>
                        {mov.previous_stock} → <strong>{mov.new_stock}</strong>
                      </td>
                      <td>{mov.profile?.full_name ?? 'Usuario'}</td>
                      <td className="max-w-xs truncate">{mov.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <strong>Sin movimientos con estos filtros</strong>
              <p>Registra entradas, salidas o ajustes para ver la auditoría aquí.</p>
            </div>
          )}
        </section>
      )}

      {movementProduct && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setMovementProduct(null)
          }}
        >
          <section className="movement-modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">INVENTARIO · {movementProduct.sku}</p>
                <h2>Actualizar existencias</h2>
                <p>
                  {movementProduct.name} · stock actual: <strong>{movementProduct.stock}</strong>
                </p>
              </div>
              <button
                className="icon-button"
                onClick={() => setMovementProduct(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <form className="movement-form" onSubmit={saveMovement}>
              <label>
                Tipo de movimiento
                <select name="type">
                  <option value="inbound">Entrada</option>
                  <option value="outbound">Salida</option>
                  <option value="adjustment">Ajuste a cantidad exacta</option>
                </select>
              </label>
              <label>
                Cantidad
                <input
                  name="quantity"
                  type="number"
                  min="0"
                  max="100000"
                  step="1"
                  required
                  placeholder={String(movementProduct.stock || 1)}
                />
              </label>
              <label>
                Observación <span className="optional">Opcional</span>
                <textarea
                  name="note"
                  maxLength={500}
                  rows={2}
                  placeholder="Motivo del movimiento"
                />
              </label>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="form-actions">
                <button
                  type="button"
                  className="button button-quiet"
                  onClick={() => setMovementProduct(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="button button-primary" disabled={pending}>
                  {pending ? 'Guardando…' : 'Confirmar movimiento'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
