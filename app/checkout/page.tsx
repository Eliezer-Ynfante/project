import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Boxes } from 'lucide-react'
import { getSessionContext } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { CheckoutClient } from '@/components/catalog/checkout-client'

export const metadata: Metadata = {
  title: 'Confirmar pedido',
  robots: { index: false, follow: false },
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ business?: string }>
}) {
  const { business: slug } = await searchParams
  const session = await getSessionContext()

  if (!session) {
    const nextUrl = slug ? `/checkout?business=${encodeURIComponent(slug)}` : '/checkout'
    redirect(`/login?next=${encodeURIComponent(nextUrl)}`)
  }

  if (!slug) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Selecciona una bodega</h1>
        <p className="mt-2 text-xs text-muted-foreground">
          Ingresa primero al catálogo público de una bodega para armar tu pedido.
        </p>
        <Link href="/my-orders" className="button button-primary button-small mt-5">
          Ver mis pedidos
        </Link>
      </main>
    )
  }

  const supabase = await createClient()
  const { data: business } = await supabase
    .from('businesses')
    .select('id, name, slug')
    .eq('slug', slug)
    .maybeSingle()

  if (!business) {
    redirect('/my-orders')
  }

  const { data: products } = await supabase
    .from('products')
    .select('id, name, price, stock')
    .eq('business_id', business.id)
    .eq('is_active', true)

  const serverProducts = (products ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    in_stock: Number(p.stock) > 0,
  }))

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <header className="mx-auto mb-6 flex max-w-2xl items-center justify-between border-b border-border pb-4">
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

      <CheckoutClient
        business={business}
        serverProducts={serverProducts}
        defaultName={session.profile?.full_name ?? ''}
        defaultPhone={session.profile?.phone ?? ''}
      />
    </main>
  )
}
