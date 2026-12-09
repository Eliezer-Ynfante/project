import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getServerAdminEnv } from '@/lib/env'

/**
 * Cliente administrativo de Supabase usando SUPABASE_SECRET_KEY.
 * Uso exclusivo en el servidor (Cron Jobs, aceptación segura de invitaciones, healthchecks).
 */
export function createAdminClient() {
  const { url, secretKey } = getServerAdminEnv()
  return createSupabaseClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
