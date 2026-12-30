// Modelo del plano. TypeScript puro: sin React ni DOM.
// Las coordenadas están en unidades del lienzo. Las medidas están en milímetros.
// La escala (mm por unidad) convierte una cosa en la otra.
import { segmentLength as shapeLength } from './geometry/segment'
import type { SegmentShape } from './geometry/segment'
import { MEASURE_ROUNDING_MM } from './tolerances'

/** Versión del formato del plano, para migraciones futuras. v4 agrega `unlocked` en los segmentos. */
export const PLAN_VERSION = 4

/** Medida máxima aceptada: 100 m. */
export const MAX_MEASURE_MM = 100_000

export interface Vec {
  x: number
  y: number
}

export interface Point extends Vec {
  id: string
}

export interface Segment {
  id: string
  /** id del punto inicial */
  start: string
  /** id del punto final */
  end: string
  /** Largo medido por el usuario, en mm. Opcional. */
  measure?: number
  /**
   * Medida desbloqueada: no frena las ediciones, y si una edición cambia el largo del segmento, la medida se quita.
   * Ausente = bloqueada (así quedan las medidas de versiones anteriores). Solo tiene sentido con `measure`.
   */
  unlocked?: true
}

/** Escala del plano: sale de la medida del segmento `segmentId`. */
export interface Scale {
  segmentId: string
  mmPerUnit: number
}

export interface Circle {
  id: string
  center: Vec
  /** Radio dibujado, en unidades del lienzo. */
  radius: number
  /** Radio medido por el usuario, en mm. Opcional; no afecta la escala. */
  measure?: number
}

export type OpeningKind = 'door' | 'window'

/** Puerta o ventana anclada a un segmento: se mueve con él. */
export interface Opening {
  id: string
  kind: OpeningKind
  segmentId: string
  /** Posición del centro a lo largo del segmento: 0 = inicio, 1 = fin. */
  t: number
  /** Ancho en mm. */
  width: number
}

/** Etiqueta de texto libre. Se guarda y se muestra como texto plano. */
export interface TextLabel {
  id: string
  at: Vec
  text: string
}

export interface Plan {
  version: typeof PLAN_VERSION
  points: Point[]
  segments: Segment[]
  circles: Circle[]
  openings: Opening[]
  texts: TextLabel[]
  /** Sin escala hasta que el usuario mide el primer segmento. */
  scale?: Scale
}

export function createEmptyPlan(): Plan {
  return { version: PLAN_VERSION, points: [], segments: [], circles: [], openings: [], texts: [] }
}

export function isValidMeasure(mm: unknown): mm is number {
  return typeof mm === 'number' && Number.isFinite(mm) && mm > 0 && mm <= MAX_MEASURE_MM
}

/** Siguiente id libre con el prefijo dado, p. ej. "p7". */
export function idCounter(ids: string[], prefix: string): () => string {
  let n = 0
  for (const id of ids) {
    const v = Number(id.slice(prefix.length))
    if (id.startsWith(prefix) && Number.isInteger(v) && v > n) n = v
  }
  return () => `${prefix}${++n}`
}

/**
 * Agrega una polilínea como puntos y segmentos encadenados.
 * Si `closed`, el último punto se une con el primero.
 */
export function addPolyline(plan: Plan, vertices: Vec[], closed: boolean): Plan {
  const valid = vertices.filter((v) => Number.isFinite(v.x) && Number.isFinite(v.y))
  if (valid.length < 2) return plan
  const nextP = idCounter(
    plan.points.map((p) => p.id),
    'p',
  )
  const nextS = idCounter(
    plan.segments.map((s) => s.id),
    's',
  )
  const points: Point[] = valid.map((v) => ({ id: nextP(), x: v.x, y: v.y }))
  const segments: Segment[] = []
  for (let i = 0; i < points.length - 1; i++) {
    segments.push({ id: nextS(), start: points[i].id, end: points[i + 1].id })
  }
  if (closed && points.length >= 3) {
    segments.push({ id: nextS(), start: points[points.length - 1].id, end: points[0].id })
  }
  return { ...plan, points: [...plan.points, ...points], segments: [...plan.segments, ...segments] }
}

/** Asigna (o quita, con undefined) la medida de un segmento; una medida nueva queda bloqueada. Valores inválidos no cambian el plano. */
export function setMeasure(plan: Plan, segmentId: string, mm: number | undefined): Plan {
  if (mm !== undefined && !isValidMeasure(mm)) return plan
  if (!plan.segments.some((s) => s.id === segmentId)) return plan
  return {
    ...plan,
    segments: plan.segments.map((s) => {
      if (s.id !== segmentId) return s
      const { measure: _old, unlocked: _unlocked, ...rest } = s
      return mm === undefined ? rest : { ...rest, measure: mm }
    }),
  }
}

/** Medida que frena las ediciones: válida y no desbloqueada. */
export function isLocked(s: Segment): boolean {
  return isValidMeasure(s.measure) && !s.unlocked
}

/**
 * Después de una edición: quita la medida de los segmentos desbloqueados cuyo largo cambió (más que el redondeo
 * de las medidas). La escala no cambia, aunque saliera de uno de ellos.
 */
export function dropChangedUnlocked(before: Plan, after: Plan): Plan {
  const k = before.scale?.mmPerUnit ?? 1
  const changed = (id: string) => {
    const lb = segmentLength(before, id)
    const la = segmentLength(after, id)
    return lb === undefined || la === undefined || Math.abs(la - lb) * k > MEASURE_ROUNDING_MM
  }
  if (!after.segments.some((s) => s.unlocked && changed(s.id))) return after
  return {
    ...after,
    segments: after.segments.map((s) => {
      if (!s.unlocked || !changed(s.id)) return s
      const { measure: _m, unlocked: _u, ...rest } = s
      return rest
    }),
  }
}

/** Largo dibujado de un segmento, en unidades del lienzo. */
export function segmentLength(plan: Plan, segmentId: string): number | undefined {
  const shape = segmentShape(plan, segmentId)
  return shape && shapeLength(shape)
}

/** Forma de un segmento (extremos y flecha) para las funciones de geometría. */
export function segmentShape(plan: Plan, segmentId: string): SegmentShape | undefined {
  const ends = segmentEnds(plan, segmentId)
  return ends && { a: ends[0], b: ends[1] }
}

/** Puntos inicial y final de un segmento. */
export function segmentEnds(plan: Plan, segmentId: string): [Point, Point] | undefined {
  const s = plan.segments.find((seg) => seg.id === segmentId)
  const a = s && plan.points.find((p) => p.id === s.start)
  const b = s && plan.points.find((p) => p.id === s.end)
  return a && b ? [a, b] : undefined
}

/** true si el plano no tiene nada dibujado ni escala. (Las puertas y ventanas siempre cuelgan de un segmento.) */
export function isEmptyPlan(plan: Plan): boolean {
  return !plan.points.length && !plan.segments.length && !plan.circles.length && !plan.texts.length && !plan.scale
}

/** "Limpiar todo": devuelve un plano vacío (sin puntos, segmentos, figuras ni escala). Si ya está vacío, devuelve el mismo plano. */
export function clearPlan(plan: Plan): Plan {
  return isEmptyPlan(plan) ? plan : createEmptyPlan()
}
