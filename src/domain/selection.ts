// Selección por rectángulo y movimiento de vértices. TypeScript puro: sin React ni DOM.
import { distance } from './geometry/segment'
import { dropChangedUnlocked, isLocked, segmentLength } from './plan'
import type { Plan, Vec } from './plan'
import { straighten } from './straighten'
import { LENGTH_EPSILON } from './tolerances'

/** Vértices y segmentos elegidos juntos (selección múltiple). */
export interface Selection {
  pointIds: string[]
  segmentIds: string[]
}

export const EMPTY_SELECTION: Selection = { pointIds: [], segmentIds: [] }

/** Largo mínimo (unidades del lienzo) que puede quedar en el segmento de referencia de la escala. */
const MIN_LENGTH = LENGTH_EPSILON

/** Vértices dentro del rectángulo de esquinas a y b (bordes incluidos) y segmentos con ambos extremos dentro. */
export function selectInRect(plan: Plan, a: Vec, b: Vec): Selection {
  const minX = Math.min(a.x, b.x)
  const maxX = Math.max(a.x, b.x)
  const minY = Math.min(a.y, b.y)
  const maxY = Math.max(a.y, b.y)
  const inside = new Set(plan.points.filter((p) => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY).map((p) => p.id))
  return {
    pointIds: [...inside],
    segmentIds: plan.segments.filter((s) => inside.has(s.start) && inside.has(s.end)).map((s) => s.id),
  }
}

/**
 * Vértices que se mueven al arrastrar un elemento: si es parte de la selección múltiple, toda la selección
 * (`group: true`); si no, solo ese vértice o los dos extremos de ese segmento.
 */
export function pointsToMove(
  plan: Plan,
  grabbed: { kind: 'point' | 'segment'; id: string },
  group: Selection,
): { pointIds: string[]; group: boolean } {
  const inGroup = new Set(group.pointIds)
  if (grabbed.kind === 'point') {
    return inGroup.has(grabbed.id) ? { pointIds: [...inGroup], group: true } : { pointIds: [grabbed.id], group: false }
  }
  const s = plan.segments.find((seg) => seg.id === grabbed.id)
  if (!s) return { pointIds: [], group: false }
  return inGroup.has(s.start) && inGroup.has(s.end)
    ? { pointIds: [...inGroup], group: true }
    : { pointIds: [s.start, s.end], group: false }
}

/** De los vértices dados, el más cercano a p (el que se ajusta a la cuadrícula al arrastrar). */
export function nearestPoint(plan: Plan, pointIds: readonly string[], p: Vec): Vec | undefined {
  const ids = new Set(pointIds)
  let best: Vec | undefined
  let bestDist = Infinity
  for (const q of plan.points) {
    const d = distance(q, p)
    if (ids.has(q.id) && d < bestDist) {
      best = { x: q.x, y: q.y }
      bestDist = d
    }
  }
  return best
}

/** Desplaza los vértices dados, sin revisar medidas (para la vista previa del arrastre). */
export function translatePoints(plan: Plan, pointIds: readonly string[], delta: Vec): Plan {
  const ids = new Set(pointIds)
  return { ...plan, points: plan.points.map((p) => (ids.has(p.id) ? { ...p, x: p.x + delta.x, y: p.y + delta.y } : p)) }
}

export type MoveResult = { ok: true; plan: Plan } | { ok: false; conflicts: string[] }

/**
 * Mueve los vértices dados respetando las medidas, como al medir:
 * - si cambia el largo del segmento de referencia, la escala se recalcula con su medida;
 * - si el movimiento deja medidas incompatibles (la misma revisión que Enderezar), no cambia nada
 *   y devuelve los segmentos en conflicto.
 * Mover juntos los dos extremos de un segmento no cambia su largo.
 */
export function movePoints(plan: Plan, pointIds: readonly string[], delta: Vec): MoveResult {
  const ids = new Set(pointIds)
  const valid = Number.isFinite(delta.x) && Number.isFinite(delta.y)
  if (!valid || (delta.x === 0 && delta.y === 0) || !plan.points.some((p) => ids.has(p.id))) return { ok: true, plan }

  const moved = translatePoints(plan, pointIds, delta)
  const stretched = plan.segments.filter((s) => ids.has(s.start) !== ids.has(s.end))
  if (!stretched.length) return { ok: true, plan: moved }

  let next = moved
  const ref = plan.scale && plan.segments.find((s) => s.id === plan.scale?.segmentId)
  // Con la medida de referencia desbloqueada, la escala se mantiene y esa medida se quita (abajo).
  if (ref && stretched.includes(ref) && isLocked(ref) && ref.measure !== undefined) {
    const length = segmentLength(moved, ref.id)
    if (length === undefined || length < MIN_LENGTH) return { ok: false, conflicts: [ref.id] }
    next = { ...moved, scale: { segmentId: ref.id, mmPerUnit: ref.measure / length } }
  }

  // Solo se rechaza si el movimiento crea el conflicto (si el plano ya lo tenía, no se bloquea todo).
  const after = straighten(next)
  if (!after.ok && straighten(plan).ok) return { ok: false, conflicts: after.conflicts }
  return { ok: true, plan: dropChangedUnlocked(plan, next) }
}
