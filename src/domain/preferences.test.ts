import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES, parsePreferences, serializePreferences } from './preferences'

describe('preferencias', () => {
  it('valores inválidos o ausentes caen a los valores por defecto sin lanzar errores', () => {
    for (const raw of [
      null,
      undefined,
      '',
      '{',
      'null',
      '42',
      '"x"',
      '[]',
      '{}',
      '{"showGrid":"no"}',
      '{"showGrid":1}',
      '{"snap":"si"}',
      '{"snap":null}',
      7,
    ]) {
      expect(parsePreferences(raw)).toEqual(DEFAULT_PREFERENCES)
    }
  })

  it('lee lo que se guardó', () => {
    const prefs = { showGrid: false, snap: false }
    expect(parsePreferences(serializePreferences(prefs))).toEqual(prefs)
  })

  it('un campo inválido no afecta a los demás', () => {
    expect(parsePreferences('{"showGrid":false,"snap":"no"}')).toEqual({ showGrid: false, snap: true })
  })
})
