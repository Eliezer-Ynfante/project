'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, LoaderCircle, Save } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { profileSchema } from '@/lib/validations/schemas'

interface Props {
  userId: string
  email: string | null
  roleLabel: string
  initialFullName: string
  initialPhone: string | null
}

export function ProfileForm({ userId, email, roleLabel, initialFullName, initialPhone }: Props) {
  const router = useRouter()
  const [fullName, setFullName] = useState(initialFullName)
  const [phone, setPhone] = useState(initialPhone ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSaved('')

    const parsed = profileSchema.safeParse({
      full_name: fullName,
      phone: phone.trim() || null,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos ingresados.')
      return
    }

    setPending(true)
    const { error: updateError } = await createClient()
      .from('profiles')
      .update({
        full_name: parsed.data.full_name,
        phone: parsed.data.phone ?? null,
      })
      .eq('id', userId)
    setPending(false)

    if (updateError) {
      setError('No se pudo actualizar tu perfil. Inténtalo nuevamente.')
      return
    }

    setSaved('Perfil actualizado correctamente.')
    router.refresh()
  }

  return (
    <section className="surface-card p-6 max-w-xl">
      <div className="mb-5 border-b border-border pb-4">
        <p className="eyebrow">CUENTA PERSONAL</p>
        <h2 className="mt-1 text-base font-semibold">Datos personales</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Rol asignado en base de datos: <strong>{roleLabel}</strong>
        </p>
      </div>

      <form className="grid gap-4" onSubmit={handleSubmit}>
        <label className="grid gap-1.5 text-xs font-semibold">
          Correo electrónico
          <input
            type="email"
            value={email ?? ''}
            disabled
            className="h-10 rounded-lg border border-border bg-neutral-100 px-3 text-xs text-muted-foreground"
          />
        </label>

        <label className="grid gap-1.5 text-xs font-semibold">
          Nombre completo
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            minLength={2}
            maxLength={120}
            className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
          />
        </label>

        <label className="grid gap-1.5 text-xs font-semibold">
          Teléfono
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={32}
            placeholder="+51 999 999 999"
            className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="form-success flex items-center gap-2" role="status">
            <CheckCircle2 size={15} /> {saved}
          </p>
        )}

        <div className="flex justify-end pt-2">
          <button className="button button-primary" type="submit" disabled={pending}>
            {pending ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}
            Guardar cambios
          </button>
        </div>
      </form>
    </section>
  )
}
