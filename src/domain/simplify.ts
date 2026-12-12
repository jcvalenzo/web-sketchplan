// Simplificación de trazos con Ramer-Douglas-Peucker.
import { distance, distanceToSegment } from './geometry/segment'
import type { Vec } from './plan'

/** Devuelve los vértices que quedan tras simplificar con tolerancia `epsilon`. */
export function rdp(points: Vec[], epsilon: number): Vec[] {
  if (points.length < 3) return points.slice()
  const keep = new Array<boolean>(points.length).fill(false)
  keep[0] = keep[points.length - 1] = true
  const stack: Array<[number, number]> = [[0, points.length - 1]]
  for (let top = stack.pop(); top; top = stack.pop()) {
    const [i, j] = top
    let maxD = -1
    let index = -1
    for (let k = i + 1; k < j; k++) {
      const d = distanceToSegment({ a: points[i], b: points[j] }, points[k])
      if (d > maxD) {
        maxD = d
        index = k
      }
    }
    if (index !== -1 && maxD > epsilon) {
      keep[index] = true
      stack.push([i, index], [index, j])
    }
  }
  return points.filter((_, k) => keep[k])
}

export interface SimplifiedStroke {
  vertices: Vec[]
  closed: boolean
}

/**
 * Convierte un trazo libre en vértices de segmentos rectos.
 * Si el trazo termina cerca de donde empezó (`closeDistance`), se cierra.
 */
export function simplifyStroke(raw: Vec[], epsilon: number, closeDistance: number): SimplifiedStroke {
  let vertices = rdp(raw, epsilon)
  let closed = false
  if (vertices.length >= 4) {
    const first = vertices[0]
    const last = vertices[vertices.length - 1]
    if (distance(first, last) <= closeDistance) {
      vertices = vertices.slice(0, -1)
      closed = true
    }
  }
  return { vertices, closed }
}
