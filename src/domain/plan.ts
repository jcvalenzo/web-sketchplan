// Modelo del plano. TypeScript puro: sin React ni DOM.
// Todas las coordenadas y medidas están en milímetros.

/** Versión del formato del plano, para migraciones futuras. */
export const PLAN_VERSION = 1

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
}

export interface Plan {
  version: typeof PLAN_VERSION
  points: Point[]
  segments: Segment[]
}

export function createEmptyPlan(): Plan {
  return { version: PLAN_VERSION, points: [], segments: [] }
}

export function isValidMeasure(mm: unknown): mm is number {
  return typeof mm === 'number' && Number.isFinite(mm) && mm > 0 && mm <= MAX_MEASURE_MM
}

/** Siguiente id libre con el prefijo dado, p. ej. "p7". */
function idCounter(ids: string[], prefix: string): () => string {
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
  const nextP = idCounter(plan.points.map((p) => p.id), 'p')
  const nextS = idCounter(plan.segments.map((s) => s.id), 's')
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

/** Asigna (o quita, con undefined) la medida de un segmento. Valores inválidos no cambian el plano. */
export function setMeasure(plan: Plan, segmentId: string, mm: number | undefined): Plan {
  if (mm !== undefined && !isValidMeasure(mm)) return plan
  if (!plan.segments.some((s) => s.id === segmentId)) return plan
  return {
    ...plan,
    segments: plan.segments.map((s) => {
      if (s.id !== segmentId) return s
      const { measure: _old, ...rest } = s
      return mm === undefined ? rest : { ...rest, measure: mm }
    }),
  }
}
