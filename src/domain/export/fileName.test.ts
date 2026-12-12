import { describe, expect, it } from 'vitest'
import { DEFAULT_FILE_NAME, safeFileName } from './fileName'

describe('safeFileName', () => {
  it('"Plano/casa:1?*" queda como un nombre seguro con la extensión correcta', () => {
    expect(safeFileName('Plano/casa:1?*', 'pdf')).toBe('Plano casa 1.pdf')
  })

  it('conserva tildes, ñ, números, puntos, guiones y guiones bajos', () => {
    expect(safeFileName('Casa Ñuñoa v1.2_final-b', 'svg')).toBe('Casa Ñuñoa v1.2_final-b.svg')
    expect(safeFileName('Sin título', 'dxf')).toBe('Sin título.dxf')
  })

  it('un nombre vacío o sin caracteres válidos cae al valor por defecto', () => {
    expect(safeFileName('', 'png')).toBe(`${DEFAULT_FILE_NAME}.png`)
    expect(safeFileName('  /\\:*?"<>|  ', 'png')).toBe(`${DEFAULT_FILE_NAME}.png`)
    expect(safeFileName(undefined, 'png')).toBe(`${DEFAULT_FILE_NAME}.png`)
    expect(safeFileName('...', 'png')).toBe(`${DEFAULT_FILE_NAME}.png`)
  })

  it('sin barras ni rutas, sin puntos al inicio y sin repetir la extensión', () => {
    expect(safeFileName('../../etc/passwd', 'svg')).toBe('etc passwd.svg')
    expect(safeFileName('plano.PDF', 'pdf')).toBe('plano.pdf')
    expect(safeFileName('plano.svg', 'pdf')).toBe('plano.svg.pdf')
  })

  it('limita el largo', () => {
    expect(safeFileName('a'.repeat(300), 'dxf')).toBe(`${'a'.repeat(100)}.dxf`)
  })
})
