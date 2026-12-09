'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, LoaderCircle, LockKeyhole, Mail, Store, UserRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

type Props = { mode: 'login' | 'register' }

export function AuthForm({ mode }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const rawNext = searchParams.get('next')
  const safeNext =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null

  const defaultAccountType =
    safeNext?.startsWith('/checkout') || safeNext?.startsWith('/catalog')
      ? 'customer'
      : 'owner'

  const [accountType, setAccountType] = useState<'owner' | 'customer'>(defaultAccountType)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim().toLowerCase()
    const password = String(form.get('password') ?? '')
    const fullName = String(form.get('fullName') ?? '').trim()
    const phone = String(form.get('phone') ?? '').trim()

    if (password.length < 8) {
      setError('Usa una contraseña de al menos 8 caracteres.')
      return
    }

    setPending(true)
    setError('')
    setNotice('')

    try {
      const supabase = createClient()
      const baseCallback =
        process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ??
        `${window.location.origin}/auth/callback`
      const callbackUrl = new URL(baseCallback)
      if (safeNext) {
        callbackUrl.searchParams.set('next', safeNext)
      }

      const result =
        mode === 'register'
          ? await supabase.auth.signUp({
              email,
              password,
              options: {
                emailRedirectTo: callbackUrl.toString(),
                data: {
                  full_name: fullName,
                  phone: phone || undefined,
                  account_type: accountType,
                },
              },
            })
          : await supabase.auth.signInWithPassword({ email, password })

      setPending(false)

      if (result.error) {
        const message = result.error.message.toLowerCase()
        if (message.includes('confirm') || message.includes('email_not_confirmed')) {
          setError(
            'Confirma tu correo desde el enlace que te enviamos antes de iniciar sesión.',
          )
        } else if (message.includes('password') && message.includes('weak')) {
          setError('La contraseña no cumple los requisitos de seguridad.')
        } else if (message.includes('rate') || message.includes('too many')) {
          setError('Demasiados intentos. Espera un momento y vuelve a intentarlo.')
        } else {
          setError(
            mode === 'login'
              ? 'Correo o contraseña incorrectos.'
              : 'No se pudo crear la cuenta. Revisa los datos e inténtalo nuevamente.',
          )
        }
        return
      }

      if (mode === 'register' && !result.data.session) {
        setNotice(
          'Revisa tu correo para confirmar la cuenta. Luego podrás ingresar a CloudBodega.',
        )
        return
      }

      if (safeNext) {
        router.replace(safeNext)
      } else if (mode === 'register' && accountType === 'customer') {
        router.replace('/my-orders')
      } else {
        router.replace('/dashboard')
      }
      router.refresh()
    } catch {
      setPending(false)
      setError('No se pudo conectar con el servicio de autenticación. Verifica la configuración.')
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-icon">
        <LockKeyhole size={21} />
      </div>
      <p className="eyebrow">CLOUDBODEGA · PERÚ</p>
      <h1>{mode === 'login' ? 'Qué bueno verte.' : 'Abre tu cuenta.'}</h1>
      <p className="auth-intro">
        {mode === 'login'
          ? 'Ingresa para continuar con la operación de tu negocio o revisar tus pedidos.'
          : 'Elige si deseas administrar una bodega o comprar como cliente.'}
      </p>

      <form className="auth-form" onSubmit={handleSubmit}>
        {mode === 'register' && (
          <>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo de cuenta">
              <button
                type="button"
                onClick={() => setAccountType('owner')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                  accountType === 'owner'
                    ? 'border-[#174535] bg-[#eef4f1] text-[#174535]'
                    : 'border-neutral-200 bg-white text-neutral-600'
                }`}
              >
                <Store size={15} /> Tengo una bodega
              </button>
              <button
                type="button"
                onClick={() => setAccountType('customer')}
                className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition ${
                  accountType === 'customer'
                    ? 'border-[#174535] bg-[#eef4f1] text-[#174535]'
                    : 'border-neutral-200 bg-white text-neutral-600'
                }`}
              >
                <UserRound size={15} /> Soy cliente
              </button>
            </div>
            <label>
              Nombre completo
              <span className="input-wrap">
                <UserRound size={17} />
                <input
                  name="fullName"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Tu nombre"
                />
              </span>
            </label>
            <label>
              Teléfono <span className="optional">Opcional</span>
              <span className="input-wrap">
                <input
                  name="phone"
                  autoComplete="tel"
                  maxLength={32}
                  placeholder="+51 999 999 999"
                />
              </span>
            </label>
          </>
        )}

        <label>
          Correo electrónico
          <span className="input-wrap">
            <Mail size={17} />
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder="nombre@correo.com"
            />
          </span>
        </label>

        <label>
          Contraseña
          <span className="input-wrap">
            <LockKeyhole size={17} />
            <input
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={8}
              maxLength={72}
              placeholder="Mínimo 8 caracteres"
            />
          </span>
        </label>

        {mode === 'login' && (
          <div className="auth-forgot-row">
            <Link href="/forgot-password">¿Olvidaste tu contraseña?</Link>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="form-success" role="status">
            {notice}
          </p>
        )}

        <button className="button button-primary auth-submit" type="submit" disabled={pending}>
          {pending ? (
            <LoaderCircle className="spin" size={17} />
          ) : (
            <>
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </form>

      <p className="auth-switch">
        {mode === 'login' ? '¿Aún no tienes cuenta?' : '¿Ya tienes una cuenta?'}{' '}
        <Link
          href={`${mode === 'login' ? '/register' : '/login'}${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''}`}
        >
          {mode === 'login' ? 'Regístrate' : 'Inicia sesión'}
        </Link>
      </p>
      <p className="auth-legal">
        Al continuar aceptas usar CloudBodega para administrar tus operaciones o pedidos.
      </p>
    </div>
  )
}
