import { describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan } from './plan'
import type { Plan } from './plan'
import { applyMeasure, estimateMm, segmentLabel } from './scale'

function measure(plan: Plan, segmentId: string, mm: unknown): Plan {
  const result = applyMeasure(plan, segmentId, mm)
  if (!result.ok) throw new Error(`medida rechazada: ${result.reason}`)
  return result.plan
}

/** s1 de 400 unidades y s2 de 150 unidades. */
const twoSegments = () =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 150 },
    ],
    false,
  )

/** Rectángulo torcido cerrado: s1 arriba, s2 derecha, s3 abajo, s4 izquierda. */
const crookedRectangle = () =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 3900, y: 150 },
      { x: 4100, y: 3200 },
      { x: -100, y: 2900 },
    ],
    true,
  )

describe('escala', () => {
  it('4000 mm dibujados con 400 unidades dan 10 mm por unidad y 150 unidades estiman 1500 mm', () => {
    const plan = measure(twoSegments(), 's1', 4000)
    expect(plan.scale?.mmPerUnit).toBeCloseTo(10)
    expect(estimateMm(plan, 's2')).toBeCloseTo(1500)
    expect(segmentLabel(plan, 's2', 'auto')).toBe('≈ 1,5 m')
    expect(segmentLabel(plan, 's1', 'auto')).toBe('4 m')
  })

  it('sin medidas no hay escala ni estimados', () => {
    const plan = twoSegments()
    expect(plan.scale).toBeUndefined()
    expect(segmentLabel(plan, 's2', 'auto')).toBeNull()
  })

  it('cambiar la medida del segmento de referencia recalcula la escala', () => {
    const plan = measure(measure(twoSegments(), 's1', 4000), 's1', 5000)
    expect(plan.scale?.mmPerUnit).toBeCloseTo(12.5)
  })

  it('cambiar una medida que genera conflicto no modifica el plano y devuelve el aviso', () => {
    let plan = crookedRectangle()
    for (const [id, mm] of [
      ['s1', 4000],
      ['s2', 3000],
      ['s3', 4000],
      ['s4', 3000],
    ] as const) {
      plan = measure(plan, id, mm)
    }
    const before = structuredClone(plan)

    const result = applyMeasure(plan, 's3', 3500)

    expect(result.ok).toBe(false)
    if (result.ok || result.reason !== 'conflict') throw new Error('debería ser conflicto')
    expect(result.conflicts.sort()).toEqual(['s1', 's3'])
    expect(plan).toEqual(before)
  })

  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, '3', 'abc', 1e9])('rechaza la medida inválida %s', (mm) => {
    const plan = twoSegments()
    expect(applyMeasure(plan, 's1', mm)).toEqual({ ok: false, reason: 'invalid' })
  })
})
