import { describe, expect, it } from 'vitest'
import { PNG_MAX_SIDE_PX } from './config'
import { pngSize } from './png'

const box = (w: number, h: number) => ({ minX: 0, minY: 0, maxX: w, maxY: h })

describe('pngSize', () => {
  it('1x es 1 px cada 10 mm; 2x y 4x multiplican', () => {
    expect(pngSize(box(5000, 4000), 1)).toEqual({ ok: true, width: 500, height: 400, reduced: false })
    expect(pngSize(box(5000, 4000), 4)).toEqual({ ok: true, width: 2000, height: 1600, reduced: false })
  })

  it('sobre 8192 px por lado se reduce manteniendo la proporción y lo informa', () => {
    // 100 m × 50 m a 4x serían 40000 × 20000 px.
    const result = pngSize(box(100_000, 50_000), 4)
    expect(result).toEqual({ ok: true, width: PNG_MAX_SIDE_PX, height: PNG_MAX_SIDE_PX / 2, reduced: true })
  })

  it('rechaza resoluciones y cajas no válidas', () => {
    expect(pngSize(box(100, 100), 3).ok).toBe(false)
    expect(pngSize(box(100, 100), Number.NaN).ok).toBe(false)
    expect(pngSize(box(0, 100), 1).ok).toBe(false)
    expect(pngSize(box(Number.POSITIVE_INFINITY, 100), 1).ok).toBe(false)
  })
})
