import { apiError, apiSuccess, handleApiRoute } from '@/lib/api/helpers'
import { hasPublicSupabaseEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  return handleApiRoute('/api/health', 'GET', async () => {
    const envConfigured = hasPublicSupabaseEnv()
    if (!envConfigured) {
      return apiError(
        'ENV_MISSING',
        'Variables públicas de Supabase no configuradas.',
        503,
        { status: 'degraded', supabaseConfigured: false },
      )
    }

    const supabase = await createClient()
    const { error } = await supabase.from('businesses').select('id').limit(1)

    if (error) {
      return apiError(
        'DATABASE_UNREACHABLE',
        'No se pudo verificar la conexión con Supabase.',
        503,
        { status: 'degraded', supabaseConfigured: true },
      )
    }

    return apiSuccess(
      {
        status: 'ok',
        service: 'cloudbodega',
        timezone: 'America/Lima',
        timestamp: new Date().toISOString(),
      },
      'Servicio operativo',
    )
  })
}
