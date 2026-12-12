// Simplificación de trazos con Ramer-Douglas-Peucker.
import type { Vec } from './plan'

function distanceToSegment(p: Vec, a: Vec, b: Vec): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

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
      const d = distanceToSegment(points[k], points[i], points[j])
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
    if (Math.hypot(last.x - first.x, last.y - first.y) <= closeDistance) {
      vertices = vertices.slice(0, -1)
      closed = true
    }
  }
  return { vertices, closed }
}
