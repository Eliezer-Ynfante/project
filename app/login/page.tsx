import { Suspense } from 'react'
import Link from 'next/link'
import { ArrowLeft, Boxes, ChartNoAxesCombined, PackageCheck } from 'lucide-react'
import { AuthForm } from '@/components/auth/auth-form'

export default function LoginPage() {
  return (
    <main className="auth-layout">
      <div className="auth-visual">
        <Link href="/" className="brand brand-light">
          <span className="brand-mark">
            <Boxes size={19} />
          </span>
          cloudbodega
        </Link>
        <div className="visual-copy">
          <span className="visual-kicker">TU NEGOCIO, EN ORDEN</span>
          <h2>
            Menos cuentas.
            <br />
            Más claridad.
          </h2>
          <p>Una forma simple de mantener tus productos, stock y pedidos bajo control.</p>
        </div>
        <div className="visual-footer">
          <span>
            <PackageCheck size={16} /> Inventario al día
          </span>
          <span>
            <ChartNoAxesCombined size={16} /> Operación clara
          </span>
        </div>
      </div>
      <section className="auth-panel">
        <Link className="back-link" href="/">
          <ArrowLeft size={16} /> Volver al inicio
        </Link>
        <Suspense fallback={null}>
          <AuthForm mode="login" />
        </Suspense>
      </section>
    </main>
  )
}
