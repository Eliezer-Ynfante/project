import type { NextRequest } from 'next/server'
import { apiError, apiSuccess, handleApiRoute } from '@/lib/api/helpers'
import { getCronSecret } from '@/lib/env'
import { toLimaDateKey } from '@/lib/format'
import { logger } from '@/lib/logger'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(request: NextRequest) {
  return handleApiRoute('/api/cron/daily-sales', 'GET', async () => {
    const expectedSecret = getCronSecret()
    const authHeader = request.headers.get('authorization')

    if (authHeader !== `Bearer ${expectedSecret}`) {
      logger.warn('Unauthorized cron invocation attempt', {
        route: '/api/cron/daily-sales',
        method: 'GET',
        status: 401,
      })
      return apiError('UNAUTHORIZED', 'Autorización de cron inválida.', 401)
    }

    // Calcular fecha de ayer en America/Lima
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const targetDate = toLimaDateKey(yesterday)

    const admin = createAdminClient()
    const { data: businesses, error: bizError } = await admin
      .from('businesses')
      .select('id, name')

    if (bizError) {
      logger.error('Failed to list businesses in daily-sales cron', {
        route: '/api/cron/daily-sales',
        errorCode: bizError.code,
      })
      return apiError('DATABASE_ERROR', 'No se pudieron consultar los negocios.', 500)
    }

    let processed = 0
    const errors: { businessId: string; code?: string }[] = []

    for (const biz of businesses ?? []) {
      const { error: rpcError } = await admin.rpc('generate_daily_sales_summary', {
        target_business: biz.id,
        target_date: targetDate,
      })
      if (rpcError) {
        errors.push({ businessId: biz.id, code: rpcError.code })
        logger.error('Failed generating daily summary', {
          route: '/api/cron/daily-sales',
          businessId: biz.id,
          errorCode: rpcError.code,
        })
      } else {
        processed += 1
      }
    }

    return apiSuccess(
      {
        reportDate: targetDate,
        timezone: 'America/Lima',
        businessesProcessed: processed,
        errorsCount: errors.length,
      },
      'Resumen diario de ventas ejecutado',
    )
  })
}
