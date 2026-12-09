export const LIMA_TIMEZONE = 'America/Lima'

const penFormatter = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dateFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: LIMA_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const dateTimeFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: LIMA_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatMoney(value: number | string | null | undefined): string {
  const numeric = typeof value === 'number' ? value : Number(value ?? 0)
  if (!Number.isFinite(numeric)) return 'S/ 0.00'
  // Ensure consistent "S/ 25.00" spacing across runtimes
  const formatted = penFormatter.format(numeric).replace(/\u00a0/g, ' ')
  return formatted.startsWith('S/') && !formatted.startsWith('S/ ')
    ? formatted.replace('S/', 'S/ ')
    : formatted
}

export function formatDateLima(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormatter.format(date)
}

export function formatDateTimeLima(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormatter.format(date)
}

/**
 * Devuelve la fecha YYYY-MM-DD en la zona horaria America/Lima.
 */
export function toLimaDateKey(value: string | Date = new Date()): string {
  const date = value instanceof Date ? value : new Date(value)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LIMA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

/**
 * Convierte una fecha YYYY-MM-DD (en hora de Lima, UTC-5 sin DST) al rango UTC ISO [inicio, fin).
 */
export function limaDateKeyToUtcRange(dateKey: string): { startIso: string; endIso: string } {
  // Perú (America/Lima) es UTC-05:00 todo el año
  const start = new Date(`${dateKey}T00:00:00.000-05:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { startIso: start.toISOString(), endIso: end.toISOString() }
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
