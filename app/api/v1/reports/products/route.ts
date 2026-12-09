import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, getApiAuthContext, handleApiRoute } from '@/lib/api/helpers'
import { limaDateKeyToUtcRange, toLimaDateKey } from '@/lib/format'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/reports/products', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const sp = request.nextUrl.searchParams
    const fromDate = sp.get('from') ?? toLimaDateKey(new Date(Date.now() - 30 * 86400000))
    const toDate = sp.get('to') ?? toLimaDateKey(new Date())

    const { data, error } = await supabase
      .from('orders')
      .select('status,order_items(product_id,product_name,quantity,subtotal)')
      .eq('business_id', membership.business_id)
      .neq('status', 'cancelled')
      .gte('created_at', limaDateKeyToUtcRange(fromDate).startIso)
      .lt('created_at', limaDateKeyToUtcRange(toDate).endIso)

    if (error) return apiError('DATABASE_ERROR', 'No se pudo consultar rotación de productos.', 500)

    const map = new Map<string, { productId: string | null; name: string; quantity: number; revenue: number }>()
    for (const order of data ?? []) {
      for (const item of order.order_items ?? []) {
        const key = item.product_id ?? item.product_name
        const curr = map.get(key) ?? {
          productId: item.product_id,
          name: item.product_name,
          quantity: 0,
          revenue: 0,
        }
        curr.quantity += item.quantity
        curr.revenue += Number(item.subtotal)
        map.set(key, curr)
      }
    }

    const ranking = Array.from(map.values())
      .map((r) => ({ ...r, revenue: Number(r.revenue.toFixed(2)) }))
      .sort((a, b) => b.quantity - a.quantity)

    return apiSuccess(ranking, 'Ranking de productos obtenido correctamente')
  })
}
