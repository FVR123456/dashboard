import * as chrono from 'chrono-node'
import { es } from 'date-fns/locale'
import {
  differenceInCalendarDays,
  endOfDay,
  format,
  isAfter,
  isBefore,
  isToday,
  isTomorrow,
  parseISO,
  startOfDay,
} from 'date-fns'

export const LOCALE = es

export function fmt(date: string | Date, pattern = 'd MMM'): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, pattern, { locale: es })
}

export function dayKey(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return format(d, 'yyyy-MM-dd')
}

export function isOverdue(dueAt: string | null, completedAt: string | null): boolean {
  if (!dueAt || completedAt) return false
  const d = parseISO(dueAt)
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0
  return isBefore(hasTime ? d : endOfDay(d), new Date())
}

export function isDueToday(dueAt: string | null): boolean {
  return Boolean(dueAt) && isToday(parseISO(dueAt as string))
}

export function isDueWithin(dueAt: string | null, days: number): boolean {
  if (!dueAt) return false
  const d = parseISO(dueAt)
  return !isBefore(d, startOfDay(new Date())) && !isAfter(d, endOfDay(new Date(Date.now() + days * 864e5)))
}

/** Etiqueta corta y humana para una fecha de vencimiento. */
export function dueLabel(dueAt: string): string {
  const d = parseISO(dueAt)
  const hasTime = d.getHours() !== 0 || d.getMinutes() !== 0
  const time = hasTime ? ` ${format(d, 'HH:mm')}` : ''
  if (isToday(d)) return `Hoy${time}`
  if (isTomorrow(d)) return `Mañana${time}`
  const diff = differenceInCalendarDays(d, new Date())
  if (diff < 0) return `${fmt(d, 'd MMM')} (${Math.abs(diff)}d tarde)`
  if (diff < 7) return `${format(d, 'EEEE', { locale: es })}${time}`
  return fmt(d, d.getFullYear() === new Date().getFullYear() ? 'd MMM' : 'd MMM yyyy')
}

export interface ParsedCapture {
  title: string
  tags: string[]
  projectHint: string | null
  priority: 'urgent' | 'high' | 'medium' | 'low' | null
  dueAt: string | null
}

const PRIORITY_TOKENS: Record<string, ParsedCapture['priority']> = {
  '!urgente': 'urgent',
  '!urg': 'urgent',
  '!p1': 'urgent',
  '!alta': 'high',
  '!p2': 'high',
  '!media': 'medium',
  '!p3': 'medium',
  '!baja': 'low',
  '!p4': 'low',
}

/**
 * Captura rapida: "Revisar pipeline de ventas mañana 9am #fabric @Datos !alta"
 * Soporta #etiqueta, @proyecto, !prioridad y fechas en lenguaje natural (es).
 */
export function parseCapture(input: string, ref = new Date()): ParsedCapture {
  let text = input.trim()
  const tags: string[] = []
  let projectHint: string | null = null
  let priority: ParsedCapture['priority'] = null

  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_m, _s, tag: string) => {
    tags.push(tag.toLowerCase())
    return ' '
  })

  text = text.replace(/(^|\s)@([\p{L}\p{N}_-]+)/gu, (_m, _s, proj: string) => {
    projectHint = proj
    return ' '
  })

  text = text.replace(/(^|\s)(![\p{L}\p{N}]+)/gu, (m, _s, token: string) => {
    const found = PRIORITY_TOKENS[token.toLowerCase()]
    if (!found) return m
    priority = found
    return ' '
  })

  let dueAt: string | null = null
  // chrono espera las tildes; parseamos sobre una copia acentuada de la misma
  // longitud para que los indices sigan siendo validos sobre el texto original.
  const results = chrono.es.parse(withAccents(text), ref, { forwardDate: true })
  if (results.length > 0) {
    const r = results[0]
    const date = r.start.date()
    if (!r.start.isCertain('hour')) {
      date.setHours(0, 0, 0, 0)
    }
    dueAt = date.toISOString()
    text = (text.slice(0, r.index) + ' ' + text.slice(r.index + r.text.length)).trim()
  }

  const title = text.replace(/\s{2,}/g, ' ').trim()
  return { title, tags, projectHint, priority, dueAt }
}

/** Palabras de fecha que la gente escribe sin tilde. El reemplazo conserva la longitud. */
const ACCENT_FIXES: [RegExp, string][] = [
  [/manana/gi, 'mañana'],
  [/miercoles/gi, 'miércoles'],
  [/sabado/gi, 'sábado'],
  [/proximo/gi, 'próximo'],
  [/proxima/gi, 'próxima'],
]

function withAccents(text: string): string {
  return ACCENT_FIXES.reduce((acc, [re, to]) => acc.replace(re, to), text)
}
