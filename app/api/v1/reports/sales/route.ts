import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, getApiAuthContext, handleApiRoute } from '@/lib/api/helpers'
import { limaDateKeyToUtcRange, toLimaDateKey } from '@/lib/format'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/v1/reports/sales', 'GET', async () => {
    const { supabase, user, membership } = await getApiAuthContext()
    if (!user) return apiError('UNAUTHORIZED', 'Debes iniciar sesión.', 401)
    if (!membership) return apiError('FORBIDDEN', 'Acceso denegado.', 403)

    const sp = request.nextUrl.searchParams
    const fromDate = sp.get('from') ?? toLimaDateKey(new Date(Date.now() - 30 * 86400000))
    const toDate = sp.get('to') ?? toLimaDateKey(new Date())

    const { data, error } = await supabase
      .from('orders')
      .select('id,status,total,created_at')
      .eq('business_id', membership.business_id)
      .gte('created_at', limaDateKeyToUtcRange(fromDate).startIso)
      .lt('created_at', limaDateKeyToUtcRange(toDate).endIso)

    if (error) return apiError('DATABASE_ERROR', 'No se pudo generar el reporte de ventas.', 500)

    const orders = data ?? []
    const delivered = orders.filter((o) => o.status === 'delivered')
    const totalSales = delivered.reduce((s, o) => s + Number(o.total), 0)

    return apiSuccess(
      {
        from: fromDate,
        to: toDate,
        timezone: 'America/Lima',
        currency: 'PEN',
        totalSales: Number(totalSales.toFixed(2)),
        ordersCount: orders.length,
        byStatus: {
          pending: orders.filter((o) => o.status === 'pending').length,
          prepared: orders.filter((o) => o.status === 'prepared').length,
          delivered: delivered.length,
          cancelled: orders.filter((o) => o.status === 'cancelled').length,
        },
      },
      'Reporte de ventas generado correctamente',
    )
  })
}
