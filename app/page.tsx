import Link from 'next/link'
import { ArrowRight, Archive, Boxes, ChartNoAxesCombined, CircleCheck, Package, ShieldCheck, Store } from 'lucide-react'

const features = [
  { icon: Package, title: 'Productos ordenados', copy: 'Un catálogo claro con precios, categorías y estado de cada producto.' },
  { icon: Archive, title: 'Stock con historial', copy: 'Registra cada entrada y salida con cantidades y una nota de referencia.' },
  { icon: ChartNoAxesCombined, title: 'Una lectura diaria', copy: 'Revisa la actividad de pedidos y los productos que necesitan atención.' },
]

export default function HomePage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link href="/" className="brand"><span className="brand-mark"><Boxes size={19} /></span><span>cloudbodega</span></Link>
        <nav className="landing-nav" aria-label="Principal"><a href="#como-funciona">Cómo funciona</a><a href="#herramientas">Herramientas</a></nav>
        <div className="header-actions"><Link className="login-link" href="/login">Iniciar sesión</Link><Link className="button button-primary button-small" href="/register">Crear cuenta <ArrowRight size={15} /></Link></div>
      </header>
      <section className="landing-hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="hero-check"><CircleCheck size={14} /></span> PARA BODEGAS Y COMERCIOS PERUANOS</p>
          <h1 className="font-serif">Tu negocio funciona mejor <span>cuando todo está en orden.</span></h1>
          <p className="hero-intro">Productos, inventario y pedidos en un solo espacio. Menos tiempo cuadrando cuentas; más claridad para atender tu negocio.</p>
          <div className="hero-actions"><Link href="/register" className="button button-primary button-large">Organizar mi negocio <ArrowRight size={17} /></Link><Link href="#herramientas" className="secondary-link">Conoce las herramientas</Link></div>
          <div className="trust-note"><ShieldCheck size={16} /><span>Tu información, aislada y protegida por negocio.</span></div>
        </div>
        <div className="hero-product" role="img" aria-label="Vista ilustrativa del panel de CloudBodega">
          <div className="demo-window">
            <div className="demo-titlebar"><div className="demo-brand"><span className="demo-mark"><Boxes size={13} /></span> cloudbodega</div><div className="demo-status"><span /> Resumen del negocio</div><span className="demo-profile">M</span></div>
            <div className="demo-content">
              <div className="demo-welcome"><span>VISTA ILUSTRATIVA</span><strong>Tu operación, de un vistazo.</strong></div>
              <div className="demo-metrics"><div><span>Productos activos</span><strong>128</strong><small>en el catálogo</small></div><div><span>Pedidos pendientes</span><strong>06</strong><small>por preparar</small></div><div className="demo-alert"><span>Stock por revisar</span><strong>03</strong><small>productos</small></div></div>
              <div className="demo-lower">
                <div className="demo-chart"><div className="demo-section-head"><span>Ventas entregadas</span><small>ÚLTIMOS 7 DÍAS</small></div><div className="demo-bars" aria-hidden="true"><i style={{ height: '36%' }} /><i style={{ height: '55%' }} /><i style={{ height: '44%' }} /><i style={{ height: '73%' }} /><i style={{ height: '54%' }} /><i style={{ height: '86%' }} /><i style={{ height: '65%' }} /></div><div className="demo-days"><span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span><span>Dom</span></div></div>
                <div className="demo-orders"><div className="demo-section-head"><span>Pedidos</span><small>HOY</small></div><div><i className="order-dot order-pending" /><span>Por preparar</span><b>06</b></div><div><i className="order-dot order-ready" /><span>Preparados</span><b>04</b></div><div><i className="order-dot order-done" /><span>Entregados</span><b>18</b></div></div>
              </div>
            </div>
          </div>
          <div className="demo-caption"><span>UNA VISTA MÁS CLARA DE CADA DÍA</span><span><span className="live-dot" /> Hecho para tu negocio</span></div>
        </div>
      </section>
      <section className="landing-features" id="herramientas"><div className="section-heading"><p className="eyebrow">LO ESENCIAL, BIEN RESUELTO</p><h2>Control sin complicarte.</h2><p>Herramientas concretas para que el día a día de tu bodega fluya mejor.</p></div><div className="feature-grid">{features.map(({ icon: Icon, title, copy }) => <article className="feature-card" key={title}><span className="feature-icon"><Icon size={19} /></span><h3>{title}</h3><p>{copy}</p></article>)}</div></section>
      <section className="landing-bottom" id="como-funciona"><div><span className="eyebrow">EMPIEZA CON LO QUE YA TIENES</span><h2>Un paso a la vez.<br />Todo más claro.</h2><p>Crea tu espacio, registra productos y actualiza existencias conforme avanza tu jornada.</p></div><div className="steps-list"><div><span>1</span><div><strong>Crea tu espacio de trabajo</strong><small>Solo necesitas el nombre de tu negocio.</small></div></div><div><span>2</span><div><strong>Registra tus productos</strong><small>Agrega tus productos y organiza categorías.</small></div></div><div><span>3</span><div><strong>Mantén el stock al día</strong><small>Registra entradas y salidas con su historial.</small></div></div><Link href="/register" className="button button-primary button-large">Empezar ahora <ArrowRight size={17} /></Link></div></section>
      <footer className="landing-footer"><Link href="/" className="brand"><span className="brand-mark"><Boxes size={16} /></span><span>cloudbodega</span></Link><span>Una operación más clara, todos los días.</span><span className="footer-country"><Store size={14} /> Hecho para negocios peruanos</span></footer>
    </main>
  )
}
