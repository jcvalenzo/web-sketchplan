import { describe, expect, it } from 'vitest'
import { MIN_LABEL_WIDTH, labelCenter, labelSize } from './labels'

describe('labelSize', () => {
  it('crece con el largo del texto y nunca es menor que el mínimo', () => {
    const short = labelSize('1', 14)
    const medium = labelSize('≈ 2,5 m', 14)
    const long = labelSize('≈ 12,35 m', 14)
    expect(short?.w).toBe(MIN_LABEL_WIDTH)
    expect(medium?.w ?? 0).toBeGreaterThan(short?.w ?? 0)
    expect(long?.w ?? 0).toBeGreaterThan(medium?.w ?? 0)
    expect(long?.h).toBe(medium?.h)
  })

  it('un texto vacío no genera etiqueta', () => {
    expect(labelSize('', 14)).toBeNull()
    expect(labelSize('   ', 14)).toBeNull()
  })
})

describe('labelCenter', () => {
  const size = { w: 60, h: 20 }

  it('en un segmento horizontal va arriba, sin tapar la línea', () => {
    const c = labelCenter({ x: 0, y: 0 }, { x: 100, y: 0 }, size, 4)
    expect(c.x).toBeCloseTo(50)
    expect(c.y).toBeCloseTo(-14)
    // mismo resultado con el segmento al revés
    const r = labelCenter({ x: 100, y: 0 }, { x: 0, y: 0 }, size, 4)
    expect(r.y).toBeCloseTo(-14)
  })

  it('en un segmento vertical va a la izquierda, a medio ancho de distancia', () => {
    const c = labelCenter({ x: 0, y: 0 }, { x: 0, y: 100 }, size, 4)
    expect(c.x).toBeCloseTo(-34)
    expect(c.y).toBeCloseTo(50)
  })
})
