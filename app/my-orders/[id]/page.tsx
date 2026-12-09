import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, Boxes } from 'lucide-react'
import { getSessionContext } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { CustomerOrderDetail } from '@/components/orders/customer-order-detail'
import type { Order } from '@/types'

export const metadata: Metadata = {
  title: 'Detalle de pedido',
  robots: { index: false, follow: false },
}

export default async function MyOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await getSessionContext()
  if (!session) redirect(`/login?next=${encodeURIComponent(`/my-orders/${id}`)}`)

  const supabase = await createClient()
  const { data: order } = await supabase
    .from('orders')
    .select(
      'id,business_id,customer_id,created_by,order_number,status,subtotal,total,customer_name,customer_phone,notes,created_at,updated_at,prepared_at,delivered_at,cancelled_at,order_items(id,order_id,product_id,product_name,quantity,unit_price,subtotal,created_at),business:businesses(name,slug)',
    )
    .eq('id', id)
    .eq('customer_id', session.user.id)
    .maybeSingle()

  if (!order) notFound()

  const biz = Array.isArray(order.business) ? order.business[0] : order.business

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center justify-between border-b border-border pb-4">
          <Link href="/" className="brand">
            <span className="brand-mark">
              <Boxes size={18} />
            </span>
            <span>cloudbodega</span>
          </Link>
          <Link href="/my-orders" className="button button-quiet button-small">
            Mis pedidos
          </Link>
        </header>

        <Link
          href="/my-orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={14} /> Volver al historial
        </Link>

        <CustomerOrderDetail
          order={order as unknown as Order}
          businessName={(biz as { name?: string } | null)?.name ?? 'Bodega'}
          businessSlug={(biz as { slug?: string } | null)?.slug ?? null}
        />
      </div>
    </main>
  )
}
