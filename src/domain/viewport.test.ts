import { describe, expect, it } from 'vitest'
import { MAX_ZOOM, MIN_ZOOM, contentView, fitBounds, panBy, pinch, screenToWorld, worldToScreen, zoomAt } from './viewport'
import type { Viewport } from './viewport'

const view: Viewport = { x: -1234.5, y: 678.9, zoom: 0.37 }

function expectClose(a: { x: number; y: number }, b: { x: number; y: number }) {
  expect(a.x).toBeCloseTo(b.x, 6)
  expect(a.y).toBeCloseTo(b.y, 6)
}

describe('viewport', () => {
  it('pantalla a mundo y mundo a pantalla son inversas', () => {
    for (const p of [
      { x: 0, y: 0 },
      { x: 4000, y: -250.5 },
      { x: -1e5, y: 3.25 },
    ]) {
      expectClose(screenToWorld(view, worldToScreen(view, p)), p)
      expectClose(worldToScreen(view, screenToWorld(view, p)), p)
    }
  })

  it('zoom en un punto deja ese punto del mundo bajo el mismo píxel', () => {
    const s = { x: 321, y: 123 }
    const before = screenToWorld(view, s)
    for (const factor of [1.7, 0.4]) {
      const next = zoomAt(view, s, factor)
      expect(next.zoom).toBeCloseTo(view.zoom * factor, 9)
      expectClose(screenToWorld(next, s), before)
    }
  })

  it('respeta los límites de zoom', () => {
    expect(zoomAt(view, { x: 0, y: 0 }, 1e9).zoom).toBe(MAX_ZOOM)
    expect(zoomAt(view, { x: 0, y: 0 }, 1e-9).zoom).toBe(MIN_ZOOM)
    expect(
      pinch(
        view,
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
        ],
        [
          { x: 0, y: 0 },
          { x: 1e9, y: 0 },
        ],
      ).zoom,
    ).toBe(MAX_ZOOM)
    expect(fitBounds({ minX: 0, minY: 0, maxX: 1e-6, maxY: 1e-6 }, { w: 800, h: 600 }).zoom).toBe(MAX_ZOOM)
  })

  it('desplazar mueve el mundo junto con el puntero', () => {
    const p = { x: 50, y: 60 }
    const s = worldToScreen(view, p)
    expectClose(worldToScreen(panBy(view, 30, -10), p), { x: s.x + 30, y: s.y - 10 })
  })

  it('el pellizco deja bajo el punto medio de los dedos el punto del mundo que tenía al empezar', () => {
    const from: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ]
    const to: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: 150, y: 220 },
      { x: 350, y: 220 },
    ]
    const next = pinch(view, from, to)
    expect(next.zoom).toBeCloseTo(view.zoom * 2, 9)
    expectClose(screenToWorld(next, { x: 250, y: 220 }), screenToWorld(view, { x: 150, y: 100 }))
  })

  it('ajustar a pantalla muestra toda la caja centrada', () => {
    const b = { minX: 0, minY: 0, maxX: 10_000, maxY: 5_000 }
    const size = { w: 1000, h: 800 }
    const v = fitBounds(b, size, 20)
    const topLeft = worldToScreen(v, { x: b.minX, y: b.minY })
    const bottomRight = worldToScreen(v, { x: b.maxX, y: b.maxY })
    expect(topLeft.x).toBeCloseTo(20, 6)
    expect(bottomRight.x).toBeCloseTo(980, 6)
    expect((topLeft.y + bottomRight.y) / 2).toBeCloseTo(400, 6)
  })

  it('ajustar a pantalla muestra el contenido con margen, y como mínimo la caja base', () => {
    const minimum = { minX: 0, minY: 0, maxX: 100, maxY: 70 }
    expect(contentView(null, minimum, 5)).toEqual(minimum)
    expect(contentView({ minX: 10, minY: 10, maxX: 20, maxY: 20 }, minimum, 5)).toEqual(minimum)
    expect(contentView({ minX: -50, minY: 10, maxX: 300, maxY: 20 }, minimum, 5)).toEqual({
      minX: -55,
      minY: 0,
      maxX: 305,
      maxY: 70,
    })
  })
})
