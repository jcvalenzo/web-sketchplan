import { describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan, setMeasure } from './plan'
import type { Plan } from './plan'
import { straighten } from './straighten'

/** Rectángulo dibujado torcido, cerrado, con lados s1 (arriba), s2, s3 (abajo), s4. */
function crookedRectangle(measures: [number, number, number, number]): Plan {
  let plan = addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 3900, y: 150 },
      { x: 4100, y: 3200 },
      { x: -100, y: 2900 },
    ],
    true,
  )
  measures.forEach((mm, i) => (plan = setMeasure(plan, `s${i + 1}`, mm)))
  return plan
}

function vector(plan: Plan, segmentId: string) {
  const s = plan.segments.find((seg) => seg.id === segmentId)
  const a = plan.points.find((p) => p.id === s?.start)
  const b = plan.points.find((p) => p.id === s?.end)
  if (!a || !b) throw new Error(`segmento ${segmentId} no encontrado`)
  return { x: b.x - a.x, y: b.y - a.y }
}

describe('straighten', () => {
  it('b) endereza un rectángulo torcido de 4000 × 3000 mm', () => {
    const result = straighten(crookedRectangle([4000, 3000, 4000, 3000]))
    if (!result.ok) throw new Error('no debería haber conflicto')

    const top = vector(result.plan, 's1')
    const right = vector(result.plan, 's2')
    const bottom = vector(result.plan, 's3')
    const left = vector(result.plan, 's4')

    // Horizontales
    expect(top.y).toBeCloseTo(0, 0)
    expect(bottom.y).toBeCloseTo(0, 0)
    // Verticales
    expect(right.x).toBeCloseTo(0, 0)
    expect(left.x).toBeCloseTo(0, 0)
    // Largos
    expect(Math.abs(top.x)).toBeCloseTo(4000, 0)
    expect(Math.abs(bottom.x)).toBeCloseTo(4000, 0)
    expect(Math.abs(right.y)).toBeCloseTo(3000, 0)
    expect(Math.abs(left.y)).toBeCloseTo(3000, 0)
  })

  it('c) medidas incompatibles devuelven conflicto y no modifican el plano', () => {
    const plan = crookedRectangle([4000, 3000, 3500, 3000])
    const before = structuredClone(plan)

    const result = straighten(plan)

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.conflicts.sort()).toEqual(['s1', 's3'])
    expect(plan).toEqual(before)
  })
})
