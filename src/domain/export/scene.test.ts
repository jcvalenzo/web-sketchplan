import { describe, expect, it } from 'vitest'
import rectangleDoorWindow from '../__fixtures__/rectangle-door-window.json'
import rectangle from '../__fixtures__/rectangle-4000x3000.json'
import { createEmptyPlan } from '../plan'
import type { Plan } from '../plan'
import { parsePlan } from '../planFormat'
import { EXPORT_MARGIN_MM } from './config'
import { buildExportScene, EMPTY_PLAN_ERROR } from './scene'
import type { ExportScene, ScenePrimitive } from './scene'

function load(raw: unknown): Plan {
  const result = parsePlan(raw)
  if (!result.ok) throw new Error(result.error)
  return result.plan
}

function scene(plan: Plan, options = {}): ExportScene {
  const result = buildExportScene(plan, options)
  if (!result.ok) throw new Error(result.error)
  return result.scene
}

const on = (s: ExportScene, layer: ScenePrimitive['layer'], kind?: ScenePrimitive['kind']) =>
  s.primitives.filter((p) => p.layer === layer && (!kind || p.kind === kind))

describe('buildExportScene', () => {
  it('un rectángulo de 4000 × 3000 mm da 4 líneas de muro y 4 medidas, en mm', () => {
    // El plano está dibujado a 2 mm por unidad: la escena sale en mm reales.
    const s = scene(load(rectangle))
    const walls = on(s, 'walls', 'line')
    expect(walls).toHaveLength(4)
    expect(walls[0]).toEqual({ kind: 'line', layer: 'walls', a: { x: 0, y: 0 }, b: { x: 4000, y: 0 } })
    const measures = on(s, 'measures', 'text').map((p) => (p.kind === 'text' ? p.text : ''))
    expect(measures).toEqual(['4 m', '3 m', '4 m', '3 m'])
    expect(s.hasScale).toBe(true)
  })

  it('sin medidas activas no hay textos de medida', () => {
    expect(on(scene(load(rectangle), { includeMeasures: false }), 'measures')).toHaveLength(0)
  })

  it('un plano vacío no se exporta', () => {
    expect(buildExportScene(createEmptyPlan())).toEqual({ ok: false, error: EMPTY_PLAN_ERROR })
  })

  it('los largos estimados usan "~" en lugar de "≈"', () => {
    const texts = on(scene(load(rectangleDoorWindow)), 'measures').map((p) => (p.kind === 'text' ? p.text : ''))
    expect(texts).toContain('~ 5 m')
    expect(texts.join(' ')).not.toContain('≈')
  })

  it('puerta con hoja y arco de apertura; ventana como dos líneas paralelas al muro', () => {
    const s = scene(load(rectangleDoorWindow))
    const door = on(s, 'doors')
    expect(door.map((p) => p.kind)).toEqual(['line', 'arc'])
    const arc = door[1]
    if (arc.kind !== 'arc') throw new Error('se esperaba un arco')
    // Bisagra en el inicio del vano (850, 0), radio = ancho de la puerta, un cuarto de vuelta.
    expect(arc.center.x).toBeCloseTo(850, 6)
    expect(arc.radius).toBeCloseTo(800, 6)
    expect(arc.endAngle - arc.startAngle).toBeCloseTo(Math.PI / 2, 9)
    // La ventana está en el muro vertical x = 5000: sus líneas van a 60 mm de cada lado.
    const windows = on(s, 'windows', 'line').map((p) => (p.kind === 'line' ? Math.round(p.a.x) : 0))
    expect(windows.sort()).toEqual([4940, 5060])
  })

  it('la caja contiene todo el dibujo con su margen', () => {
    const s = scene(load(rectangle), { includeMeasures: false })
    expect(s.bounds).toEqual({
      minX: -EXPORT_MARGIN_MM,
      minY: -EXPORT_MARGIN_MM,
      maxX: 4000 + EXPORT_MARGIN_MM,
      maxY: 3000 + EXPORT_MARGIN_MM,
    })
  })

  it('cuadrícula solo si se pide; textos de usuario y título como texto', () => {
    const plan = load(rectangle)
    expect(on(scene(plan), 'grid')).toHaveLength(0)
    expect(on(scene(plan, { includeGrid: true }), 'grid').length).toBeGreaterThan(0)
    const withText: Plan = { ...plan, texts: [{ id: 't1', at: { x: 10, y: 10 }, text: 'Baño ≈ 2 m' }] }
    const s = scene(withText, { title: 'Casa Ñuñoa' })
    expect(on(s, 'texts')).toEqual([
      { kind: 'text', layer: 'texts', at: { x: 20, y: 20 }, align: 'start', text: 'Baño ~ 2 m', height: 150 },
    ])
    expect(s.title).toBe('Casa Ñuñoa')
  })

  it('opciones inválidas toman el valor por defecto', () => {
    const s = scene(load(rectangle), { title: '   ', includeMeasures: 'no' as unknown as boolean })
    expect(s.title).toBe('Sin título')
    expect(on(s, 'measures')).toHaveLength(4)
  })
})
