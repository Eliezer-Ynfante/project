import type { NextRequest } from 'next/server'
import {
  apiError,
  apiSuccess,
  getApiAuthContext,
  handleApiRoute,
  parsePagination,
} from '@/lib/api/helpers'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/inventory', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const sp = request.nextUrl.searchParams
    const { page, pageSize, from, to } = parsePagination(sp)
    const lowOnly = sp.get('lowStock') === 'true'

    const { data, error, count } = await supabase
      .from('products')
      .select('id,name,sku,stock,min_stock,price,cost_price,is_active,updated_at', {
        count: 'exact',
      })
      .eq('business_id', membership.business_id)
      .eq('is_active', true)
      .order('name')
      .range(from, to)

    if (error) return apiError('DATABASE_ERROR', 'No se pudo consultar el inventario.', 500)

    const items = lowOnly
      ? (data ?? []).filter((item) => item.stock <= item.min_stock)
      : (data ?? [])

    const total = lowOnly ? items.length : (count ?? 0)
    return apiSuccess(items, 'Inventario obtenido correctamente', 200, {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    })
  })
}
