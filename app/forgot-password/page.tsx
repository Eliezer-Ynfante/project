import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Boxes, ChartNoAxesCombined, PackageCheck } from 'lucide-react'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export const metadata: Metadata = {
  title: 'Recuperar contraseña',
  description: 'Solicita un enlace seguro para recuperar el acceso a CloudBodega.',
}

export default function ForgotPasswordPage() {
  return <main className="auth-layout"><div className="auth-visual"><Link href="/" className="brand brand-light"><span className="brand-mark"><Boxes size={19} /></span>cloudbodega</Link><div className="visual-copy"><span className="visual-kicker">TU NEGOCIO, EN ORDEN</span><h2>Tu operación<br />te espera.</h2><p>Recupera tu acceso de manera segura y vuelve al control de tu negocio.</p></div><div className="visual-footer"><span><PackageCheck size={16} /> Inventario al día</span><span><ChartNoAxesCombined size={16} /> Operación clara</span></div></div><section className="auth-panel"><Link className="back-link" href="/login"><ArrowLeft size={16} /> Volver al acceso</Link><ForgotPasswordForm /></section></main>
}
