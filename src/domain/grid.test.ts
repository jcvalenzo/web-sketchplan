import { describe, expect, it } from 'vitest'
import { FIXED_GRID, MAX_MINOR_PX, MIN_MINOR_PX, gridLabel, gridStep, visibleGrid } from './grid'
import { MAX_ZOOM, MIN_ZOOM } from './viewport'

/** true si mm = m × 10^k con m en {1, 2, 5}. */
function inSeries(mm: number): boolean {
  const exp = Math.floor(Math.log10(mm) + 1e-9)
  const m = mm / 10 ** exp
  return [1, 2, 5, 10].some((v) => Math.abs(m - v) < 1e-6)
}

/** Zooms repartidos en escala logarítmica por todo el rango permitido. */
function zooms(): number[] {
  const out: number[] = []
  for (let i = 0; i <= 200; i++) out.push(MIN_ZOOM * (MAX_ZOOM / MIN_ZOOM) ** (i / 200))
  return out
}

describe('gridStep', () => {
  it('con escala, el paso es de la serie 1-2-5 y el menor queda entre 8 y 40 px en todo el rango de zoom', () => {
    for (const mmPerUnit of [0.37, 1, 10, 123.4]) {
      for (const zoom of zooms()) {
        const step = gridStep(zoom, mmPerUnit)
        expect(step.minorMm).toBeDefined()
        expect(inSeries(step.minorMm ?? 0)).toBe(true)
        const px = step.minor * zoom
        expect(px).toBeGreaterThanOrEqual(MIN_MINOR_PX - 1e-9)
        expect(px).toBeLessThanOrEqual(MAX_MINOR_PX + 1e-9)
        expect(step.minor * mmPerUnit).toBeCloseTo(step.minorMm ?? 0, 9)
      }
    }
  })

  it('el paso mayor es 5 o 10 veces el menor', () => {
    for (const zoom of zooms()) {
      const step = gridStep(zoom, 10)
      const ratio = step.major / step.minor
      expect([5, 10].some((r) => Math.abs(ratio - r) < 1e-9)).toBe(true)
      expect(inSeries(step.major * 10)).toBe(true)
    }
  })

  it('sin escala usa el paso fijo y no devuelve unidades reales', () => {
    for (const zoom of [MIN_ZOOM, 0.1, MAX_ZOOM]) {
      const step = gridStep(zoom, undefined)
      expect(step).toEqual(FIXED_GRID)
      expect(step.minorMm).toBeUndefined()
      expect(gridLabel(step, 'auto')).toBe('cuadro: sin escala')
    }
  })

  it('el texto muestra el paso menor en la unidad del plano', () => {
    expect(gridLabel({ minor: 10, major: 50, minorMm: 100 }, 'auto')).toBe('cuadro: 10 cm')
    expect(gridLabel({ minor: 10, major: 50, minorMm: 1000 }, 'auto')).toBe('cuadro: 1 m')
  })

  it('sin escala y con poco zoom omite primero las líneas menores y luego toda la cuadrícula', () => {
    expect(visibleGrid(FIXED_GRID, 0.1)).toEqual({ minor: 100, major: 500 })
    expect(visibleGrid(FIXED_GRID, 0.02)).toEqual({ minor: 500, major: 500 })
    expect(visibleGrid(FIXED_GRID, MIN_ZOOM)).toBeNull()
  })
})
