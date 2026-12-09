import { Analytics } from '@vercel/analytics/next'
import { Geist, Geist_Mono } from 'next/font/google'
import type { Metadata, Viewport } from 'next'
import './globals.css'

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

export const metadata: Metadata = {
  title: { default: 'CloudBodega — tu negocio en orden', template: '%s | CloudBodega' },
  description: 'Organiza productos, inventario y pedidos de tu bodega en un solo espacio. Hecho para comercios peruanos.',
  applicationName: 'CloudBodega',
  openGraph: {
    title: 'CloudBodega — tu negocio en orden',
    description: 'Una operación más clara para bodegas y comercios peruanos.',
    locale: 'es_PE',
    type: 'website',
  },
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f3f6f3',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className="bg-background">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
