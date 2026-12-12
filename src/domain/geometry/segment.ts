// Geometría de un segmento del plano: el único lugar donde se calcula. TypeScript puro: sin React ni DOM.
// Funciona en cualquier unidad (unidades del lienzo o mm): el resultado sale en la misma.
//
// Un segmento va de `a` a `b` y puede llevar una flecha (`sagitta`): la distancia perpendicular desde el
// centro de la cuerda al arco, con signo para el lado. 0 o ausente = recta.
// El plano todavía no guarda flechas: largo, puntos, caja y toque tratan el segmento como recto.
// `arcOf` ya calcula el arco de una flecha (lo usa la exportación); el resto llega con los arcos en el plano.
//
// Signo de la flecha: positiva = el arco se abre hacia la normal izquierda (−dy, dx) de la dirección a → b.
// Los ángulos se miden con atan2 en las mismas coordenadas del segmento.
import type { Vec } from '../plan'

const TAU = 2 * Math.PI

export interface SegmentShape {
  a: Vec
  b: Vec
  /** Flecha del arco, en las mismas unidades que a y b. Solo la usa `arcOf` por ahora. */
  sagitta?: number
}

export interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Punto más cercano del segmento a un punto dado. */
export interface Closest {
  /** Posición a lo largo del segmento: 0 = inicio, 1 = fin. */
  t: number
  point: Vec
  distance: number
}

/** Distancia entre dos puntos. */
export function distance(a: Vec, b: Vec): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** Largo del segmento. */
export function segmentLength(s: SegmentShape): number {
  return distance(s.a, s.b)
}

/** Punto en la posición `t` (0 = inicio, 1 = fin; fuera de ese rango se limita). */
export function pointAt(s: SegmentShape, t: number): Vec {
  const k = Math.min(1, Math.max(0, t))
  return { x: s.a.x + k * (s.b.x - s.a.x), y: s.a.y + k * (s.b.y - s.a.y) }
}

/** Punto medio del segmento. */
export function midpoint(s: SegmentShape): Vec {
  return pointAt(s, 0.5)
}

/** Caja contenedora del segmento. */
export function segmentBounds(s: SegmentShape): Box {
  return {
    minX: Math.min(s.a.x, s.b.x),
    minY: Math.min(s.a.y, s.b.y),
    maxX: Math.max(s.a.x, s.b.x),
    maxY: Math.max(s.a.y, s.b.y),
  }
}

/** Punto del segmento más cercano a `p`. En un segmento de largo 0 es su inicio. */
export function closestPoint(s: SegmentShape, p: Vec): Closest {
  const dx = s.b.x - s.a.x
  const dy = s.b.y - s.a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / len2))
  const point = pointAt(s, t)
  return { t, point, distance: distance(p, point) }
}

/** Distancia de `p` al segmento. */
export function distanceToSegment(s: SegmentShape, p: Vec): number {
  return closestPoint(s, p).distance
}

/** Prueba de toque: true si `p` está a `tolerance` o menos del segmento. */
export function hitsSegment(s: SegmentShape, p: Vec, tolerance: number): boolean {
  return distanceToSegment(s, p) <= tolerance
}

/** Arco: el recorrido va de `startAngle` a `endAngle` con el ángulo creciendo (endAngle > startAngle). */
export interface Arc {
  center: Vec
  radius: number
  startAngle: number
  endAngle: number
}

/**
 * Arco de un segmento con flecha, o null si es recto: flecha 0, ausente o no finita, cuerda de largo 0,
 * o flecha mayor que la mitad de la cuerda (no es un arco válido).
 * Radio: r = (c²/4 + f²) / (2|f|), con c la cuerda y f la flecha.
 */
export function arcOf(s: SegmentShape): Arc | null {
  const f = s.sagitta ?? 0
  const chord = segmentLength(s)
  if (!Number.isFinite(f) || f === 0 || chord === 0 || Math.abs(f) > chord / 2) return null
  const r = ((chord * chord) / 4 + f * f) / (2 * Math.abs(f))
  // Normal izquierda unitaria y vértice del arco (el punto medio del arco).
  const n = { x: -(s.b.y - s.a.y) / chord, y: (s.b.x - s.a.x) / chord }
  const mid = midpoint(s)
  const apex = { x: mid.x + n.x * f, y: mid.y + n.y * f }
  const toward = Math.sign(f)
  const center = { x: apex.x - n.x * toward * r, y: apex.y - n.y * toward * r }
  const angle = (p: Vec) => Math.atan2(p.y - center.y, p.x - center.x)
  // Se recorre en sentido creciente desde el extremo que deja el vértice dentro del recorrido.
  let start = angle(s.a)
  let end = angle(s.b)
  const sweep = (from: number, to: number) => (((to - from) % TAU) + TAU) % TAU
  if (sweep(start, angle(apex)) > sweep(start, end)) [start, end] = [end, start]
  return { center, radius: r, startAngle: start, endAngle: start + sweep(start, end) }
}

/** Punto del arco en el ángulo dado. */
export function arcPoint(arc: Arc, angle: number): Vec {
  return { x: arc.center.x + arc.radius * Math.cos(angle), y: arc.center.y + arc.radius * Math.sin(angle) }
}
