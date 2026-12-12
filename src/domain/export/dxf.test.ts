import { describe, expect, it } from 'vitest'
import rectangle from '../__fixtures__/rectangle-4000x3000.json'
import { arcOf } from '../geometry/segment'
import type { Vec } from '../plan'
import { parsePlan } from '../planFormat'
import { DXF_LAYERS, dxfLayers, dxfText, sceneToDxfEntities, toDxfPoint } from './dxf'
import type { DxfEntity } from './dxf'
import { buildExportScene } from './scene'
import type { ExportScene } from './scene'

function rectangleScene(): ExportScene {
  const plan = parsePlan(rectangle)
  if (!plan.ok) throw new Error(plan.error)
  const scene = buildExportScene(plan.plan)
  if (!scene.ok) throw new Error(scene.error)
  return scene.scene
}

/** Escena mínima con un arco de cuerda (0,0)-(4000,0) y la flecha dada. */
function arcScene(sagitta: number): ExportScene {
  const arc = arcOf({ a: { x: 0, y: 0 }, b: { x: 4000, y: 0 }, sagitta })
  if (!arc) throw new Error('sin arco')
  return {
    title: 'Arco',
    hasScale: true,
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
    primitives: [{ kind: 'arc', layer: 'walls', ...arc }],
  }
}

/** Punto de un ARC DXF en un ángulo en grados. */
const at = (e: Extract<DxfEntity, { type: 'ARC' }>, deg: number): Vec => ({
  x: e.center.x + e.radius * Math.cos((deg * Math.PI) / 180),
  y: e.center.y + e.radius * Math.sin((deg * Math.PI) / 180),
})

function arcEntity(sagitta: number) {
  const [e] = sceneToDxfEntities(arcScene(sagitta))
  if (e.type !== 'ARC') throw new Error('se esperaba un ARC')
  return e
}

const close = (p: Vec, q: Vec) => {
  expect(p.x).toBeCloseTo(q.x, 6)
  expect(p.y).toBeCloseTo(q.y, 6)
}

describe('DXF', () => {
  it('un rectángulo genera 4 LINE en la capa MUROS', () => {
    const entities = sceneToDxfEntities(rectangleScene())
    expect(entities.filter((e) => e.type === 'LINE' && e.layer === 'MUROS')).toHaveLength(4)
    expect(entities.filter((e) => e.type === 'TEXT' && e.layer === 'MEDIDAS')).toHaveLength(4)
  })

  it('el eje y se invierte: y = 1000 en pantalla sale en y = −1000', () => {
    expect(toDxfPoint({ x: 250, y: 1000 })).toEqual({ x: 250, y: -1000 })
    const [first] = sceneToDxfEntities(rectangleScene())
    // El primer muro va de (0,0) a (4000,0); el segundo baja en pantalla y sube en negativo en DXF.
    expect(first).toEqual({ type: 'LINE', layer: 'MUROS', start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } })
    const second = sceneToDxfEntities(rectangleScene())[2]
    expect(second.type === 'LINE' && second.end).toEqual({ x: 4000, y: -3000 })
  })

  it('arco de cuerda 4000 y flecha 1000: radio 2500 y pasa por sus extremos y su punto medio', () => {
    const e = arcEntity(1000)
    expect(e.radius).toBeCloseTo(2500, 9)
    const sweep = (e.endDeg - e.startDeg + 360) % 360
    const ends = [at(e, e.startDeg), at(e, e.endDeg)].sort((p, q) => p.x - q.x)
    close(ends[0], { x: 0, y: 0 })
    close(ends[1], { x: 4000, y: 0 })
    // En pantalla el vértice está en y = +1000 (normal izquierda); en DXF, en y = −1000.
    close(at(e, e.startDeg + sweep / 2), { x: 2000, y: -1000 })
  })

  it('el lado de la flecha cambia el centro del arco, no el radio', () => {
    const up = arcEntity(1000)
    const down = arcEntity(-1000)
    expect(down.radius).toBeCloseTo(up.radius, 9)
    close(up.center, { x: 2000, y: 1500 })
    close(down.center, { x: 2000, y: -1500 })
    const sweep = (down.endDeg - down.startDeg + 360) % 360
    close(at(down, down.startDeg + sweep / 2), { x: 2000, y: 1000 })
  })

  it('los nombres de capa son ASCII en mayúsculas y los colores distintos', () => {
    const layers = Object.values(DXF_LAYERS)
    expect(layers.every((l) => /^[A-Z]+$/.test(l.name))).toBe(true)
    expect(new Set(layers.map((l) => l.color)).size).toBe(layers.length)
    expect(dxfLayers(rectangleScene()).map((l) => l.name)).toEqual(['MUROS', 'MEDIDAS'])
  })

  it('los textos quedan como texto: sin caracteres de control y sin códigos %%', () => {
    expect(dxfText('Baño\n90%%d')).toBe('Baño 90%%%%%%d')
    expect(dxfText('Ñuñoa á 90°')).toBe('Ñuñoa á 90°')
  })
})
