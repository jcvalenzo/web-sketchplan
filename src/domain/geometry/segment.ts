// Geometría de un segmento del plano: el único lugar donde se calcula. TypeScript puro: sin React ni DOM.
// Coordenadas en unidades del lienzo.
//
// Un segmento va de `a` a `b` y puede llevar una flecha (`sagitta`): la distancia perpendicular desde el
// centro de la cuerda al arco, con signo para el lado. 0 o ausente = recta.
// Por ahora todos los segmentos son rectos: la flecha se acepta en las firmas pero todavía no se usa
// (los arcos llegan en una fase posterior sin cambiar a quienes llaman a estas funciones).
import type { Vec } from '../plan'

export interface SegmentShape {
  a: Vec
  b: Vec
  /** Flecha del arco, en unidades del lienzo. Aún sin uso: el segmento se trata como recto. */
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
