// Conversión entre milímetros (formato interno) y lo que ve el usuario.
import { MAX_MEASURE_MM } from './plan'

export type Unit = 'm' | 'cm'

const MM_PER_UNIT: Record<Unit, number> = { m: 1000, cm: 10 }

export type ParseResult = { ok: true; mm: number } | { ok: false; error: string }

/** Lee una medida escrita por el usuario (acepta coma o punto decimal). */
export function parseMeasure(text: unknown, unit: unknown): ParseResult {
  if (unit !== 'm' && unit !== 'cm') return { ok: false, error: 'Unidad no válida.' }
  if (typeof text !== 'string') return { ok: false, error: 'Escribe un número.' }
  const clean = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(clean)) return { ok: false, error: 'Escribe solo un número positivo, por ejemplo 3,5.' }
  const mm = Math.round(Number(clean) * MM_PER_UNIT[unit] * 10) / 10
  if (!(mm > 0)) return { ok: false, error: 'La medida debe ser mayor que cero.' }
  if (mm > MAX_MEASURE_MM) return { ok: false, error: `La medida máxima es ${MAX_MEASURE_MM / 1000} m.` }
  return { ok: true, mm }
}

/** Texto para mostrar: metros con 2 decimales, o centímetros si es menos de 1 m. */
export function formatMeasure(mm: number): string {
  if (mm >= 1000) return `${(mm / 1000).toFixed(2).replace('.', ',')} m`
  return `${String(Math.round(mm) / 10).replace('.', ',')} cm`
}
