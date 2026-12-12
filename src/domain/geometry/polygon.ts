// Área y perímetro de un contorno cerrado. TypeScript puro: sin React ni DOM.
// Todavía no hay detección de habitaciones: quien llama indica qué vértices o segmentos forman el contorno.
import type { Vec } from '../plan'
import { segmentLength } from './segment'
import type { SegmentShape } from './segment'

/** Área de un polígono cerrado (fórmula del lazo), siempre positiva. Menos de 3 vértices: 0. */
export function polygonArea(vertices: readonly Vec[]): number {
  if (vertices.length < 3) return 0
  let twice = 0
  for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i]
    const b = vertices[(i + 1) % vertices.length]
    twice += a.x * b.y - b.x * a.y
  }
  return Math.abs(twice) / 2
}

/** Perímetro: la suma de los largos de los segmentos del contorno. */
export function perimeter(segments: readonly SegmentShape[]): number {
  return segments.reduce((sum, s) => sum + segmentLength(s), 0)
}
