// Conversión entre milímetros (formato interno) y lo que ve el usuario.
import { MAX_MEASURE_MM } from './plan'
import { MEASURE_ROUNDING_MM } from './tolerances'

export type Unit = 'm' | 'cm'

/** Unidad para mostrar todo el plano: automática, o forzada a cm o m. */
export type DisplayUnit = 'auto' | Unit

export function isDisplayUnit(v: unknown): v is DisplayUnit {
  return v === 'auto' || v === 'm' || v === 'cm'
}

const MM_PER_UNIT: Record<Unit, number> = { m: 1000, cm: 10 }

export type ParseResult = { ok: true; mm: number } | { ok: false; error: string }

/** Lee una medida escrita por el usuario (acepta coma o punto decimal) y la redondea a MEASURE_ROUNDING_MM. */
export function parseMeasure(text: unknown, unit: unknown): ParseResult {
  if (unit !== 'm' && unit !== 'cm') return { ok: false, error: 'Unidad no válida.' }
  if (typeof text !== 'string') return { ok: false, error: 'Escribe un número.' }
  const clean = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(clean)) return { ok: false, error: 'Escribe solo un número positivo, por ejemplo 3,5.' }
  const mm = Math.round((Number(clean) * MM_PER_UNIT[unit]) / MEASURE_ROUNDING_MM) * MEASURE_ROUNDING_MM
  if (!(mm > 0)) return { ok: false, error: 'La medida debe ser mayor que cero.' }
  if (mm > MAX_MEASURE_MM) return { ok: false, error: `La medida máxima es ${MAX_MEASURE_MM / 1000} m.` }
  return { ok: true, mm }
}

/**
 * Texto para mostrar. En "auto": menos de 1 m en cm (1 decimal como máximo),
 * desde 1 m en m (2 decimales como máximo). "cm" o "m" fuerzan la unidad.
 */
export function formatMeasure(mm: number, unit: DisplayUnit = 'auto'): string {
  const cm = roundTo(mm / 10, 1)
  const useMeters = unit === 'm' || (unit === 'auto' && cm >= 100)
  return useMeters ? `${decimal(roundTo(mm / 1000, 2))} m` : `${decimal(cm)} cm`
}

function roundTo(n: number, decimals: number): number {
  const f = 10 ** decimals
  return Math.round(n * f) / f
}

function decimal(n: number): string {
  return String(n).replace('.', ',')
}
