export const COLORS = ['#b0154f', '#f26a1b', '#1f9d63', '#2b6cb0', '#8a4fd0', '#d9a400', '#0f8a8a', '#c2410c', '#be185d', '#4d7c0f']

export const money = n => '$' + Math.round(n).toLocaleString('es-AR')

export const fdate = d =>
  d.toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })

export const ini = n => n.trim().slice(0, 2).toUpperCase()

export function colorFor(name) {
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return COLORS[h % COLORS.length]
}

export function parseDate(s) {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toISO(d) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// Fecha de cobro del turno i (0 = primer turno)
export function turnDate(p, i) {
  const s = parseDate(p.start_date)
  if (p.schedule === '5y20') {
    const k = (s.getDate() >= 20 ? 1 : 0) + i
    return new Date(s.getFullYear(), s.getMonth() + Math.floor(k / 2), k % 2 ? 20 : 5)
  }
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + i * p.every_days)
}

// Próximo 5 o 20 a partir de hoy
export function next5o20() {
  const t = new Date()
  t.setHours(0, 0, 0, 0)
  const d = t.getDate()
  if (d <= 5) return new Date(t.getFullYear(), t.getMonth(), 5)
  if (d <= 20) return new Date(t.getFullYear(), t.getMonth(), 20)
  return new Date(t.getFullYear(), t.getMonth() + 1, 5)
}

export function daysUntil(d) {
  const t = new Date()
  t.setHours(0, 0, 0, 0)
  return Math.round((d - t) / 864e5)
}

export const store = {
  get(k) {
    try { return localStorage.getItem(k) } catch { return null }
  },
  set(k, v) {
    try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch { /* sin almacenamiento */ }
  },
}

export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function shuffle(arr) {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
