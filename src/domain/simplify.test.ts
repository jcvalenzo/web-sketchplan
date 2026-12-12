import { describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan } from './plan'
import { simplifyStroke } from './simplify'

describe('simplifyStroke', () => {
  it('a) un trazo en forma de "L" se simplifica a 2 segmentos', () => {
    // Trazo a mano: baja 2 m y luego va 2 m a la derecha, con temblor de unos mm.
    const raw = []
    for (let i = 0; i <= 50; i++) raw.push({ x: 3 * (i % 2), y: i * 40 })
    for (let i = 1; i <= 50; i++) raw.push({ x: i * 40, y: 2000 + 4 * (i % 3) })

    const { vertices, closed } = simplifyStroke(raw, 50, 100)
    const plan = addPolyline(createEmptyPlan(), vertices, closed)

    expect(plan.segments).toHaveLength(2)
    expect(plan.points).toHaveLength(3)
  })
})
