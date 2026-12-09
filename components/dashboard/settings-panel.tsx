'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ExternalLink, LoaderCircle, Save, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { businessSchema } from '@/lib/validations/schemas'
import type { Business } from '@/types'

export function SettingsPanel({ business }: { business: Business }) {
  const router = useRouter()
  const [name, setName] = useState(business.name)
  const [description, setDescription] = useState(business.description ?? '')
  const [address, setAddress] = useState(business.address ?? '')
  const [phone, setPhone] = useState(business.phone ?? '')
  const [email, setEmail] = useState(business.email ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setFeedback('')

    const parsed = businessSchema.safeParse({
      name,
      description: description.trim() || null,
      address: address.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisa los datos del negocio.')
      return
    }

    setPending(true)
    const { error: updateError } = await createClient()
      .from('businesses')
      .update({
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        address: parsed.data.address ?? null,
        phone: parsed.data.phone ?? null,
        email: parsed.data.email ?? null,
      })
      .eq('id', business.id)
    setPending(false)

    if (updateError) {
      setError('No se pudieron guardar los cambios del negocio.')
      return
    }

    setFeedback('Configuración del negocio actualizada.')
    router.refresh()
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

      <section className="surface-card p-6 max-w-2xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <p className="eyebrow">CONFIGURACIÓN GENERAL</p>
            <h2 className="mt-1 text-base font-semibold">{business.name}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Moneda: {business.currency} · Zona horaria: {business.timezone}
            </p>
          </div>
          <Link
            href={`/catalog/${business.slug}`}
            className="button button-quiet button-small"
            target="_blank"
          >
            <ExternalLink size={14} /> Ver catálogo público
          </Link>
        </div>

        <form className="grid gap-4" onSubmit={handleSave}>
          <label className="grid gap-1 text-xs font-semibold">
            Nombre del negocio
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={120}
              className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Descripción pública
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={2}
              className="rounded-lg border border-border bg-white p-3 text-xs"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-semibold">
              Teléfono
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={32}
                className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Correo de contacto
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={254}
                className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
              />
            </label>
          </div>
          <label className="grid gap-1 text-xs font-semibold">
            Dirección
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              maxLength={240}
              className="h-10 rounded-lg border border-border bg-white px-3 text-xs"
            />
          </label>

          <div className="flex justify-end pt-2">
            <button className="button button-primary" type="submit" disabled={pending}>
              {pending ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}
              Guardar configuración
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
