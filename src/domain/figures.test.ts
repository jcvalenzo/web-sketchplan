import { describe, expect, it } from 'vitest'
import {
  addCircle,
  addOpening,
  addRectangle,
  addText,
  openingEnds,
  removeElement,
  setCircleMeasure,
  setOpeningWidth,
  setText,
} from './figures'
import type { EditResult } from './figures'
import { addPolyline, createEmptyPlan, segmentEnds } from './plan'
import type { Plan } from './plan'
import { applyMeasure, circleLabel } from './scale'

function ok(result: EditResult): Plan {
  if (!result.ok) throw new Error(result.error)
  return result.plan
}

function vector(plan: Plan, segmentId: string) {
  const ends = segmentEnds(plan, segmentId)
  if (!ends) throw new Error(`segmento ${segmentId} no encontrado`)
  return { x: ends[1].x - ends[0].x, y: ends[1].y - ends[0].y }
}

/** Una pared horizontal de 4000 unidades (4 m sin escala). */
const wall = () =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
    ],
    false,
  )

describe('rectángulo', () => {
  it('crea 4 segmentos con lados opuestos paralelos y ángulos de 90°', () => {
    const plan = ok(addRectangle(createEmptyPlan(), { x: 100, y: 200 }, { x: 500, y: 50 }))
    expect(plan.segments).toHaveLength(4)
    const [v1, v2, v3, v4] = ['s1', 's2', 's3', 's4'].map((id) => vector(plan, id))
    const cross = (a: typeof v1, b: typeof v1) => a.x * b.y - a.y * b.x
    const dot = (a: typeof v1, b: typeof v1) => a.x * b.x + a.y * b.y
    expect(cross(v1, v3)).toBeCloseTo(0)
    expect(cross(v2, v4)).toBeCloseTo(0)
    for (const [a, b] of [
      [v1, v2],
      [v2, v3],
      [v3, v4],
      [v4, v1],
    ])
      expect(dot(a, b)).toBeCloseTo(0)
  })

  it('un arrastre sin ancho o sin alto se rechaza', () => {
    expect(addRectangle(createEmptyPlan(), { x: 0, y: 0 }, { x: 100, y: 0 }).ok).toBe(false)
  })
})

describe('círculo', () => {
  it('guarda centro y radio', () => {
    const plan = ok(addCircle(createEmptyPlan(), { x: 10, y: 20 }, 300))
    expect(plan.circles).toEqual([{ id: 'c1', center: { x: 10, y: 20 }, radius: 300 }])
  })

  it.each([0, -1, Number.NaN])('rechaza el radio no positivo %s', (r) => {
    expect(addCircle(createEmptyPlan(), { x: 0, y: 0 }, r).ok).toBe(false)
  })

  it('el radio es medible y muestra "≈" con la escala si no tiene medida', () => {
    let plan = ok(addCircle(wall(), { x: 0, y: 0 }, 1000))
    const measured = applyMeasure(plan, 's1', 8000)
    if (!measured.ok) throw new Error('medida rechazada')
    plan = measured.plan
    expect(circleLabel(plan, 'c1', 'auto')).toBe('≈ 2 m')
    plan = ok(setCircleMeasure(plan, 'c1', 1500))
    expect(circleLabel(plan, 'c1', 'auto')).toBe('1,5 m')
    expect(plan.scale?.mmPerUnit).toBeCloseTo(2)
    expect(setCircleMeasure(plan, 'c1', -5).ok).toBe(false)
  })
})

describe('puertas y ventanas', () => {
  it('sin segmento bajo el puntero no se crea', () => {
    const result = addOpening(wall(), 'door', { x: 2000, y: 500 }, 50)
    expect(result.ok).toBe(false)
  })

  it('con segmento queda anclada y sigue al segmento si este se mueve', () => {
    const plan = ok(addOpening(wall(), 'door', { x: 2000, y: 20 }, 50))
    const door = plan.openings[0]
    expect(door).toMatchObject({ kind: 'door', segmentId: 's1', width: 800 })
    expect(openingEnds(plan, door)).toEqual([
      { x: 1600, y: 0 },
      { x: 2400, y: 0 },
    ])

    const moved: Plan = { ...plan, points: plan.points.map((p) => ({ ...p, y: p.y + 1000 })) }
    expect(openingEnds(moved, door)).toEqual([
      { x: 1600, y: 1000 },
      { x: 2400, y: 1000 },
    ])
  })

  it('no puede ser más ancha que su segmento', () => {
    expect(addOpening(wall(), 'window', { x: 2000, y: 0 }, 50, 4500).ok).toBe(false)
    const plan = ok(addOpening(wall(), 'window', { x: 2000, y: 0 }, 50))
    expect(setOpeningWidth(plan, 'o1', 4001).ok).toBe(false)
    expect(ok(setOpeningWidth(plan, 'o1', 4000)).openings[0].width).toBe(4000)
  })

  it('en un segmento corto el ancho inicial se recorta al largo del segmento', () => {
    const short = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 500, y: 0 },
      ],
      false,
    )
    expect(ok(addOpening(short, 'door', { x: 250, y: 0 }, 50)).openings[0].width).toBe(500)
  })
})

describe('texto', () => {
  it('un texto con "<script>" se guarda y se devuelve como texto literal', () => {
    const text = '<script>alert(1)</script>'
    const plan = ok(addText(createEmptyPlan(), { x: 0, y: 0 }, text))
    expect(plan.texts[0].text).toBe(text)
  })

  it.each(['', '   ', 'x'.repeat(101), 42])('rechaza el texto inválido %s', (value) => {
    expect(addText(createEmptyPlan(), { x: 0, y: 0 }, value).ok).toBe(false)
    const plan = ok(addText(createEmptyPlan(), { x: 0, y: 0 }, 'Cocina'))
    expect(setText(plan, 't1', value).ok).toBe(false)
  })
})

describe('borrar elemento', () => {
  it('borrar un segmento borra sus puertas, sus puntos sueltos y pasa la escala al siguiente medido', () => {
    let plan = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 400, y: 0 },
        { x: 400, y: 200 },
      ],
      false,
    )
    for (const [id, mm] of [
      ['s1', 4000],
      ['s2', 2000],
    ] as const) {
      const r = applyMeasure(plan, id, mm)
      if (!r.ok) throw new Error('medida rechazada')
      plan = r.plan
    }
    plan = ok(addOpening(plan, 'door', { x: 200, y: 0 }, 10))

    const next = removeElement(plan, 's1')

    expect(next.segments.map((s) => s.id)).toEqual(['s2'])
    expect(next.points.map((p) => p.id)).toEqual(['p2', 'p3'])
    expect(next.openings).toEqual([])
    expect(next.scale).toEqual({ segmentId: 's2', mmPerUnit: 10 })
  })

  it('borra círculos, textos y aberturas por id', () => {
    let plan = ok(addCircle(wall(), { x: 0, y: 0 }, 10))
    plan = ok(addText(plan, { x: 0, y: 0 }, 'Baño'))
    plan = ok(addOpening(plan, 'window', { x: 100, y: 0 }, 10))
    plan = removeElement(removeElement(removeElement(plan, 'c1'), 't1'), 'o1')
    expect(plan).toEqual(wall())
  })
})
