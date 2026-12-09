import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AcceptInvitationCard } from '@/components/auth/accept-invitation-card'

export const metadata: Metadata = {
  title: 'Aceptar invitación',
  robots: { index: false, follow: false },
}

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`)
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10">
      <AcceptInvitationCard token={token} userEmail={user.email ?? null} />
    </main>
  )
}
