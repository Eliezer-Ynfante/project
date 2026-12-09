export class ConfigurationError extends Error {
  readonly missingVars: string[]

  constructor(missingVars: string[]) {
    super(
      `Faltan variables de entorno requeridas para iniciar CloudBodega: ${missingVars.join(', ')}. Configúralas en Vercel o en tu archivo .env local.`,
    )
    this.name = 'ConfigurationError'
    this.missingVars = missingVars
  }
}

export function getPublicSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()

  const missing: string[] = []
  if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL')
  if (!publishableKey) missing.push('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')

  if (missing.length > 0) {
    throw new ConfigurationError(missing)
  }

  return { url: url!, publishableKey: publishableKey! }
}

export function getServerAdminEnv() {
  const { url } = getPublicSupabaseEnv()
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!secretKey) {
    throw new ConfigurationError(['SUPABASE_SECRET_KEY'])
  }
  return { url, secretKey }
}

export function getCronSecret(): string {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) {
    throw new ConfigurationError(['CRON_SECRET'])
  }
  return secret
}

export function hasPublicSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
  )
}
