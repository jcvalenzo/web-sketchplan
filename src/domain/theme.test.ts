import { describe, expect, it } from 'vitest'
import { initialTheme, parseTheme } from './theme'

describe('tema', () => {
  it('un tema guardado inválido o ausente queda sin elegir, sin lanzar errores', () => {
    for (const raw of [null, undefined, '', 'Dark', 'claro', 1, {}]) expect(parseTheme(raw)).toBeNull()
    expect(parseTheme('light')).toBe('light')
    expect(parseTheme('dark')).toBe('dark')
  })

  it('sin elección guardada sigue al sistema; con elección, la respeta', () => {
    expect(initialTheme(null, true)).toBe('light')
    expect(initialTheme(null, false)).toBe('dark')
    expect(initialTheme('dark', true)).toBe('dark')
    expect(initialTheme('light', false)).toBe('light')
  })
})
