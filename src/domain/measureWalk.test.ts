import { describe, expect, it } from 'vitest'
import { measureProgress, modeAllows, nextToMeasure, previousInWalk, saveAndNext, walkOrder } from './measureWalk'
import { addPolyline, createEmptyPlan, setMeasure } from './plan'
import type { Plan, Vec } from './plan'
import { applyMeasure } from './scale'

const CW: Vec[] = [
  { x: 0, y: 0 },
  { x: 2000, y: 0 },
  { x: 2000, y: 1500 },
  { x: 0, y: 1500 },
]
const rect = (corners = CW): Plan => addPolyline(createEmptyPlan(), corners, true)
const ids = (plan: Plan) => plan.segments.map((s) => s.id)

/** Mide los segmentos dados con applyMeasure (como en la app), fallando si algo no calza. */
function measured(plan: Plan, entries: Array<[string, number]>): Plan {
  return entries.reduce((p, [id, mm]) => {
    const r = applyMeasure(p, id, mm)
    if (!r.ok) throw new Error(`no se pudo medir ${id}`)
    return r.plan
  }, plan)
}

describe('recorrido de medición', () => {
  it('en un rectángulo sin medidas pasa por los 4 en orden y termina en null', () => {
    let plan = rect()
    const [s1, s2, s3, s4] = ids(plan)
    const sizes: Record<string, number> = { [s1]: 4000, [s2]: 3000, [s3]: 4000, [s4]: 3000 }
    const visited: string[] = []
    let current = nextToMeasure(plan, null)
    while (current) {
      visited.push(current)
      const r = saveAndNext(plan, current, sizes[current])
      if (!r.ok) throw new Error('no debería fallar')
      plan = r.plan
      current = r.next
    }
    expect(visited).toEqual([s1, s2, s3, s4])
    expect(nextToMeasure(plan, null)).toBeNull()
    expect(measureProgress(plan)).toEqual({ measured: 4, total: 4 })
  })

  it('salta los segmentos ya medidos', () => {
    const base = rect()
    const [s1, s2, s3, s4] = ids(base)
    const plan = measured(base, [
      [s1, 4000],
      [s3, 4000],
    ])
    expect(nextToMeasure(plan, null)).toBe(s2)
    expect(nextToMeasure(plan, s2)).toBe(s4)
    expect(nextToMeasure(plan, s4)).toBe(s2) // vuelve al principio
    expect(measureProgress(plan)).toEqual({ measured: 2, total: 4 })
  })

  it('un contorno cerrado (habitación) se recorre en sentido horario aunque se haya dibujado al revés', () => {
    const ccw = rect([...CW].reverse()) // (0,1500) → (2000,1500) → (2000,0) → (0,0): antihorario en pantalla
    const [s1, s2, s3, s4] = ids(ccw)
    expect(walkOrder(ccw)).toEqual([s1, s4, s3, s2])
    expect(walkOrder(rect())).toEqual(ids(rect()))
  })

  it('sin contornos cerrados sigue la cadena de vértices compartidos, en grupos por orden de creación', () => {
    // Una L hecha de dos líneas que comparten un vértice, con una línea suelta creada entre ambas.
    let plan = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 0, y: 1000 },
      ],
      false,
    ) // a: (0,0)-(0,1000)
    plan = addPolyline(
      plan,
      [
        { x: 5000, y: 0 },
        { x: 6000, y: 0 },
      ],
      false,
    ) // b: suelta
    const [a, b] = ids(plan)
    // c comparte el vértice (0,0) con a.
    plan = {
      ...plan,
      points: [...plan.points, { id: 'px', x: 1000, y: 0 }],
      segments: [...plan.segments, { id: 'c', start: plan.segments[0].start, end: 'px' }],
    }
    // a y c van juntos (conectados) antes que b: desde el extremo libre de a, por el vértice compartido, hasta c.
    expect(walkOrder(plan)).toEqual([a, 'c', b])
  })

  it('"Anterior" y "Saltar" no alteran el plano', () => {
    const plan = rect()
    const copy = structuredClone(plan)
    const [s1, , , s4] = ids(plan)
    expect(previousInWalk(plan, s1)).toBe(s4)
    expect(nextToMeasure(plan, s1)).not.toBe(s1)
    expect(plan).toEqual(copy)
  })

  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, '3', undefined])(
    'una medida inválida (%s) se rechaza y no avanza',
    (mm) => {
      const plan = rect()
      const [s1] = ids(plan)
      expect(saveAndNext(plan, s1, mm)).toEqual({ ok: false, reason: 'invalid' })
    },
  )

  it('una medida que contradice otras devuelve el conflicto y no modifica el plano', () => {
    const base = rect()
    const [s1, s2, s3] = ids(base)
    const plan = measured(base, [
      [s1, 4000],
      [s2, 3000],
    ])
    const copy = structuredClone(plan)
    const r = saveAndNext(plan, s3, 5000) // el lado opuesto a s1 no puede medir distinto
    expect(r.ok).toBe(false)
    if (r.ok || r.reason !== 'conflict') throw new Error('debería ser conflicto')
    expect(r.conflicts).toContain(s3)
    expect(plan).toEqual(copy)
  })

  it('un plano sin segmentos no tiene recorrido', () => {
    const empty = createEmptyPlan()
    expect(nextToMeasure(empty, null)).toBeNull()
    expect(previousInWalk(empty, null)).toBeNull()
    expect(measureProgress(setMeasure(empty, 'x', 1))).toEqual({ measured: 0, total: 0 })
  })
})

describe('permisos por modo', () => {
  it('en Medir se rechazan mover, dibujar y borrar; se permite seleccionar y medir', () => {
    expect(modeAllows('measure', 'move')).toBe(false)
    expect(modeAllows('measure', 'draw')).toBe(false)
    expect(modeAllows('measure', 'erase')).toBe(false)
    expect(modeAllows('measure', 'select')).toBe(true)
    expect(modeAllows('measure', 'measure')).toBe(true)
  })

  it('en Dibujar todo está permitido', () => {
    for (const op of ['select', 'measure', 'move', 'draw', 'erase'] as const) expect(modeAllows('draw', op)).toBe(true)
  })
})
