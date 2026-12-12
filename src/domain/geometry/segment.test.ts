import { describe, expect, it } from 'vitest'
import {
  closestPoint,
  distance,
  distanceToSegment,
  hitsSegment,
  midpoint,
  pointAt,
  segmentBounds,
  segmentLength,
} from './segment'

const s = { a: { x: 0, y: 0 }, b: { x: 4000, y: 3000 } }

describe('geometría de segmento recto', () => {
  it('largo', () => {
    expect(segmentLength(s)).toBe(5000)
    expect(distance({ x: 1, y: 1 }, { x: 4, y: 5 })).toBe(5)
  })

  it('punto en una posición y punto medio', () => {
    expect(pointAt(s, 0)).toEqual({ x: 0, y: 0 })
    expect(pointAt(s, 1)).toEqual({ x: 4000, y: 3000 })
    expect(pointAt(s, 0.25)).toEqual({ x: 1000, y: 750 })
    expect(pointAt(s, 2)).toEqual({ x: 4000, y: 3000 })
    expect(midpoint(s)).toEqual({ x: 2000, y: 1500 })
  })

  it('caja contenedora', () => {
    expect(segmentBounds({ a: { x: 5, y: -2 }, b: { x: -1, y: 8 } })).toEqual({ minX: -1, minY: -2, maxX: 5, maxY: 8 })
  })

  it('distancia a un punto y punto más cercano', () => {
    const h = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 } }
    expect(distanceToSegment(h, { x: 5, y: 3 })).toBe(3)
    expect(closestPoint(h, { x: 5, y: 3 })).toEqual({ t: 0.5, point: { x: 5, y: 0 }, distance: 3 })
    // Más allá del extremo, la distancia es al extremo.
    expect(distanceToSegment(h, { x: 13, y: 4 })).toBe(5)
  })

  it('prueba de toque', () => {
    const h = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 } }
    expect(hitsSegment(h, { x: 5, y: 2 }, 2)).toBe(true)
    expect(hitsSegment(h, { x: 5, y: 2.1 }, 2)).toBe(false)
  })

  it('segmento de largo 0', () => {
    const p = { a: { x: 2, y: 2 }, b: { x: 2, y: 2 } }
    expect(segmentLength(p)).toBe(0)
    expect(closestPoint(p, { x: 5, y: 6 })).toEqual({ t: 0, point: { x: 2, y: 2 }, distance: 5 })
  })

  it('una flecha 0 da lo mismo que sin flecha', () => {
    const arc0 = { ...s, sagitta: 0 }
    expect(segmentLength(arc0)).toBe(segmentLength(s))
    expect(midpoint(arc0)).toEqual(midpoint(s))
  })
})
