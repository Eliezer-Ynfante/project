import { createBrowserClient } from '@supabase/ssr'
import { getPublicSupabaseEnv } from '@/lib/env'

let browserClient: ReturnType<typeof createBrowserClient> | undefined

export function createClient() {
  const { url, publishableKey } = getPublicSupabaseEnv()
  browserClient ??= createBrowserClient(url, publishableKey, {
    cookieOptions: { secure: process.env.NODE_ENV === 'production' },
  })
  return browserClient
}
