import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Boxes, ClipboardList, UserRound } from 'lucide-react'
import { getSessionContext } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { formatDateTimeLima, formatMoney } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Mis pedidos',
  robots: { index: false, follow: false },
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  prepared: 'Preparado',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
}

export default async function MyOrdersPage() {
  const session = await getSessionContext()
  if (!session) redirect('/login?next=/my-orders')

  const supabase = await createClient()
  const { data: orders } = await supabase
    .from('orders')
    .select('id, order_number, status, total, created_at, business:businesses(name, slug)')
    .eq('customer_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <Link href="/" className="brand">
            <span className="brand-mark">
              <Boxes size={18} />
            </span>
            <span>cloudbodega</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/profile" className="button button-quiet button-small">
              <UserRound size={15} /> Mi perfil
            </Link>
            {session.membership && (
              <Link href="/dashboard" className="button button-primary button-small">
                Panel de bodega
              </Link>
            )}
          </div>
        </header>

        <div>
          <p className="eyebrow">PORTAL DEL CLIENTE</p>
          <h1 className="mt-1 text-2xl font-semibold">Mis pedidos</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Consulta el estado y detalle de todos los pedidos realizados con tu cuenta.
          </p>
        </div>

        {orders && orders.length > 0 ? (
          <div className="grid gap-3">
            {orders.map((ord) => {
              const biz = Array.isArray(ord.business) ? ord.business[0] : ord.business
              return (
                <Link
                  key={ord.id}
                  href={`/my-orders/${ord.id}`}
                  className="surface-card flex flex-wrap items-center justify-between gap-4 p-5 transition hover:border-[#174535]"
                >
                  <div>
                    <p className="eyebrow">
                      {ord.order_number} · {(biz as { name?: string } | null)?.name ?? 'Bodega'}
                    </p>
                    <p className="mt-1 text-sm font-semibold">{formatMoney(ord.total)}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTimeLima(ord.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`order-status order-status-${ord.status}`}>
                      {STATUS_LABEL[ord.status] ?? ord.status}
                    </span>
                    <ArrowRight size={16} className="text-muted-foreground" />
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <section className="surface-card orders-empty">
            <ClipboardList size={26} />
            <strong>Aún no tienes pedidos</strong>
            <span>Visita el catálogo de tu bodega favorita para hacer tu primer pedido.</span>
          </section>
        )}
      </div>
    </main>
  )
}
