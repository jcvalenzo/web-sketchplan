import { describe, expect, it } from 'vitest'
import planV3Original from './__fixtures__/plan-v3-original.json'
import { addPolyline, createEmptyPlan, PLAN_VERSION, segmentEnds, segmentLength } from './plan'
import type { Plan, Vec } from './plan'
import { parsePlan } from './planFormat'
import { applyMeasure } from './scale'
import { movePoints } from './selection'
import { makeAxis, quickActionForKey, setMeasureLock, splitSegment } from './segmentActions'
import { straighten } from './straighten'

const RAD = Math.PI / 180
const at87: Vec = { x: 4000 * Math.cos(87 * RAD), y: 4000 * Math.sin(87 * RAD) }

function measure(plan: Plan, id: string, mm: number): Plan {
  const r = applyMeasure(plan, id, mm)
  if (!r.ok) throw new Error(`no se pudo medir ${id}`)
  return r.plan
}
function ok(r: ReturnType<typeof makeAxis>): Plan {
  if (!r.ok) throw new Error(r.error)
  return r.plan
}
const angleDeg = (plan: Plan, id: string) => {
  const ends = segmentEnds(plan, id)
  if (!ends) throw new Error('sin segmento')
  return Math.atan2(ends[1].y - ends[0].y, ends[1].x - ends[0].x) / RAD
}
const find = (plan: Plan, id: string) => plan.segments.find((s) => s.id === id)

/** s1 de (0,0) a 87° y 4000 mm; s2 sigue desde su extremo 3000 mm hacia la derecha. Escala 1 mm por unidad. */
function elbow(): Plan {
  const plan = addPolyline(createEmptyPlan(), [{ x: 0, y: 0 }, at87, { x: at87.x + 3000, y: at87.y }], false)
  return measure(plan, 's1', 4000)
}

describe('hacer horizontal y vertical', () => {
  it('un segmento de 4000 mm a 87° pasa a 90° conservando 4000 mm', () => {
    const plan = ok(makeAxis(elbow(), 's1', 'vertical'))
    expect(angleDeg(plan, 's1')).toBeCloseTo(90, 9)
    expect(segmentLength(plan, 's1')).toBeCloseTo(4000, 9)
    expect(find(plan, 's1')?.measure).toBe(4000)
    // Gira alrededor del vértice inicial.
    expect(segmentEnds(plan, 's1')?.[0]).toMatchObject({ x: 0, y: 0 })
  })

  it('un segmento ya horizontal no cambia', () => {
    const plan = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: -500, y: 0 },
      ],
      false,
    )
    expect(makeAxis(plan, 's1', 'horizontal')).toEqual({ ok: true, plan })
  })

  it('si cambiaría la medida bloqueada de un vecino, no se aplica y devuelve el conflicto', () => {
    const plan = measure(elbow(), 's2', 3000)
    const r = makeAxis(plan, 's1', 'vertical')
    expect(r).toMatchObject({ ok: false, conflicts: ['s2'] })
  })

  it('un vecino con la medida desbloqueada se estira y pierde su medida', () => {
    const r = setMeasureLock(measure(elbow(), 's2', 3000), 's2', false)
    if (!r.ok) throw new Error(r.error)
    const plan = ok(makeAxis(r.plan, 's1', 'vertical'))
    expect(find(plan, 's2')?.measure).toBeUndefined()
    expect(find(plan, 's2')?.unlocked).toBeUndefined()
    expect(find(plan, 's1')?.measure).toBe(4000)
  })
})

describe('dividir', () => {
  it('corta en el punto medio, quita la medida y conserva la escala', () => {
    const base = measure(
      addPolyline(
        createEmptyPlan(),
        [
          { x: 0, y: 0 },
          { x: 4000, y: 0 },
        ],
        false,
      ),
      's1',
      4000,
    )
    const r = splitSegment(base, 's1')
    if (!r.ok) throw new Error(r.error)
    expect(r.plan.segments.map((s) => s.id)).toEqual(['s1', 's2'])
    expect(segmentLength(r.plan, 's1')).toBe(2000)
    expect(segmentLength(r.plan, 's2')).toBe(2000)
    expect(find(r.plan, 's1')?.measure).toBeUndefined()
    expect(r.plan.scale).toEqual(base.scale)
    expect(parsePlan(r.plan).ok).toBe(true)
  })

  it('cada puerta o ventana pasa a la mitad donde está su centro', () => {
    const base = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
      ],
      false,
    )
    const plan: Plan = {
      ...base,
      openings: [
        { id: 'o1', kind: 'door', segmentId: 's1', t: 0.25, width: 800 },
        { id: 'o2', kind: 'window', segmentId: 's1', t: 0.75, width: 800 },
      ],
    }
    const r = splitSegment(plan, 's1')
    if (!r.ok) throw new Error(r.error)
    expect(r.plan.openings).toEqual([
      { id: 'o1', kind: 'door', segmentId: 's1', t: 0.5, width: 800 },
      { id: 'o2', kind: 'window', segmentId: 's2', t: 0.5, width: 800 },
    ])
  })
})

describe('bloquear y desbloquear medida', () => {
  it('una medida nueva queda bloqueada; desbloquear y volver a bloquear', () => {
    const plan = elbow()
    expect(find(plan, 's1')?.unlocked).toBeUndefined()
    const unlocked = setMeasureLock(plan, 's1', false)
    expect(unlocked.ok && find(unlocked.plan, 's1')?.unlocked).toBe(true)
    const locked = unlocked.ok ? setMeasureLock(unlocked.plan, 's1', true) : unlocked
    expect(locked.ok && find(locked.plan, 's1')?.unlocked).toBeUndefined()
  })

  it('sin medida no se puede bloquear', () => {
    expect(setMeasureLock(elbow(), 's2', true).ok).toBe(false)
  })

  it('una medida desbloqueada no frena un movimiento y se quita si su largo cambia', () => {
    const r = setMeasureLock(elbow(), 's1', false)
    if (!r.ok) throw new Error(r.error)
    const ends = segmentEnds(r.plan, 's1')
    if (!ends) throw new Error('sin segmento')
    const moved = movePoints(r.plan, [ends[1].id], { x: 0, y: 1000 })
    expect(moved.ok).toBe(true)
    if (!moved.ok) return
    expect(find(moved.plan, 's1')?.measure).toBeUndefined()
    expect(moved.plan.scale).toEqual(r.plan.scale)
  })

  it('Enderezar solo fija los largos de las medidas bloqueadas', () => {
    const r = setMeasureLock(elbow(), 's1', false)
    if (!r.ok) throw new Error(r.error)
    const s = straighten(r.plan)
    expect(s.ok).toBe(true)
  })
})

describe('formato v4', () => {
  it('un plano v3 se migra: sus medidas quedan bloqueadas', () => {
    expect(planV3Original.version).toBe(3)
    const r = parsePlan(planV3Original)
    if (!r.ok) throw new Error(r.error)
    expect(r.plan.version).toBe(PLAN_VERSION)
    expect(r.plan.segments.filter((s) => s.measure !== undefined).every((s) => !s.unlocked)).toBe(true)
  })

  it('guarda y lee una medida desbloqueada; un desbloqueo sin medida o no booleano se rechaza', () => {
    const r = setMeasureLock(elbow(), 's1', false)
    if (!r.ok) throw new Error(r.error)
    expect(parsePlan(JSON.parse(JSON.stringify(r.plan)))).toEqual({ ok: true, plan: r.plan })
    const bad = (unlocked: unknown, id = 's1') => ({
      ...r.plan,
      segments: r.plan.segments.map((s) => (s.id === id ? { ...s, unlocked } : s)),
    })
    expect(parsePlan(bad('sí')).ok).toBe(false)
    expect(parsePlan(bad(true, 's2')).ok).toBe(false)
  })
})

describe('atajos de las acciones rápidas', () => {
  it('Shift + H, V, D, B y Supr o Retroceso', () => {
    expect(quickActionForKey('H', true)).toBe('horizontal')
    expect(quickActionForKey('V', true)).toBe('vertical')
    expect(quickActionForKey('D', true)).toBe('split')
    expect(quickActionForKey('B', true)).toBe('lock')
    expect(quickActionForKey('Delete', false)).toBe('delete')
    expect(quickActionForKey('Backspace', false)).toBe('delete')
    expect(quickActionForKey('v', false)).toBeUndefined()
  })
})
