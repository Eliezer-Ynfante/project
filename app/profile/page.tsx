import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, Boxes, ClipboardList, UserRound } from 'lucide-react'
import { getSessionContext } from '@/lib/auth/session'
import { ProfileForm } from '@/components/profile/profile-form'

export const metadata: Metadata = {
  title: 'Mi perfil',
  robots: { index: false, follow: false },
}

export default async function CustomerProfilePage() {
  const session = await getSessionContext()
  if (!session) redirect('/login?next=/profile')

  const roleLabel =
    session.role === 'owner'
      ? 'Propietario'
      : session.role === 'employee'
        ? 'Empleado'
        : 'Cliente'

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <Link href="/" className="brand">
            <span className="brand-mark">
              <Boxes size={18} />
            </span>
            <span>cloudbodega</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/my-orders" className="button button-quiet button-small">
              <ClipboardList size={15} /> Mis pedidos
            </Link>
            {session.membership && (
              <Link href="/dashboard" className="button button-primary button-small">
                <UserRound size={15} /> Ir al panel
              </Link>
            )}
          </div>
        </header>

        <Link
          href="/my-orders"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={14} /> Volver a mis pedidos
        </Link>

        <ProfileForm
          userId={session.user.id}
          email={session.user.email}
          roleLabel={roleLabel}
          initialFullName={session.profile?.full_name ?? ''}
          initialPhone={session.profile?.phone ?? null}
        />
      </div>
    </main>
  )
}
