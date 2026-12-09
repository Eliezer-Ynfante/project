'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, CheckCircle2, LoaderCircle, ShoppingBag } from 'lucide-react'
import { formatMoney } from '@/lib/format'
import type { CartEntry } from '@/components/catalog/public-catalog'

export function CheckoutClient({
  business,
  serverProducts,
  defaultName,
  defaultPhone,
}: {
  business: { id: string; name: string; slug: string }
  serverProducts: { id: string; name: string; price: number; in_stock: boolean }[]
  defaultName: string
  defaultPhone: string
}) {
  const router = useRouter()
  const storageKey = `cloudbodega_cart_${business.slug}`
  const [cart, setCart] = useState<CartEntry[]>([])
  const [loaded, setLoaded] = useState(false)
  const [customerName, setCustomerName] = useState(defaultName)
  const [customerPhone, setCustomerPhone] = useState(defaultPhone)
  const [notes, setNotes] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(storageKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setCart(parsed)
      }
    } catch {
      // Ignore
    } finally {
      setLoaded(true)
    }
  }, [storageKey])

  const priceMap = new Map(serverProducts.map((p) => [p.id, p]))
  const resolvedItems = cart
    .map((item) => {
      const current = priceMap.get(item.productId)
      if (!current || !current.in_stock) return null
      return {
        product_id: current.id,
        name: current.name,
        unit_price: current.price,
        quantity: item.quantity,
      }
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)

  const total = resolvedItems.reduce((s, i) => s + i.unit_price * i.quantity, 0)

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resolvedItems.length) {
      setError('Tu carrito está vacío o los productos ya no están disponibles.')
      return
    }
    setPending(true)
    setError('')

    const response = await fetch('/api/v1/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        business_id: business.id,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        notes: notes.trim() || null,
        items: resolvedItems.map((i) => ({
          product_id: i.product_id,
          quantity: i.quantity,
        })),
      }),
    })

    const json = await response.json().catch(() => null)
    setPending(false)

    if (!response.ok || !json?.success) {
      setError(json?.message || 'No se pudo confirmar tu pedido.')
      return
    }

    try {
      sessionStorage.removeItem(storageKey)
    } catch {
      // Ignore
    }

    router.replace(`/my-orders/${json.data.id}`)
    router.refresh()
  }

  if (!loaded) {
    return (
      <div className="py-16 text-center text-xs text-muted-foreground">
        Cargando resumen del pedido…
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href={`/catalog/${business.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft size={14} /> Volver al catálogo de {business.name}
      </Link>

      <section className="rounded-2xl border border-border bg-white p-6">
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef4f1] text-[#174535]">
            <ShoppingBag size={18} />
          </div>
          <div>
            <p className="eyebrow">CONFIRMACIÓN DE PEDIDO</p>
            <h1 className="text-lg font-semibold">{business.name}</h1>
          </div>
        </div>

        {resolvedItems.length ? (
          <form className="mt-5 space-y-5" onSubmit={submitOrder}>
            <div className="space-y-2 rounded-xl bg-neutral-50 p-4 text-xs">
              {resolvedItems.map((item) => (
                <div key={item.product_id} className="flex justify-between">
                  <span>
                    {item.quantity} × {item.name}
                  </span>
                  <strong>{formatMoney(item.unit_price * item.quantity)}</strong>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-semibold">
                <span>Total</span>
                <span>{formatMoney(total)}</span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-xs font-semibold">
                Tu nombre
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Teléfono de contacto
                <input
                  required
                  minLength={6}
                  maxLength={32}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+51 999 999 999"
                  className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
                />
              </label>
            </div>

            <label className="grid gap-1 text-xs font-semibold">
              Indicaciones para la bodega <span className="optional">Opcional</span>
              <textarea
                rows={2}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hora aproximada de recojo o referencia"
                className="rounded-lg border border-border bg-white p-3 text-xs"
              />
            </label>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="button button-primary w-full"
            >
              {pending ? <LoaderCircle className="spin" size={16} /> : <CheckCircle2 size={16} />}
              Confirmar pedido
            </button>
          </form>
        ) : (
          <div className="py-10 text-center text-xs text-muted-foreground">
            <p>No tienes productos en tu carrito para {business.name}.</p>
            <Link href={`/catalog/${business.slug}`} className="button button-primary button-small mt-4">
              Explorar catálogo
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
