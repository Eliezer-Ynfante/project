import type { NextRequest } from 'next/server'
import {
  apiError,
  apiSuccess,
  getApiAuthContext,
  handleApiRoute,
  parsePagination,
} from '@/lib/api/helpers'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/reports/daily', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const { page, pageSize, from, to } = parsePagination(request.nextUrl.searchParams)
    const { data, error, count } = await supabase
      .from('daily_sales_reports')
      .select('id,business_id,report_date,total_sales,orders_count,delivered_orders_count,generated_at', {
        count: 'exact',
      })
      .eq('business_id', membership.business_id)
      .order('report_date', { ascending: false })
      .range(from, to)

    if (error) return apiError('DATABASE_ERROR', 'No se pudieron consultar reportes diarios.', 500)

    const total = count ?? 0
    return apiSuccess(data ?? [], 'Reportes diarios obtenidos correctamente', 200, {
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    })
  })
}
