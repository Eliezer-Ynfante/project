'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowRight, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    setPending(true)
    setNotice('')

    const redirectTo = new URL(
      process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ?? `${window.location.origin}/auth/callback`,
    )
    redirectTo.searchParams.set('next', '/auth/reset-password')
    await createClient().auth.resetPasswordForEmail(email, { redirectTo: redirectTo.toString() })

    setPending(false)
    setNotice('Si existe una cuenta asociada, recibirás un enlace para cambiar la contraseña.')
  }

  return <div className="auth-card">
    <div className="auth-icon"><LockKeyhole size={21} /></div>
    <p className="eyebrow">CLOUDBODEGA · PERÚ</p>
    <h1>Recupera tu acceso.</h1>
    <p className="auth-intro">Indica el correo de tu cuenta. Te enviaremos un enlace seguro para crear una contraseña nueva.</p>
    <form className="auth-form" onSubmit={submit}>
      <label>Correo electrónico<span className="input-wrap"><Mail size={17} /><input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="nombre@correo.com" /></span></label>
      {notice && <p className="form-success" role="status">{notice}</p>}
      <button className="button button-primary auth-submit" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={17} /> : <>Enviar enlace<ArrowRight size={17} /></>}</button>
    </form>
    <p className="auth-switch"><Link href="/login">Volver a iniciar sesión</Link></p>
    <p className="auth-legal">Si el enlace expiró, puedes solicitar uno nuevo desde esta página.</p>
  </div>
}
