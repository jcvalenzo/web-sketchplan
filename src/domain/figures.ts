// Figuras (rectángulo, círculo), puertas y ventanas, textos y borrado de elementos.
// TypeScript puro: sin React ni DOM. Coordenadas en unidades del lienzo, medidas en mm.
import { closestPoint, distance, midpoint, pointAt, segmentBounds, segmentLength as shapeLength } from './geometry/segment'
import { addPolyline, idCounter, isValidMeasure, segmentLength, segmentShape } from './plan'
import type { Opening, OpeningKind, Plan, Vec } from './plan'
import { firstScale } from './scale'
import { LENGTH_EPSILON } from './tolerances'

export type EditResult = { ok: true; plan: Plan; id?: string } | { ok: false; error: string }

/** Ancho inicial de una puerta o ventana nueva (se recorta si el segmento es más corto). */
export const DEFAULT_OPENING_MM: Record<OpeningKind, number> = { door: 800, window: 1200 }

/** Largo máximo de un texto. */
export const MAX_TEXT_LENGTH = 100

export { distance }

const isFiniteVec = (v: Vec) => Number.isFinite(v.x) && Number.isFinite(v.y)

/** Esquinas de un rectángulo a escuadra con esquinas opuestas a y b. */
export function rectangleCorners(a: Vec, b: Vec): Vec[] {
  return [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }]
}

/** Rectángulo a escuadra: 4 segmentos cerrados, medibles como los demás. */
export function addRectangle(plan: Plan, a: Vec, b: Vec): EditResult {
  if (!isFiniteVec(a) || !isFiniteVec(b) || a.x === b.x || a.y === b.y) {
    return { ok: false, error: 'Arrastra en diagonal para dibujar el rectángulo.' }
  }
  return { ok: true, plan: addPolyline(plan, rectangleCorners(a, b), true) }
}

export function addCircle(plan: Plan, center: Vec, radius: number): EditResult {
  if (!isFiniteVec(center) || !Number.isFinite(radius) || radius <= 0) {
    return { ok: false, error: 'El radio debe ser mayor que cero.' }
  }
  const id = idCounter(
    plan.circles.map((c) => c.id),
    'c',
  )()
  return { ok: true, id, plan: { ...plan, circles: [...plan.circles, { id, center, radius }] } }
}

/** Asigna (o quita, con undefined) la medida del radio. No cambia la escala ni el dibujo. */
export function setCircleMeasure(plan: Plan, circleId: string, mm: unknown): EditResult {
  if (mm !== undefined && !isValidMeasure(mm)) return { ok: false, error: 'Medida no válida.' }
  if (!plan.circles.some((c) => c.id === circleId)) return { ok: false, error: 'El círculo no existe.' }
  return {
    ok: true,
    plan: {
      ...plan,
      circles: plan.circles.map((c) => {
        if (c.id !== circleId) return c
        const { measure: _old, ...rest } = c
        return mm === undefined ? rest : { ...rest, measure: mm }
      }),
    },
  }
}

/** Segmento más cercano a `p` dentro de `tolerance`, y la posición (0..1) del punto más cercano sobre él. */
export function findSegmentAt(plan: Plan, p: Vec, tolerance: number): { segmentId: string; t: number } | null {
  let best: { segmentId: string; t: number; d: number } | null = null
  for (const s of plan.segments) {
    const shape = segmentShape(plan, s.id)
    if (!shape || shapeLength(shape) === 0) continue
    const { t, distance: d } = closestPoint(shape, p)
    if (d <= tolerance && (!best || d < best.d)) best = { segmentId: s.id, t, d }
  }
  return best && { segmentId: best.segmentId, t: best.t }
}

/** Largo de un segmento en mm: su medida, o el largo dibujado por la escala (1 mm por unidad si no hay escala). */
export function segmentLengthMm(plan: Plan, segmentId: string): number | undefined {
  const s = plan.segments.find((seg) => seg.id === segmentId)
  const length = segmentLength(plan, segmentId)
  if (!s || length === undefined) return undefined
  return isValidMeasure(s.measure) ? s.measure : length * (plan.scale?.mmPerUnit ?? 1)
}

function checkWidth(width: unknown, segmentMm: number): string | null {
  if (!isValidMeasure(width)) return 'Ancho no válido.'
  if (width > segmentMm + LENGTH_EPSILON) return 'No puede ser más ancha que su línea.'
  return null
}

/** Coloca una puerta o ventana sobre el segmento que está bajo `at`. Sin segmento, no se coloca. */
export function addOpening(plan: Plan, kind: OpeningKind, at: Vec, tolerance: number, widthMm?: number): EditResult {
  const hit = findSegmentAt(plan, at, tolerance)
  const segmentMm = hit && segmentLengthMm(plan, hit.segmentId)
  if (!hit || !segmentMm) {
    return { ok: false, error: `Toca una línea para colocar la ${kind === 'door' ? 'puerta' : 'ventana'}.` }
  }
  const width = widthMm ?? Math.min(DEFAULT_OPENING_MM[kind], segmentMm)
  const error = checkWidth(width, segmentMm)
  if (error) return { ok: false, error }
  const id = idCounter(
    plan.openings.map((o) => o.id),
    'o',
  )()
  const opening: Opening = { id, kind, segmentId: hit.segmentId, t: hit.t, width }
  return { ok: true, id, plan: { ...plan, openings: [...plan.openings, opening] } }
}

export function setOpeningWidth(plan: Plan, openingId: string, widthMm: unknown): EditResult {
  const o = plan.openings.find((op) => op.id === openingId)
  const segmentMm = o && segmentLengthMm(plan, o.segmentId)
  if (!o || !segmentMm) return { ok: false, error: 'El elemento no existe.' }
  const error = checkWidth(widthMm, segmentMm)
  if (error) return { ok: false, error }
  const openings = plan.openings.map((op) => (op.id === openingId ? { ...op, width: Number(widthMm) } : op))
  return { ok: true, plan: { ...plan, openings } }
}

/** Extremos de una puerta o ventana, calculados desde su segmento (por eso lo sigue si se mueve). */
export function openingEnds(plan: Plan, opening: Opening): [Vec, Vec] | undefined {
  const shape = segmentShape(plan, opening.segmentId)
  const segmentMm = segmentLengthMm(plan, opening.segmentId)
  if (!shape || !segmentMm) return undefined
  const f = Math.min(1, opening.width / segmentMm)
  const t = Math.min(1 - f / 2, Math.max(f / 2, opening.t))
  return [pointAt(shape, t - f / 2), pointAt(shape, t + f / 2)]
}

/** Valida un texto: debe ser texto, no vacío y de hasta MAX_TEXT_LENGTH caracteres. Se guarda literal. */
export function parseText(value: unknown): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof value !== 'string') return { ok: false, error: 'Escribe un texto.' }
  const text = value.replace(/\s+/g, ' ').trim()
  if (!text) return { ok: false, error: 'El texto no puede estar vacío.' }
  if (text.length > MAX_TEXT_LENGTH) return { ok: false, error: `Máximo ${MAX_TEXT_LENGTH} caracteres.` }
  return { ok: true, text }
}

export function addText(plan: Plan, at: Vec, value: unknown): EditResult {
  const parsed = parseText(value)
  if (!parsed.ok) return parsed
  if (!isFiniteVec(at)) return { ok: false, error: 'Posición no válida.' }
  const id = idCounter(
    plan.texts.map((t) => t.id),
    't',
  )()
  return { ok: true, id, plan: { ...plan, texts: [...plan.texts, { id, at, text: parsed.text }] } }
}

export function setText(plan: Plan, textId: string, value: unknown): EditResult {
  const parsed = parseText(value)
  if (!parsed.ok) return parsed
  if (!plan.texts.some((t) => t.id === textId)) return { ok: false, error: 'El texto no existe.' }
  return { ok: true, plan: { ...plan, texts: plan.texts.map((t) => (t.id === textId ? { ...t, text: parsed.text } : t)) } }
}

/**
 * Borra un elemento por id. Al borrar un segmento también se borran sus puertas y ventanas
 * y los puntos que quedan sueltos; si era la referencia de la escala, la escala pasa al
 * siguiente segmento medido (o desaparece).
 */
export function removeElement(plan: Plan, id: string): Plan {
  if (plan.segments.some((s) => s.id === id)) {
    const segments = plan.segments.filter((s) => s.id !== id)
    const used = new Set(segments.flatMap((s) => [s.start, s.end]))
    const { scale: _old, ...rest } = plan
    const next: Plan = {
      ...rest,
      segments,
      points: plan.points.filter((p) => used.has(p.id)),
      openings: plan.openings.filter((o) => o.segmentId !== id),
    }
    const scale = plan.scale && plan.scale.segmentId !== id ? plan.scale : firstScale(next)
    return scale ? { ...next, scale } : next
  }
  if (plan.circles.some((c) => c.id === id)) return { ...plan, circles: plan.circles.filter((c) => c.id !== id) }
  if (plan.openings.some((o) => o.id === id)) return { ...plan, openings: plan.openings.filter((o) => o.id !== id) }
  if (plan.texts.some((t) => t.id === id)) return { ...plan, texts: plan.texts.filter((t) => t.id !== id) }
  return plan
}

/** Marca corta perpendicular al segmento a-b en su punto medio, de largo 2 × `half`. */
export function midpointTick(a: Vec, b: Vec, half: number): [Vec, Vec] {
  const mid = midpoint({ a, b })
  const len = shapeLength({ a, b })
  if (!(len > 0)) return [mid, mid]
  const nx = (-(b.y - a.y) / len) * half
  const ny = ((b.x - a.x) / len) * half
  return [
    { x: mid.x - nx, y: mid.y - ny },
    { x: mid.x + nx, y: mid.y + ny },
  ]
}

/**
 * Segmento que se elige al tocar un vértice: el seleccionado si llega a ese vértice
 * (para no cambiar la selección), si no el primero que llega. null si el punto está suelto.
 */
export function segmentAtVertex(plan: Plan, pointId: string, selectedId: string | null): string | null {
  const touching = plan.segments.filter((s) => s.start === pointId || s.end === pointId)
  return (touching.find((s) => s.id === selectedId) ?? touching[0])?.id ?? null
}

/** Caja que contiene todo lo dibujado, o null si el plano está vacío. */
export function planBounds(plan: Plan): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const segmentBoxes = plan.segments.flatMap((s) => {
    const shape = segmentShape(plan, s.id)
    if (!shape) return []
    const b = segmentBounds(shape)
    return [[b.minX, b.minY, b.maxX, b.maxY]]
  })
  const boxes = [
    ...plan.points.map((p) => [p.x, p.y, p.x, p.y]),
    ...segmentBoxes,
    ...plan.circles.map((c) => [c.center.x - c.radius, c.center.y - c.radius, c.center.x + c.radius, c.center.y + c.radius]),
    ...plan.texts.map((t) => [t.at.x, t.at.y, t.at.x, t.at.y]),
  ]
  if (!boxes.length) return null
  return {
    minX: Math.min(...boxes.map((b) => b[0])),
    minY: Math.min(...boxes.map((b) => b[1])),
    maxX: Math.max(...boxes.map((b) => b[2])),
    maxY: Math.max(...boxes.map((b) => b[3])),
  }
}
