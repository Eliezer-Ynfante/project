'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, LoaderCircle, Store } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function BusinessSetupForm({ name }: { name: string }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const businessName = String(form.get('businessName') ?? '').trim()
    const phone = String(form.get('phone') ?? '').trim()
    const address = String(form.get('address') ?? '').trim()
    const slug = businessName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    setPending(true); setError('')
    const { error: rpcError } = await createClient().rpc('create_business', { business_name: businessName, business_slug: slug, business_phone: phone || null, business_address: address || null })
    setPending(false)
    if (rpcError) {
      setError(rpcError.code === '23505' ? 'Ese enlace de catálogo ya está ocupado. Prueba con otro nombre.' : 'No se pudo guardar el negocio. Revisa los datos e inténtalo nuevamente.')
      return
    }
    router.refresh()
  }

  return <main className="setup-page"><div className="setup-steps"><span className="step-active">1</span><span className="step-line" /><span className="step-idle">2</span></div><div className="setup-icon"><Store size={24} /></div><p className="eyebrow">HOLA, {name.split(' ')[0].toUpperCase()}</p><h1>Configuremos tu bodega.</h1><p className="setup-copy">Este espacio será la base para organizar productos, inventario y pedidos.</p><form className="setup-form" onSubmit={submit}><label>Nombre del negocio<input name="businessName" required minLength={2} maxLength={120} placeholder="Ej. Bodega San José" /></label><label>Teléfono <span className="optional">Opcional</span><input name="phone" maxLength={32} placeholder="+51 999 999 999" /></label><label>Dirección <span className="optional">Opcional</span><input name="address" maxLength={240} placeholder="Trujillo, La Libertad" /></label>{error && <p className="form-error" role="alert">{error}</p>}<button className="button button-primary" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={17} /> : <>Crear espacio de trabajo <ArrowRight size={17} /></>}</button></form><p className="setup-foot">Tu espacio y el rol de propietario se crean de forma segura en Supabase.</p></main>
}
