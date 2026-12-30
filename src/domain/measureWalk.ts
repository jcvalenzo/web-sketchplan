// Modo Medir: orden en que se recorren los muros para medirlos uno por uno. TypeScript puro: sin React ni DOM.
import type { Mode } from './modes'
import { isValidMeasure } from './plan'
import type { Plan, Point, Segment } from './plan'
import { applyMeasure } from './scale'

/** Operaciones del editor que dependen del modo. */
export type EditOperation = 'select' | 'measure' | 'move' | 'draw' | 'erase'

/** En Medir solo se selecciona, se mide y se mira: así el plano no se deforma por error. En 3D solo se mira. */
export function modeAllows(mode: Mode, op: EditOperation): boolean {
  if (mode === 'draw') return true
  return mode === 'measure' && (op === 'select' || op === 'measure')
}

/**
 * Orden de recorrido de todos los segmentos:
 * - grupos de segmentos conectados por vértices compartidos, en orden de creación (el del primer segmento de cada grupo);
 * - un grupo que es un contorno cerrado simple (habitación) se recorre en sentido horario en pantalla,
 *   empezando por su segmento más antiguo;
 * - cualquier otro grupo se recorre en cadena desde un extremo libre, pasando al segmento conectado más antiguo
 *   y, al llegar a un final, al segmento sin visitar más antiguo del grupo.
 */
export function walkOrder(plan: Plan): string[] {
  const byPoint = new Map<string, Segment[]>()
  for (const s of plan.segments) {
    for (const p of [s.start, s.end]) byPoint.set(p, [...(byPoint.get(p) ?? []), s])
  }
  const points = new Map(plan.points.map((p) => [p.id, p]))
  const index = new Map(plan.segments.map((s, i) => [s.id, i]))
  const seen = new Set<string>()
  const order: string[] = []

  for (const first of plan.segments) {
    if (seen.has(first.id)) continue
    const group = connected(first, byPoint)
    group.forEach((s) => seen.add(s.id))
    const isLoop =
      group.length > 2 &&
      group.every((s) => s.start !== s.end && byPoint.get(s.start)?.length === 2 && byPoint.get(s.end)?.length === 2)
    order.push(...(isLoop ? clockwiseLoop(group, byPoint, points) : chain(group, byPoint, index)))
  }
  return order
}

/** Segmentos conectados con `first` (incluido), en orden de creación. */
function connected(first: Segment, byPoint: Map<string, Segment[]>): Segment[] {
  const found = new Set([first])
  const queue = [first]
  for (let s = queue.pop(); s; s = queue.pop()) {
    for (const p of [s.start, s.end]) {
      for (const n of byPoint.get(p) ?? []) {
        if (!found.has(n)) {
          found.add(n)
          queue.push(n)
        }
      }
    }
  }
  return [...found]
}

/** Recorre un contorno cerrado desde su segmento más antiguo, en sentido horario (y crece hacia abajo). */
function clockwiseLoop(group: Segment[], byPoint: Map<string, Segment[]>, points: Map<string, Point>): string[] {
  const first = group[0] // `connected` lo deja primero: es el más antiguo del grupo.
  const ids: string[] = []
  const vertices: Point[] = []
  let seg = first
  let at = first.start
  do {
    ids.push(seg.id)
    const p = points.get(at)
    if (p) vertices.push(p)
    at = seg.start === at ? seg.end : seg.start
    const current = seg
    const next = byPoint.get(at)?.find((s) => s !== current)
    if (!next) break
    seg = next
  } while (seg !== first)
  // Área con signo (fórmula del área de Gauss): positiva = horario en pantalla, porque y crece hacia abajo.
  let area = 0
  vertices.forEach((p, i) => {
    const q = vertices[(i + 1) % vertices.length]
    area += p.x * q.y - q.x * p.y
  })
  return area >= 0 ? ids : [ids[0], ...ids.slice(1).reverse()]
}

/** Recorre un grupo abierto en cadena (ver walkOrder). */
function chain(group: Segment[], byPoint: Map<string, Segment[]>, index: Map<string, number>): string[] {
  const sorted = [...group].sort((a, b) => (index.get(a.id) ?? 0) - (index.get(b.id) ?? 0))
  const visited = new Set<Segment>()
  const ids: string[] = []
  const isFree = (p: string) => byPoint.get(p)?.length === 1
  let at: string | null = null
  while (visited.size < sorted.length) {
    const candidates: Segment[] = at === null ? [] : (byPoint.get(at) ?? []).filter((s) => !visited.has(s))
    let seg: Segment | undefined = candidates.sort((a, b) => (index.get(a.id) ?? 0) - (index.get(b.id) ?? 0))[0]
    if (!seg) {
      // Nuevo arranque: el segmento sin visitar más antiguo, desde su extremo libre si tiene uno.
      seg = sorted.find((s) => !visited.has(s))
      if (!seg) break
      at = isFree(seg.end) && !isFree(seg.start) ? seg.end : seg.start
    }
    visited.add(seg)
    ids.push(seg.id)
    at = seg.start === at ? seg.end : seg.start
  }
  return ids
}

const isMeasured = (plan: Plan, id: string) => isValidMeasure(plan.segments.find((s) => s.id === id)?.measure)

/**
 * Siguiente segmento sin medida después de `currentId` en el orden de recorrido, volviendo al principio si hace falta
 * (el mismo `currentId` va al final). Sin `currentId` (o si no existe), el primero sin medida. null si no queda ninguno.
 */
export function nextToMeasure(plan: Plan, currentId: string | null): string | null {
  const order = walkOrder(plan)
  const start = currentId === null ? -1 : order.indexOf(currentId)
  for (let k = 1; k <= order.length; k++) {
    const id = order[(start + k + order.length) % order.length]
    if (!isMeasured(plan, id)) return id
  }
  return null
}

/** Segmento anterior en el orden de recorrido (medido o no), volviendo al final si hace falta. null si no hay segmentos. */
export function previousInWalk(plan: Plan, currentId: string | null): string | null {
  const order = walkOrder(plan)
  if (!order.length) return null
  const i = currentId === null ? -1 : order.indexOf(currentId)
  return order[i <= 0 ? order.length - 1 : i - 1]
}

/** Cuántos segmentos tienen medida, de cuántos. */
export function measureProgress(plan: Plan): { measured: number; total: number } {
  return { measured: plan.segments.filter((s) => isValidMeasure(s.measure)).length, total: plan.segments.length }
}

export type SaveAndNextResult =
  | { ok: true; plan: Plan; next: string | null }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'conflict'; conflicts: string[] }

/**
 * "Guardar y siguiente": aplica la medida con las mismas reglas de siempre (validación, escala y conflictos)
 * y devuelve el siguiente segmento sin medida. Si la medida no es válida o contradice otras, no cambia nada ni avanza.
 */
export function saveAndNext(plan: Plan, segmentId: string, mm: unknown): SaveAndNextResult {
  if (mm === undefined) return { ok: false, reason: 'invalid' }
  const result = applyMeasure(plan, segmentId, mm)
  if (!result.ok) return result
  return { ok: true, plan: result.plan, next: nextToMeasure(result.plan, segmentId) }
}
