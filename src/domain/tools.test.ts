import { describe, expect, it } from 'vitest'
import { ALL_TOOLS, TOOL_INFO, picksElements, snapsToGrid, toolForKey } from './tools'

describe('herramientas', () => {
  it('cada herramienta tiene un texto de ayuda no vacío', () => {
    expect(ALL_TOOLS.length).toBeGreaterThan(0)
    for (const tool of ALL_TOOLS) {
      expect(TOOL_INFO[tool].help.trim().length).toBeGreaterThan(0)
    }
    // sin datos sobrantes para herramientas que no existen
    expect(Object.keys(TOOL_INFO).sort()).toEqual([...ALL_TOOLS].sort())
  })

  it('cada herramienta tiene nombre y un atajo propio de una letra', () => {
    const keys = ALL_TOOLS.map((t) => TOOL_INFO[t].key)
    expect(new Set(keys).size).toBe(keys.length)
    for (const tool of ALL_TOOLS) {
      expect(TOOL_INFO[tool].label.trim()).not.toBe('')
      expect(TOOL_INFO[tool].key).toMatch(/^[A-Z]$/)
      expect(toolForKey(TOOL_INFO[tool].key.toLowerCase())).toBe(tool)
    }
    expect(toolForKey('?')).toBeUndefined()
  })

  it('el trazo libre no se ajusta; las de dibujo no eligen elementos', () => {
    expect(snapsToGrid('freehand')).toBe(false)
    expect(snapsToGrid('line')).toBe(true)
    expect(picksElements('select')).toBe(true)
    expect(picksElements('line')).toBe(false)
  })
})
