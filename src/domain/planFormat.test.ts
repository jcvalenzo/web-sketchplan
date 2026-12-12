import { describe, expect, it } from 'vitest'
import lShape from './__fixtures__/l-shape.json'
import planV3 from './__fixtures__/plan-v3.json'
import rectangleDoorWindow from './__fixtures__/rectangle-door-window.json'
import rectangle from './__fixtures__/rectangle-4000x3000.json'
import { openingEnds, segmentLengthMm } from './figures'
import { perimeter, polygonArea } from './geometry/polygon'
import { distance } from './geometry/segment'
import { PLAN_VERSION, segmentShape } from './plan'
import type { Plan } from './plan'
import { parsePlan } from './planFormat'

function load(raw: unknown): Plan {
  const result = parsePlan(raw)
  if (!result.ok) throw new Error(result.error)
  return result.plan
}

/** Área (mm²) del contorno formado por todos los vértices, en orden. */
function areaMm2(plan: Plan): number {
  const k = plan.scale?.mmPerUnit ?? 1
  return polygonArea(plan.points) * k * k
}

/** Perímetro (mm) de todos los segmentos. */
function perimeterMm(plan: Plan): number {
  const shapes = plan.segments.map((s) => segmentShape(plan, s.id)).filter((s) => s !== undefined)
  return perimeter(shapes) * (plan.scale?.mmPerUnit ?? 1)
}

const lengthsMm = (plan: Plan) => plan.segments.map((s) => segmentLengthMm(plan, s.id))

describe('planos de referencia', () => {
  it('rectángulo de 4000 × 3000 mm (dibujado a 2 mm por unidad)', () => {
    const plan = load(rectangle)
    expect(areaMm2(plan)).toBe(4000 * 3000)
    expect(perimeterMm(plan)).toBe(2 * 4000 + 2 * 3000)
    expect(lengthsMm(plan)).toEqual([4000, 3000, 4000, 3000])
  })

  it('forma en L', () => {
    const plan = load(lShape)
    // 6000 × 2000 abajo + 2000 × 3000 en el brazo.
    expect(areaMm2(plan)).toBe(6000 * 2000 + 2000 * 3000)
    expect(perimeterMm(plan)).toBe(6000 + 2000 + 4000 + 3000 + 2000 + 5000)
    expect(lengthsMm(plan)).toEqual([6000, 2000, 4000, 3000, 2000, 5000])
  })

  it('rectángulo con una puerta y una ventana', () => {
    const plan = load(rectangleDoorWindow)
    expect(areaMm2(plan)).toBe(5000 * 4000)
    expect(perimeterMm(plan)).toBe(18_000)
    // Los lados sin medida se calculan con la escala.
    expect(lengthsMm(plan)).toEqual([5000, 4000, 5000, 4000])
    const [door, window] = plan.openings.map((o) => openingEnds(plan, o))
    // Centrada en 0,25 × 5000 = 1250, con 800 de ancho.
    expect(door?.map((p) => [p.x, p.y].map(Math.round))).toEqual([
      [850, 0],
      [1650, 0],
    ])
    expect(window && distance(...window)).toBe(1200)
  })

  it('copia del formato v3 con todos los elementos', () => {
    const plan = load(planV3)
    expect(areaMm2(plan)).toBe(3000 * 2000)
    expect(perimeterMm(plan)).toBe(10_000)
    expect(lengthsMm(plan)).toEqual([3000, 2000, 3000, 2000])
    expect(plan.circles[0]).toEqual({ id: 'c1', center: { x: 150, y: 100 }, radius: 50, measure: 500 })
    expect(plan.texts[0].text).toBe('Cocina')
    expect(plan.openings[0].width).toBe(900)
  })

  it('cargar la versión actual no cambia nada', () => {
    expect(load(planV3)).toEqual(planV3)
    expect(planV3.version).toBe(PLAN_VERSION)
  })
})

describe('migraciones', () => {
  it('un plano v1 (solo puntos y segmentos en mm) pasa a la versión actual sin perder datos', () => {
    const v1 = {
      version: 1,
      points: [
        { id: 'p1', x: 0, y: 0 },
        { id: 'p2', x: 4000, y: 0 },
        { id: 'p3', x: 4000, y: 3000 },
      ],
      segments: [
        { id: 's1', start: 'p1', end: 'p2', measure: 4000 },
        { id: 's2', start: 'p2', end: 'p3' },
      ],
    }
    const plan = load(v1)
    expect(plan.version).toBe(PLAN_VERSION)
    expect(plan.points).toEqual(v1.points)
    expect(plan.segments).toEqual(v1.segments)
    expect(plan).toMatchObject({ circles: [], openings: [], texts: [], scale: { segmentId: 's1', mmPerUnit: 1 } })
  })

  it('una versión mayor a la soportada se rechaza con un mensaje claro', () => {
    const result = parsePlan({ ...planV3, version: PLAN_VERSION + 1 })
    expect(result).toEqual({ ok: false, error: expect.stringContaining('versión más nueva') as unknown })
  })

  it('sin versión o con una versión desconocida no se carga', () => {
    expect(parsePlan({ ...planV3, version: undefined }).ok).toBe(false)
    expect(parsePlan({ ...planV3, version: 2 }).ok).toBe(false)
    expect(parsePlan({ ...planV3, version: 1.5 }).ok).toBe(false)
  })
})
