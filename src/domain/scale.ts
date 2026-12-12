// Escala del plano: cuántos milímetros reales vale una unidad del lienzo.
// Sale del primer segmento que el usuario mide. TypeScript puro: sin React ni DOM.
import { isValidMeasure, segmentLength, setMeasure } from './plan'
import type { Plan, Scale } from './plan'
import { straighten } from './straighten'
import { LENGTH_EPSILON } from './tolerances'
import { formatMeasure } from './units'
import type { DisplayUnit } from './units'

/** Largo mínimo (en unidades) para poder sacar una escala de un segmento. */
const MIN_LENGTH = LENGTH_EPSILON

export type MeasureResult =
  { ok: true; plan: Plan } | { ok: false; reason: 'invalid' } | { ok: false; reason: 'conflict'; conflicts: string[] }

/**
 * Asigna (o quita, con undefined) la medida de un segmento y actualiza la escala:
 * - la primera medida del plano fija la escala;
 * - cambiar la medida del segmento de referencia recalcula la escala;
 * - si se quita esa medida, la escala pasa al siguiente segmento medido (o desaparece).
 * Si la nueva medida no calza con las otras, devuelve el conflicto y no cambia nada.
 */
export function applyMeasure(plan: Plan, segmentId: string, mm: unknown): MeasureResult {
  if (mm !== undefined && !isValidMeasure(mm)) return { ok: false, reason: 'invalid' }
  const length = segmentLength(plan, segmentId)
  if (length === undefined || length < MIN_LENGTH) return { ok: false, reason: 'invalid' }

  const measured = setMeasure(plan, segmentId, mm)
  let scale = plan.scale
  if (!scale || scale.segmentId === segmentId) {
    scale = mm === undefined ? firstScale(measured) : scaleFrom(measured, segmentId)
  }
  const { scale: _old, ...rest } = measured
  const next: Plan = scale ? { ...rest, scale } : rest

  if (mm !== undefined) {
    const check = straighten(next)
    if (!check.ok) return { ok: false, reason: 'conflict', conflicts: check.conflicts }
  }
  return { ok: true, plan: next }
}

/** Largo estimado en mm de un segmento según la escala, o undefined si no hay escala. */
export function estimateMm(plan: Plan, segmentId: string): number | undefined {
  const length = segmentLength(plan, segmentId)
  if (!plan.scale || length === undefined) return undefined
  return length * plan.scale.mmPerUnit
}

/** Texto a mostrar junto a un segmento: su medida, "≈ estimado", o null. */
export function segmentLabel(plan: Plan, segmentId: string, unit: DisplayUnit): string | null {
  const s = plan.segments.find((seg) => seg.id === segmentId)
  return s ? label(s.measure, estimateMm(plan, segmentId), unit) : null
}

/** Texto para el radio de un círculo: su medida, "≈ estimado" según la escala, o null. */
export function circleLabel(plan: Plan, circleId: string, unit: DisplayUnit): string | null {
  const c = plan.circles.find((circle) => circle.id === circleId)
  if (!c) return null
  return label(c.measure, plan.scale && c.radius * plan.scale.mmPerUnit, unit)
}

function label(measure: number | undefined, estimate: number | undefined, unit: DisplayUnit): string | null {
  if (isValidMeasure(measure)) return formatMeasure(measure, unit)
  return estimate === undefined ? null : `≈ ${formatMeasure(estimate, unit)}`
}

function scaleFrom(plan: Plan, segmentId: string): Scale | undefined {
  const s = plan.segments.find((seg) => seg.id === segmentId)
  const length = segmentLength(plan, segmentId)
  if (!s || !isValidMeasure(s.measure) || length === undefined || length < MIN_LENGTH) return undefined
  return { segmentId, mmPerUnit: s.measure / length }
}

export function firstScale(plan: Plan): Scale | undefined {
  for (const s of plan.segments) {
    const scale = scaleFrom(plan, s.id)
    if (scale) return scale
  }
  return undefined
}
