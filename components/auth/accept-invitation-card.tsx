'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, LoaderCircle, ShieldCheck, XCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function AcceptInvitationCard({
  token,
  userEmail,
}: {
  token: string
  userEmail: string | null
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [accepted, setAccepted] = useState(false)

  async function accept() {
    setPending(true)
    setError('')
    const { error: rpcError } = await createClient().rpc('accept_business_invitation', {
      invite_token: token,
    })
    setPending(false)

    if (rpcError) {
      const msg = rpcError.message
      if (msg.includes('invitation_expired')) {
        setError('Esta invitación ya venció. Solicita una nueva al propietario del negocio.')
      } else if (msg.includes('invitation_already_accepted')) {
        setError('Esta invitación ya fue utilizada.')
      } else if (msg.includes('invitation_email_mismatch')) {
        setError(
          `Esta invitación pertenece a otro correo electrónico. Has iniciado sesión como ${userEmail ?? 'usuario actual'}.`,
        )
      } else {
        setError('No se pudo validar la invitación. Verifica el enlace.')
      }
      return
    }

    setAccepted(true)
    setTimeout(() => {
      router.replace('/dashboard')
      router.refresh()
    }, 1000)
  }

  return (
    <div className="mx-auto mt-20 max-w-md rounded-2xl border border-border bg-white p-7 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#eef4f1] text-[#174535]">
        <ShieldCheck size={24} />
      </div>
      <p className="eyebrow">INVITACIÓN DE EQUIPO</p>
      <h1 className="mt-2 text-2xl font-semibold">Unirte a una bodega</h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Has iniciado sesión como <strong>{userEmail}</strong>. Al aceptar, obtendrás acceso de
        empleado al negocio que te invitó.
      </p>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-left text-xs text-red-700">
          <XCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {accepted ? (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-lg bg-[#eef4f1] p-3 text-xs font-semibold text-[#174535]">
          <CheckCircle2 size={16} /> Invitación aceptada. Redirigiendo al panel…
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-2">
          <button
            className="button button-primary w-full"
            type="button"
            disabled={pending}
            onClick={accept}
          >
            {pending ? <LoaderCircle className="spin" size={16} /> : 'Aceptar invitación'}
          </button>
          <Link href="/" className="button button-quiet w-full">
            Cancelar
          </Link>
        </div>
      )}
    </div>
  )
}
