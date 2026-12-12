import { describe, expect, it } from 'vitest'
import { FIXED_GRID, gridStep, snapStep } from './grid'
import { dragDelta, snapPoint, snapToGridOrVertex } from './snap'
import type { SnapOptions } from './snap'
import type { Tool } from './tools'

const base: SnapOptions = { enabled: true, tool: 'line', step: 10, vertices: [], capture: 3 }

describe('snapPoint', () => {
  it('un punto cerca de una intersección se ajusta a ella', () => {
    expect(snapPoint({ x: 21, y: 38.5 }, base)).toEqual({ x: 20, y: 40 })
    expect(snapPoint({ x: -9.2, y: 0.4 }, base)).toEqual({ x: -10, y: 0 })
  })

  it('a medio camino va a la intersección más cercana', () => {
    expect(snapPoint({ x: 14.9, y: 15.1 }, base)).toEqual({ x: 10, y: 20 })
    expect(snapPoint({ x: 26, y: 24 }, base)).toEqual({ x: 30, y: 20 })
  })

  it('un vértice dentro de la distancia de captura tiene prioridad sobre la cuadrícula', () => {
    const vertices = [
      { x: 22.5, y: 41.5 },
      { x: 100, y: 100 },
    ]
    expect(snapPoint({ x: 21, y: 40 }, { ...base, vertices })).toEqual({ x: 22.5, y: 41.5 })
    // fuera de la captura, vuelve a la cuadrícula
    expect(snapPoint({ x: 18, y: 38 }, { ...base, vertices })).toEqual({ x: 20, y: 40 })
  })

  it('con varios vértices dentro de la captura elige el más cercano', () => {
    const vertices = [
      { x: 2, y: 0 },
      { x: 0, y: 1 },
    ]
    expect(snapPoint({ x: 0, y: 0 }, { ...base, vertices })).toEqual({ x: 0, y: 1 })
  })

  it('con el ajuste desactivado el punto no cambia (misma geometría que antes)', () => {
    const p = { x: 21.37, y: 38.51 }
    expect(snapPoint(p, { ...base, enabled: false, vertices: [{ x: 21, y: 38 }] })).toEqual(p)
  })

  it('el trazo libre no se ajusta aunque el ajuste esté activo', () => {
    const p = { x: 21.37, y: 38.51 }
    expect(snapPoint(p, { ...base, tool: 'freehand', vertices: [{ x: 21, y: 38 }] })).toEqual(p)
  })

  it('se aplica a línea, rectángulo, círculo, puerta, ventana y texto', () => {
    const tools: Tool[] = ['line', 'rect', 'circle', 'door', 'window', 'text']
    for (const tool of tools) expect(snapPoint({ x: 21, y: 38 }, { ...base, tool })).toEqual({ x: 20, y: 40 })
  })
})

describe('snapStep', () => {
  it('usa el cuadro menor visible', () => {
    const step = gridStep(0.5, 10)
    expect(snapStep(step, 0.5)).toBe(step.minor)
    // sin escala y poco zoom las menores no se dibujan: se ajusta a las mayores
    expect(snapStep(FIXED_GRID, 0.02)).toBe(FIXED_GRID.major)
  })
})

describe('snapToGridOrVertex', () => {
  it('ajusta sin mirar la herramienta (se usa al mover vértices)', () => {
    expect(snapToGridOrVertex({ x: 21, y: 38 }, { step: 10, vertices: [], capture: 3 })).toEqual({ x: 20, y: 40 })
    expect(snapToGridOrVertex({ x: 21, y: 38 }, { step: 10, vertices: [{ x: 22, y: 37 }], capture: 3 })).toEqual({ x: 22, y: 37 })
  })
})

describe('dragDelta', () => {
  it('sin ajuste, el desplazamiento es el del puntero', () => {
    expect(dragDelta({ x: 3, y: 4 }, { x: 12.5, y: -1 }, null)).toEqual({ x: 12.5, y: -1 })
  })

  it('con ajuste, el ancla termina en la cuadrícula o en un vértice', () => {
    const snap = { step: 10, vertices: [{ x: 50, y: 50 }], capture: 3 }
    expect(dragDelta({ x: 3, y: 4 }, { x: 12.5, y: -1 }, snap)).toEqual({ x: 17, y: -4 })
    expect(dragDelta({ x: 0, y: 0 }, { x: 49, y: 51 }, snap)).toEqual({ x: 50, y: 50 })
  })
})
