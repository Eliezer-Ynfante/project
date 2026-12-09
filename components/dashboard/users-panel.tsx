'use client'

import { useState } from 'react'
import { Copy, MailPlus, Shield, Trash2, UserCheck, UserX, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDateLima } from '@/lib/format'
import { invitationSchema } from '@/lib/validations/schemas'
import type { BusinessInvitation, BusinessMember } from '@/types'

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function UsersPanel({
  businessId,
  currentUserId,
  initialMembers,
  initialInvitations,
}: {
  businessId: string
  currentUserId: string
  initialMembers: BusinessMember[]
  initialInvitations: BusinessInvitation[]
}) {
  const [members, setMembers] = useState<BusinessMember[]>(initialMembers)
  const [invitations, setInvitations] = useState<BusinessInvitation[]>(initialInvitations)
  const [email, setEmail] = useState('')
  const [createdLink, setCreatedLink] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  async function createInvitation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFeedback('')
    setCreatedLink('')

    const parsed = invitationSchema.safeParse({ email, role: 'employee' })
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Correo inválido.')
      return
    }

    setPending(true)
    const rawToken = `${crypto.randomUUID()}-${crypto.randomUUID()}`
    const tokenHash = await sha256Hex(rawToken)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

    const { data, error: insertError } = await createClient()
      .from('business_invitations')
      .insert({
        business_id: businessId,
        email: parsed.data.email.toLowerCase(),
        role: 'employee',
        token_hash: tokenHash,
        expires_at: expiresAt,
        created_by: currentUserId,
      })
      .select('id,business_id,email,role,expires_at,accepted_at,created_by,created_at')
      .single()
    setPending(false)

    if (insertError || !data) {
      setError('No se pudo crear la invitación.')
      return
    }

    const link = `${window.location.origin}/invite/${rawToken}`
    setCreatedLink(link)
    setInvitations((curr) => [data as BusinessInvitation, ...curr])
    setEmail('')
    setFeedback('Invitación generada. Comparte el enlace seguro con el empleado (vigente 7 días).')
  }

  async function toggleMember(member: BusinessMember) {
    if (member.role === 'owner') return
    setPending(true)
    const nextActive = !member.is_active
    const { error: updateError } = await createClient()
      .from('business_members')
      .update({ is_active: nextActive })
      .eq('id', member.id)
      .eq('business_id', businessId)
    setPending(false)

    if (updateError) {
      setError('No se pudo actualizar el estado del empleado.')
      return
    }
    setMembers((curr) =>
      curr.map((m) => (m.id === member.id ? { ...m, is_active: nextActive } : m)),
    )
    setFeedback(nextActive ? 'Empleado reactivado.' : 'Acceso de empleado desactivado.')
  }

  async function revokeInvitation(id: string) {
    setPending(true)
    const { error: delError } = await createClient()
      .from('business_invitations')
      .delete()
      .eq('id', id)
      .eq('business_id', businessId)
    setPending(false)

    if (delError) {
      setError('No se pudo revocar la invitación.')
      return
    }
    setInvitations((curr) => curr.filter((inv) => inv.id !== id))
    setFeedback('Invitación revocada.')
  }

  return (
    <div className="space-y-4">
      {(feedback || error) && (
        <div
          className={`feedback ${error ? 'feedback-error' : ''}`}
          role={error ? 'alert' : 'status'}
        >
          {error || feedback}
          <button
            onClick={() => {
              setError('')
              setFeedback('')
            }}
            aria-label="Cerrar mensaje"
          >
            <X size={15} />
          </button>
        </div>
      )}

      <section className="surface-card p-5">
        <h2 className="text-sm font-semibold">Invitar empleado</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          La invitación verifica el correo exacto, el vencimiento y el token seguro en PostgreSQL.
        </p>

        <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={createInvitation}>
          <label className="grid min-w-[240px] flex-1 gap-1 text-xs font-semibold">
            Correo del empleado
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="empleado@correo.com"
              className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
            />
          </label>
          <button type="submit" disabled={pending} className="button button-primary button-small">
            <MailPlus size={15} /> Generar invitación
          </button>
        </form>

        {createdLink && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs">
            <code className="break-all text-emerald-950">{createdLink}</code>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(createdLink)}
              className="button button-quiet button-small"
            >
              <Copy size={14} /> Copiar enlace
            </button>
          </div>
        )}
      </section>

      <section className="surface-card table-card">
        <h2 className="mb-3 text-sm font-semibold">Miembros del negocio</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Usuario</th>
                <th>Rol</th>
                <th>Estado</th>
                <th>Ingreso</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.profile?.full_name ?? m.user_id.slice(0, 8)}</strong>
                    <small className="table-sub">{m.profile?.phone ?? 'Sin teléfono'}</small>
                  </td>
                  <td>
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Shield size={13} /> {m.role === 'owner' ? 'Propietario' : 'Empleado'}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`product-status ${
                        m.is_active ? 'product-status-on' : 'product-status-off'
                      }`}
                    >
                      <span />
                      {m.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>{formatDateLima(m.created_at)}</td>
                  <td>
                    {m.role === 'employee' && (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => toggleMember(m)}
                        className="table-action inline-flex items-center gap-1"
                      >
                        {m.is_active ? <UserX size={13} /> : <UserCheck size={13} />}
                        {m.is_active ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface-card table-card">
        <h2 className="mb-3 text-sm font-semibold">Invitaciones enviadas</h2>
        {invitations.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Correo</th>
                  <th>Estado</th>
                  <th>Vence</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => {
                  const expired = !inv.accepted_at && new Date(inv.expires_at) <= new Date()
                  return (
                    <tr key={inv.id}>
                      <td>{inv.email}</td>
                      <td>
                        {inv.accepted_at
                          ? 'Aceptada'
                          : expired
                            ? 'Expirada'
                            : 'Pendiente'}
                      </td>
                      <td>{formatDateLima(inv.expires_at)}</td>
                      <td>
                        {!inv.accepted_at && (
                          <button
                            type="button"
                            disabled={pending}
                            onClick={() => revokeInvitation(inv.id)}
                            className="table-action inline-flex items-center gap-1 text-red-700"
                          >
                            <Trash2 size={13} /> Revocar
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No hay invitaciones registradas.</p>
        )}
      </section>
    </div>
  )
}
