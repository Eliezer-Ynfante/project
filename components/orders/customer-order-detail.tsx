'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDateTimeLima, formatMoney } from '@/lib/format'
import type { Order } from '@/types'

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  prepared: 'Preparado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

export function CustomerOrderDetail({
  order,
  businessName,
  businessSlug,
}: {
  order: Order
  businessName: string
  businessSlug: string | null
}) {
  const router = useRouter()
  const [status, setStatus] = useState(order.status)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function cancelOrder() {
    setPending(true)
    setError('')
    const { error: rpcError } = await createClient().rpc('update_order_status', {
      target_order: order.id,
      next_status: 'cancelled',
    })
    setPending(false)

    if (rpcError) {
      setError('No se pudo cancelar el pedido en este estado.')
      return
    }
    setStatus('cancelled')
    router.refresh()
  }

  return (
    <section className="surface-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="eyebrow">PEDIDO {order.order_number}</p>
          <h1 className="mt-1 text-xl font-semibold">{businessName}</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Registrado el {formatDateTimeLima(order.created_at)}
          </p>
        </div>
        <span className={`order-status order-status-${status}`}>
          {STATUS_LABEL[status] ?? status}
        </span>
      </div>

      <div className="space-y-2 rounded-xl bg-neutral-50 p-4 text-xs">
        {order.order_items?.map((item) => (
          <div key={item.id} className="flex justify-between">
            <span>
              {item.quantity} × {item.product_name} ({formatMoney(item.unit_price)})
            </span>
            <strong>{formatMoney(item.subtotal)}</strong>
          </div>
        ))}
        <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold">
          <span>Total</span>
          <span>{formatMoney(order.total)}</span>
        </div>
      </div>

      <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
        <div>
          <strong>Contacto:</strong> {order.customer_name} ({order.customer_phone})
        </div>
        {order.notes && (
          <div>
            <strong>Notas:</strong> {order.notes}
          </div>
        )}
        {order.prepared_at && (
          <div>
            <strong>Preparado:</strong> {formatDateTimeLima(order.prepared_at)}
          </div>
        )}
        {order.delivered_at && (
          <div>
            <strong>Entregado:</strong> {formatDateTimeLima(order.delivered_at)}
          </div>
        )}
        {order.cancelled_at && (
          <div>
            <strong>Cancelado:</strong> {formatDateTimeLima(order.cancelled_at)}
          </div>
        )}
      </div>

      {error && <p className="form-error">{error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        {businessSlug ? (
          <a href={`/catalog/${businessSlug}`} className="button button-quiet button-small">
            Volver al catálogo
          </a>
        ) : (
          <span />
        )}
        {status === 'pending' && (
          <button
            type="button"
            disabled={pending}
            onClick={cancelOrder}
            className="button button-quiet button-small text-red-700"
          >
            <XCircle size={15} /> {pending ? 'Cancelando…' : 'Cancelar pedido'}
          </button>
        )}
      </div>
    </section>
  )
}
