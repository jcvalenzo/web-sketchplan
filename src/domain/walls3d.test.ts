import { describe, expect, it } from 'vitest'
import rectangleDoorWindow from './__fixtures__/rectangle-door-window.json'
import { addPolyline, createEmptyPlan } from './plan'
import type { Plan, Vec } from './plan'
import { parsePlan } from './planFormat'
import {
  approximateArc,
  ARC_STEPS_3D,
  boxContains,
  buildWalls,
  DEFAULT_WALL_SETTINGS,
  DOOR_HEIGHT_MM,
  parseWallSettings,
  validateWallSettings,
  wallPrism,
  WINDOW_HEAD_MM,
  WINDOW_SILL_MM,
} from './walls3d'
import type { WallBox } from './walls3d'

const settings = { thicknessMm: 100, heightMm: 2400 }
function boxes(plan: Plan): WallBox[] {
  const r = buildWalls(plan, settings)
  if (!r.ok) throw new Error(r.error)
  return r.boxes
}

describe('geometría de muros 3D', () => {
  it('un segmento de (0,0) a (4000,0) con 100 mm de espesor da un prisma de 4100 × 100 centrado en la línea', () => {
    const box = wallPrism({ x: 0, y: 0 }, { x: 4000, y: 0 }, settings)
    expect(box.length).toBe(4100)
    expect(box.thickness).toBe(100)
    expect(box.center).toEqual({ x: 2000, y: 0 })
    expect(box.angle).toBe(0)
    expect([box.bottom, box.top]).toEqual([0, 2400])
  })

  it('los cuatro muros de un rectángulo cerrado no dejan huecos en las esquinas', () => {
    const corners: Vec[] = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 3000 },
      { x: 0, y: 3000 },
    ]
    const walls = boxes(addPolyline(createEmptyPlan(), corners, true))
    expect(walls).toHaveLength(4)
    // Cada punto del cuadrado t × t alrededor de cada esquina está dentro de algún muro.
    const half = settings.thicknessMm / 2
    for (const c of corners) {
      for (let i = 0; i <= 4; i++) {
        for (let j = 0; j <= 4; j++) {
          const p = { x: c.x - half + (i * 2 * half) / 4, y: c.y - half + (j * 2 * half) / 4 }
          expect(walls.some((w) => boxContains(w, p, 1e-6))).toBe(true)
        }
      }
    }
  })

  it.each([
    [0, 2400],
    [-100, 2400],
    [5000, 2400],
    [Number.NaN, 2400],
    [100, 0],
    [100, -1],
    [100, 50_000],
    [100, Number.POSITIVE_INFINITY],
  ])('espesor %s y altura %s se rechazan', (t, h) => {
    expect(validateWallSettings(t, h).ok).toBe(false)
    expect(buildWalls(createEmptyPlan(), { thicknessMm: t, heightMm: h }).ok).toBe(false)
  })

  it('un segmento curvo se aproxima con el número de tramos definido y conserva sus extremos', () => {
    const shape = { a: { x: 0, y: 0 }, b: { x: 4000, y: 0 }, sagitta: 1000 }
    const pts = approximateArc(shape)
    expect(pts).toHaveLength(ARC_STEPS_3D + 1)
    expect(pts[0]).toEqual(shape.a)
    expect(pts[ARC_STEPS_3D]).toEqual(shape.b)
    // El punto del medio es el vértice del arco (flecha hacia la normal izquierda).
    expect(pts[ARC_STEPS_3D / 2].x).toBeCloseTo(2000, 6)
    expect(pts[ARC_STEPS_3D / 2].y).toBeCloseTo(1000, 6)
    // Recto: solo sus extremos.
    expect(approximateArc({ a: shape.a, b: shape.b })).toEqual([shape.a, shape.b])
  })

  it('puertas y ventanas dejan vanos con dintel y antepecho', () => {
    const r = parsePlan(rectangleDoorWindow)
    if (!r.ok) throw new Error(r.error)
    const walls = boxes(r.plan)
    expect(walls.some((w) => w.bottom === DOOR_HEIGHT_MM && w.top === 2400)).toBe(true)
    expect(walls.some((w) => w.bottom === 0 && w.top === WINDOW_SILL_MM)).toBe(true)
    expect(walls.some((w) => w.bottom === WINDOW_HEAD_MM && w.top === 2400)).toBe(true)
  })

  it('la preferencia guardada inválida o ausente cae a los valores por defecto sin lanzar errores', () => {
    for (const raw of [
      null,
      undefined,
      '',
      '{',
      'null',
      '[]',
      '{"thicknessMm":"100","heightMm":2400}',
      '{"thicknessMm":0,"heightMm":2400}',
      5,
    ]) {
      expect(parseWallSettings(raw)).toEqual(DEFAULT_WALL_SETTINGS)
    }
    expect(parseWallSettings('{"thicknessMm":150,"heightMm":2600}')).toEqual({ thicknessMm: 150, heightMm: 2600 })
  })
})
