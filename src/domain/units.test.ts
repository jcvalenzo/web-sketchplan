import { describe, expect, it } from 'vitest'
import { formatMeasure, parseMeasure } from './units'

describe('formatMeasure', () => {
  it.each([
    [850, '85 cm'],
    [1000, '1 m'],
    [2350, '2,35 m'],
    [999, '99,9 cm'],
  ])('automático: %d mm se muestra como "%s"', (mm, text) => {
    expect(formatMeasure(mm)).toBe(text)
  })

  it('forzar cm muestra 2350 mm como "235 cm"', () => {
    expect(formatMeasure(2350, 'cm')).toBe('235 cm')
  })

  it('forzar m muestra 850 mm como "0,85 m"', () => {
    expect(formatMeasure(850, 'm')).toBe('0,85 m')
  })
})

describe('parseMeasure', () => {
  it('acepta coma decimal', () => {
    expect(parseMeasure('2,35', 'm')).toEqual({ ok: true, mm: 2350 })
  })

  it.each(['0', '-2', 'NaN', 'abc', '1e3', '200', '', '<script>'])('rechaza "%s" en metros', (text) => {
    expect(parseMeasure(text, 'm').ok).toBe(false)
  })

  it('rechaza tipos que no son texto y unidades desconocidas', () => {
    expect(parseMeasure(5, 'm').ok).toBe(false)
    expect(parseMeasure('5', 'km').ok).toBe(false)
  })
})
