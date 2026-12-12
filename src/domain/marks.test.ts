import { describe, expect, it } from 'vitest'
import { midpointTick, segmentAtVertex } from './figures'
import { addPolyline, createEmptyPlan } from './plan'

describe('marcas y vértices', () => {
  it('la marca del punto medio es perpendicular y está centrada en el segmento', () => {
    const [p, q] = midpointTick({ x: 0, y: 0 }, { x: 10, y: 0 }, 2)
    expect(p.x).toBeCloseTo(5)
    expect(q.x).toBeCloseTo(5)
    expect(Math.abs(p.y - q.y)).toBeCloseTo(4)
    expect(p.y + q.y).toBeCloseTo(0)
    expect(midpointTick({ x: 1, y: 1 }, { x: 1, y: 1 }, 2)).toEqual([
      { x: 1, y: 1 },
      { x: 1, y: 1 },
    ])
  })

  it('tocar un vértice elige el segmento seleccionado si llega a él, o el primero que llega', () => {
    const plan = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
      false,
    )
    expect(segmentAtVertex(plan, 'p2', null)).toBe('s1')
    expect(segmentAtVertex(plan, 'p2', 's2')).toBe('s2')
    expect(segmentAtVertex(plan, 'p1', 's2')).toBe('s1')
    expect(segmentAtVertex(plan, 'nada', null)).toBeNull()
  })
})
