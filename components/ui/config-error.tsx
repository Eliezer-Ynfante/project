import { AlertTriangle } from 'lucide-react'

export function ConfigurationErrorView({ missingVars }: { missingVars: string[] }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
        <AlertTriangle size={24} />
      </div>
      <p className="text-xs font-bold uppercase tracking-widest text-amber-700">
        Configuración pendiente
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-foreground">
        Faltan variables de entorno en CloudBodega
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Conecta la integración de Supabase o configura las siguientes variables en tu entorno
        antes de usar la plataforma:
      </p>
      <ul className="mt-4 w-full rounded-xl border border-border bg-white p-4 text-left font-mono text-xs text-foreground">
        {missingVars.map((name) => (
          <li key={name} className="py-1">
            • {name}
          </li>
        ))}
      </ul>
    </main>
  )
}
