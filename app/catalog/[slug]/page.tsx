import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import {
  PublicCatalog,
  type PublicCatalogBusiness,
  type PublicCatalogProduct,
} from '@/components/catalog/public-catalog'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const supabase = await createClient()
  const { data: biz } = await supabase
    .from('businesses')
    .select('name, description')
    .eq('slug', slug)
    .maybeSingle()

  if (!biz) return { title: 'Catálogo no encontrado' }
  return {
    title: `${biz.name} — Catálogo`,
    description: biz.description ?? `Productos disponibles en ${biz.name}.`,
  }
}

export default async function CatalogSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabase = await createClient()

  const [{ data: business }, { data: authData }] = await Promise.all([
    supabase
      .from('businesses')
      .select('id, name, slug, description, address, phone, email')
      .eq('slug', slug)
      .maybeSingle(),
    supabase.auth.getUser(),
  ])

  if (!business) notFound()

  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase.from('categories').select('id, name').eq('business_id', business.id).order('name'),
    supabase
      .from('products')
      .select('id, category_id, name, description, price, image_path, stock')
      .eq('business_id', business.id)
      .eq('is_active', true)
      .order('name'),
  ])

  // Proyectar disponibilidad booleana sin exponer cantidades exactas de inventario al público
  const publicProducts: PublicCatalogProduct[] = (products ?? []).map((p) => ({
    id: p.id,
    category_id: p.category_id,
    name: p.name,
    description: p.description,
    price: Number(p.price),
    image_path: p.image_path,
    in_stock: Number(p.stock) > 0,
  }))

  return (
    <PublicCatalog
      business={business as PublicCatalogBusiness}
      categories={(categories ?? []) as { id: string; name: string }[]}
      products={publicProducts}
      isAuthenticated={Boolean(authData.user)}
    />
  )
}
