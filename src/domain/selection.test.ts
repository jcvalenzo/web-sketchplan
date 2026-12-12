import { describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan, segmentLength } from './plan'
import type { Plan } from './plan'
import { applyMeasure } from './scale'
import { EMPTY_SELECTION, movePoints, nearestPoint, pointsToMove, selectInRect } from './selection'

/** Rectángulo 400 × 300 (p1 arriba a la izquierda, en sentido horario) con las medidas dadas en mm. */
function rectangle(measures: Record<string, number>): Plan {
  let plan = addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
      { x: 0, y: 300 },
    ],
    true,
  )
  for (const [id, mm] of Object.entries(measures)) {
    const r = applyMeasure(plan, id, mm)
    if (!r.ok) throw new Error(`medida rechazada: ${id}`)
    plan = r.plan
  }
  return plan
}

describe('selectInRect', () => {
  it('un rectángulo que contiene un vértice y no otro selecciona solo el primero', () => {
    const plan = rectangle({})
    const sel = selectInRect(plan, { x: -10, y: -10 }, { x: 10, y: 10 })
    expect(sel).toEqual({ pointIds: ['p1'], segmentIds: [] })
  })

  it('un rectángulo vacío no selecciona nada', () => {
    expect(selectInRect(rectangle({}), { x: 100, y: 100 }, { x: 200, y: 200 })).toEqual(EMPTY_SELECTION)
  })

  it('elige los segmentos con ambos extremos dentro, sin importar en qué sentido se arrastró', () => {
    const sel = selectInRect(rectangle({}), { x: 410, y: 310 }, { x: -5, y: 250 })
    expect(sel).toEqual({ pointIds: ['p3', 'p4'], segmentIds: ['s3'] })
  })
})

describe('pointsToMove', () => {
  const plan = rectangle({})
  const group = { pointIds: ['p1', 'p2'], segmentIds: ['s1'] }

  it('un elemento fuera de la selección se mueve solo', () => {
    expect(pointsToMove(plan, { kind: 'point', id: 'p3' }, group)).toEqual({ pointIds: ['p3'], group: false })
    expect(pointsToMove(plan, { kind: 'segment', id: 's2' }, group)).toEqual({ pointIds: ['p2', 'p3'], group: false })
    expect(pointsToMove(plan, { kind: 'segment', id: 's2' }, EMPTY_SELECTION)).toEqual({ pointIds: ['p2', 'p3'], group: false })
  })

  it('un elemento de la selección mueve toda la selección', () => {
    expect(pointsToMove(plan, { kind: 'point', id: 'p1' }, group)).toEqual({ pointIds: ['p1', 'p2'], group: true })
    expect(pointsToMove(plan, { kind: 'segment', id: 's1' }, group)).toEqual({ pointIds: ['p1', 'p2'], group: true })
  })

  it('el vértice de referencia para ajustar es el más cercano al puntero', () => {
    expect(nearestPoint(plan, ['p1', 'p2'], { x: 350, y: 20 })).toEqual({ x: 400, y: 0 })
    expect(nearestPoint(plan, [], { x: 0, y: 0 })).toBeUndefined()
  })
})

describe('movePoints', () => {
  it('mover toda la figura no cambia largos, medidas ni escala', () => {
    const plan = rectangle({ s1: 4000, s2: 3000 })
    const r = movePoints(plan, ['p1', 'p2', 'p3', 'p4'], { x: 50, y: -20 })
    if (!r.ok) throw new Error('movimiento rechazado')
    expect(r.plan.points[0]).toEqual({ id: 'p1', x: 50, y: -20 })
    expect(r.plan.scale).toEqual(plan.scale)
    expect(r.plan.segments).toEqual(plan.segments)
    expect(segmentLength(r.plan, 's1')).toBeCloseTo(400)
  })

  it('estirar el segmento de referencia recalcula la escala con su medida', () => {
    const plan = rectangle({ s1: 4000 })
    const r = movePoints(plan, ['p2'], { x: 100, y: 0 })
    if (!r.ok) throw new Error('movimiento rechazado')
    expect(r.plan.scale).toEqual({ segmentId: 's1', mmPerUnit: 8 })
    expect(r.plan.segments.find((s) => s.id === 's1')?.measure).toBe(4000)
  })

  it('un movimiento que deja medidas incompatibles se rechaza y no cambia el plano', () => {
    const plan = rectangle({ s1: 4000, s2: 3000, s3: 4000, s4: 3000 })
    // p3 a 45° de p2: los lados medidos ya no pueden cerrar la figura
    const r = movePoints(plan, ['p3'], { x: 300, y: 0 })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.conflicts.length).toBeGreaterThan(0)
  })

  it('sin desplazamiento o sin vértices devuelve el mismo plano', () => {
    const plan = rectangle({ s1: 4000 })
    expect(movePoints(plan, ['p1'], { x: 0, y: 0 })).toEqual({ ok: true, plan })
    expect(movePoints(plan, [], { x: 5, y: 5 })).toEqual({ ok: true, plan })
    expect(movePoints(plan, ['p1'], { x: Number.NaN, y: 5 })).toEqual({ ok: true, plan })
  })
})
