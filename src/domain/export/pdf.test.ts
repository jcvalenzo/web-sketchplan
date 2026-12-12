import { describe, expect, it } from 'vitest'
import { FOOTER_MM, formatDate, layoutPdf, NO_SCALE_NOTE, pdfFooter, sheetMm, sheetSize, SHEET_MARGIN_MM } from './pdf'
import type { ExportScene } from './scene'

/** Escena con una caja de w × h mm (sin primitivas: el cálculo de la hoja solo mira la caja). */
const scene = (w: number, h: number, hasScale = true): ExportScene => ({
  title: 'Casa',
  hasScale,
  bounds: { minX: 0, minY: 0, maxX: w, maxY: h },
  primitives: [],
})

describe('hoja del PDF', () => {
  it('A4 apaisado mide 297 × 210 mm', () => {
    expect(sheetSize('A4', 'landscape')).toEqual({ w: 297, h: 210 })
    expect(sheetSize('A3', 'portrait')).toEqual({ w: 297, h: 420 })
  })

  it('a escala 1:50, un lado de 4000 mm ocupa 80 mm en la hoja', () => {
    expect(sheetMm(4000, 50)).toBe(80)
    const result = layoutPdf(scene(4000, 3000), 'A4', 50)
    expect(result.ok && result.layout.drawing.w).toBe(80)
    expect(result.ok && result.layout.drawing.h).toBe(60)
    expect(result.ok && result.layout.scaleText).toBe('1:50')
  })

  it('la orientación es automática según el dibujo', () => {
    const wide = layoutPdf(scene(8000, 3000), 'A4', 'fit')
    const tall = layoutPdf(scene(3000, 8000), 'A4', 'fit')
    expect(wide.ok && wide.layout.orientation).toBe('landscape')
    expect(tall.ok && tall.layout.orientation).toBe('portrait')
  })

  it('si no cabe a la escala elegida, devuelve un error con una sugerencia', () => {
    // 20 m × 10 m a 1:50 = 400 × 200 mm: no cabe en A4 apaisado (277 × 178 útiles).
    const result = layoutPdf(scene(20_000, 10_000), 'A4', 50)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toContain('no cabe en A4 a escala 1:50')
    expect(result.error).toContain('usa 1:100')
    expect(result.error).toContain('usa A3 a 1:50')
  })

  it('"Ajustar a la hoja" usa todo el espacio libre y lo informa', () => {
    const result = layoutPdf(scene(20_000, 10_000), 'A4', 'fit')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const freeW = 297 - 2 * SHEET_MARGIN_MM
    const freeH = 210 - 2 * SHEET_MARGIN_MM - FOOTER_MM
    expect(result.layout.drawing.w).toBeCloseTo(Math.min(freeW, (freeH * 20_000) / 10_000), 9)
    expect(result.layout.scaleText).toBe('ajustada a la hoja (aprox. 1:72)')
  })

  it('sin escala del plano, las escalas fijas se rechazan y "Ajustar a la hoja" funciona con una nota', () => {
    expect(layoutPdf(scene(4000, 3000, false), 'A4', 50).ok).toBe(false)
    const fit = layoutPdf(scene(4000, 3000, false), 'A4', 'fit')
    expect(fit.ok).toBe(true)
    if (!fit.ok) return
    expect(fit.layout.note).toBe(NO_SCALE_NOTE)
    expect(fit.layout.scaleText).toBe('sin escala')
  })

  it('opciones inválidas se rechazan', () => {
    expect(layoutPdf(scene(10, 10), 'Carta', 'fit').ok).toBe(false)
    expect(layoutPdf(scene(10, 10), 'A4', 75).ok).toBe(false)
    expect(layoutPdf(scene(10, 10), 'A4', Number.NaN).ok).toBe(false)
  })

  it('pie con título, fecha y escala', () => {
    const result = layoutPdf(scene(4000, 3000), 'A4', 100)
    if (!result.ok) throw new Error(result.error)
    expect(formatDate(new Date(2026, 11, 5))).toBe('05/12/2026')
    expect(pdfFooter('Casa Ñuñoa', new Date(2026, 11, 5), result.layout)).toBe('Casa Ñuñoa - 05/12/2026 - Escala: 1:100')
  })
})
