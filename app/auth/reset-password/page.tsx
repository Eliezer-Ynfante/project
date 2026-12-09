import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, Boxes, ChartNoAxesCombined, PackageCheck } from 'lucide-react'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Nueva contraseña',
  description: 'Define una contraseña nueva para continuar usando CloudBodega.',
  robots: { index: false, follow: false },
}

export default async function ResetPasswordPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/forgot-password')

  return <main className="auth-layout"><div className="auth-visual"><Link href="/" className="brand brand-light"><span className="brand-mark"><Boxes size={19} /></span>cloudbodega</Link><div className="visual-copy"><span className="visual-kicker">TU NEGOCIO, EN ORDEN</span><h2>Un nuevo acceso.<br />La misma claridad.</h2><p>Define una contraseña nueva para continuar administrando tu negocio.</p></div><div className="visual-footer"><span><PackageCheck size={16} /> Inventario al día</span><span><ChartNoAxesCombined size={16} /> Operación clara</span></div></div><section className="auth-panel"><Link className="back-link" href="/forgot-password"><ArrowLeft size={16} /> Solicitar otro enlace</Link><ResetPasswordForm /></section></main>
}
