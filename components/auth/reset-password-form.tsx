'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, LoaderCircle, LockKeyhole } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

export function ResetPasswordForm() {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') ?? '')
    const confirmation = String(form.get('confirmation') ?? '')
    if (password.length < 8 || password.length > 72) {
      setError('La contraseña debe tener entre 8 y 72 caracteres.')
      return
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setPending(true)
    setError('')
    const { error: updateError } = await createClient().auth.updateUser({ password })
    setPending(false)
    if (updateError) {
      setError('El enlace ya no es válido o expiró. Solicita uno nuevo para continuar.')
      return
    }
    router.replace('/dashboard')
    router.refresh()
  }

  return <div className="auth-card">
    <div className="auth-icon"><LockKeyhole size={21} /></div>
    <p className="eyebrow">CLOUDBODEGA · PERÚ</p>
    <h1>Crea una contraseña nueva.</h1>
    <p className="auth-intro">Usa al menos 8 caracteres. Después entrarás al panel con tu sesión actual.</p>
    <form className="auth-form" onSubmit={submit}>
      <label>Nueva contraseña<span className="input-wrap"><LockKeyhole size={17} /><input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} placeholder="Mínimo 8 caracteres" /></span></label>
      <label>Confirmar contraseña<span className="input-wrap"><LockKeyhole size={17} /><input name="confirmation" type="password" autoComplete="new-password" required minLength={8} maxLength={72} placeholder="Repite la contraseña" /></span></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="button button-primary auth-submit" type="submit" disabled={pending}>{pending ? <LoaderCircle className="spin" size={17} /> : <>Actualizar contraseña<ArrowRight size={17} /></>}</button>
    </form>
  </div>
}
