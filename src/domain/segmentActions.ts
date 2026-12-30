// Acciones rápidas sobre un segmento: hacer horizontal o vertical, dividir y bloquear o desbloquear su medida.
// TypeScript puro: sin React ni DOM. Cada acción devuelve el plano nuevo (una entrada de deshacer) o por qué no se aplicó.
import { midpoint } from './geometry/segment'
import { dropChangedUnlocked, idCounter, isLocked, segmentEnds, segmentLength, setMeasure } from './plan'
import type { Plan } from './plan'
import { translatePoints } from './selection'
import { straighten } from './straighten'
import { EPSILON, LENGTH_EPSILON, MEASURE_ROUNDING_MM } from './tolerances'

export type ActionResult = { ok: true; plan: Plan } | { ok: false; error: string; conflicts: string[] }

export const ALL_QUICK_ACTIONS = ['horizontal', 'vertical', 'split', 'curve', 'lock', 'delete'] as const
export type QuickAction = (typeof ALL_QUICK_ACTIONS)[number]

/** Atajo de cada acción, como se muestra. Curvar todavía no existe. */
export const QUICK_ACTION_KEYS: Record<QuickAction, string | null> = {
  horizontal: 'Shift+H',
  vertical: 'Shift+V',
  split: 'Shift+D',
  curve: null,
  lock: 'Shift+B',
  delete: 'Supr',
}

const SHIFT_KEYS: Partial<Record<string, QuickAction>> = { H: 'horizontal', V: 'vertical', D: 'split', B: 'lock' }

/** Acción para una tecla: Shift + letra, o Supr / Retroceso para eliminar. */
export function quickActionForKey(key: string, shift: boolean): QuickAction | undefined {
  if (key === 'Delete' || key === 'Backspace') return 'delete'
  return shift ? SHIFT_KEYS[key.toUpperCase()] : undefined
}

const notFound = (): ActionResult => ({ ok: false, error: 'Ese segmento ya no existe.', conflicts: [] })

/** Mensaje cuando una acción cambiaría medidas bloqueadas (el mismo que al mover). */
export const LOCKED_CONFLICT_ERROR = 'Ese movimiento no calza con las medidas (marcadas en rojo). El plano no se modificó.'

/**
 * Gira el segmento alrededor de su vértice inicial hasta dejarlo horizontal o vertical, conservando su largo
 * (y el sentido: hacia la derecha o la izquierda, hacia abajo o arriba). Los segmentos unidos al vértice final
 * se estiran; si alguno tiene la medida bloqueada y su largo cambiaría, no se aplica y se devuelven en conflicto.
 * Las medidas desbloqueadas que cambian se quitan. Si ya está en ese eje, el plano no cambia.
 */
export function makeAxis(plan: Plan, segmentId: string, axis: 'horizontal' | 'vertical'): ActionResult {
  const ends = segmentEnds(plan, segmentId)
  const length = segmentLength(plan, segmentId)
  if (!ends || length === undefined) return notFound()
  if (length < LENGTH_EPSILON) return { ok: false, error: 'El segmento es demasiado corto para girarlo.', conflicts: [] }
  const [a, b] = ends
  const dx = b.x - a.x
  const dy = b.y - a.y
  const target =
    axis === 'horizontal' ? { x: a.x + (dx < 0 ? -length : length), y: a.y } : { x: a.x, y: a.y + (dy < 0 ? -length : length) }
  const delta = { x: target.x - b.x, y: target.y - b.y }
  if (Math.abs(delta.x) < EPSILON && Math.abs(delta.y) < EPSILON) return { ok: true, plan }

  const moved = translatePoints(plan, [b.id], delta)
  const k = plan.scale?.mmPerUnit ?? 1
  const conflicts = plan.segments
    .filter((s) => s.id !== segmentId && (s.start === b.id || s.end === b.id) && isLocked(s))
    .filter((s) => Math.abs((segmentLength(moved, s.id) ?? 0) - (segmentLength(plan, s.id) ?? 0)) * k > MEASURE_ROUNDING_MM)
    .map((s) => s.id)
  if (conflicts.length) return { ok: false, error: LOCKED_CONFLICT_ERROR, conflicts }
  return { ok: true, plan: dropChangedUnlocked(plan, moved) }
}

/**
 * Divide el segmento en su punto medio: el segmento conserva su id para la primera mitad y la segunda es un
 * segmento nuevo justo después. La medida del segmento se quita (ya no vale para ninguna mitad); la escala se
 * mantiene. Cada puerta o ventana pasa a la mitad donde está su centro.
 */
export function splitSegment(plan: Plan, segmentId: string): ActionResult {
  const segment = plan.segments.find((s) => s.id === segmentId)
  const ends = segmentEnds(plan, segmentId)
  const length = segmentLength(plan, segmentId)
  if (!segment || !ends || length === undefined) return notFound()
  if (length < 2 * LENGTH_EPSILON) return { ok: false, error: 'El segmento es demasiado corto para dividirlo.', conflicts: [] }

  const mid = midpoint({ a: ends[0], b: ends[1] })
  const pointId = idCounter(
    plan.points.map((p) => p.id),
    'p',
  )()
  const newId = idCounter(
    plan.segments.map((s) => s.id),
    's',
  )()
  const base = setMeasure(plan, segmentId, undefined)
  return {
    ok: true,
    plan: {
      ...base,
      points: [...base.points, { id: pointId, ...mid }],
      segments: base.segments.flatMap((s) =>
        s.id === segmentId
          ? [
              { ...s, end: pointId },
              { id: newId, start: pointId, end: segment.end },
            ]
          : [s],
      ),
      openings: base.openings.map((o) => {
        if (o.segmentId !== segmentId) return o
        return o.t < 0.5 ? { ...o, t: o.t * 2 } : { ...o, segmentId: newId, t: (o.t - 0.5) * 2 }
      }),
    },
  }
}

/**
 * Bloquea o desbloquea la medida del segmento. Bloquear revisa que la medida calce con las demás bloqueadas
 * (como al medir); si no calza, no se aplica y se devuelven los segmentos en conflicto.
 */
export function setMeasureLock(plan: Plan, segmentId: string, locked: boolean): ActionResult {
  const segment = plan.segments.find((s) => s.id === segmentId)
  if (!segment) return notFound()
  if (segment.measure === undefined) return { ok: false, error: 'Este segmento no tiene medida.', conflicts: [] }
  if (isLocked(segment) === locked) return { ok: true, plan }
  const next: Plan = {
    ...plan,
    segments: plan.segments.map((s) => {
      if (s.id !== segmentId) return s
      const { unlocked: _u, ...rest } = s
      return locked ? rest : { ...rest, unlocked: true as const }
    }),
  }
  if (locked) {
    const check = straighten(next)
    if (!check.ok)
      return {
        ok: false,
        error: 'Esa medida no calza con otras (marcadas en rojo). Sigue desbloqueada.',
        conflicts: check.conflicts,
      }
  }
  return { ok: true, plan: next }
}
