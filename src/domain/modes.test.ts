import { describe, expect, it } from 'vitest'
import { modeAllows } from './measureWalk'
import { DEFAULT_MODE, modeForKey, parseMode } from './modes'

describe('modos', () => {
  it('un modo guardado inválido o ausente cae al valor por defecto sin lanzar errores', () => {
    for (const raw of [null, undefined, '', 'dibujar', 'DRAW', '3D', 42, {}, []]) {
      expect(parseMode(raw)).toBe(DEFAULT_MODE)
    }
  })

  it('lee los modos disponibles guardados', () => {
    expect(parseMode('draw')).toBe('draw')
    expect(parseMode('measure')).toBe('measure')
    expect(parseMode('3d')).toBe('3d')
  })

  it('atajos 1, 2 y 3', () => {
    expect(modeForKey('1')).toBe('draw')
    expect(modeForKey('2')).toBe('measure')
    expect(modeForKey('3')).toBe('3d')
    expect(modeForKey('x')).toBeUndefined()
  })
})

describe('permisos en 3D', () => {
  it('en 3D solo se mira: no se mueve, dibuja, borra, mide ni selecciona', () => {
    for (const op of ['select', 'measure', 'move', 'draw', 'erase'] as const) expect(modeAllows('3d', op)).toBe(false)
  })
})
