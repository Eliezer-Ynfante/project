import { createClient } from '@/lib/supabase/server'
import type { Business, BusinessMember, Profile, UserRole } from '@/types'

export interface SessionContext {
  user: { id: string; email: string | null; accountType?: string }
  profile: Profile | null
  membership: BusinessMember | null
  business: Business | null
  role: UserRole
}

export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const [{ data: profile }, { data: memberships }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, phone, created_at, updated_at')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('business_members')
      .select('id, business_id, user_id, role, is_active, created_at')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .limit(1),
  ])

  const membership = (memberships?.[0] as BusinessMember | undefined) ?? null
  let business: Business | null = null

  if (membership) {
    const { data: biz } = await supabase
      .from('businesses')
      .select('id, name, slug, description, address, phone, email, currency, timezone, owner_id, created_at, updated_at')
      .eq('id', membership.business_id)
      .maybeSingle()
    business = (biz as Business | null) ?? null
  }

  const role: UserRole = membership ? membership.role : 'customer'

  return {
    user: {
      id: user.id,
      email: user.email ?? null,
      accountType:
        typeof user.user_metadata?.account_type === 'string'
          ? user.user_metadata.account_type
          : undefined,
    },
    profile: (profile as Profile | null) ?? null,
    membership,
    business,
    role,
  }
}
