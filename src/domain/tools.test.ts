import { describe, expect, it } from 'vitest'
import { ALL_TOOLS, TOOL_HELP } from './tools'

describe('ayuda de herramientas', () => {
  it('cada herramienta tiene un texto de ayuda no vacío', () => {
    expect(ALL_TOOLS.length).toBeGreaterThan(0)
    for (const tool of ALL_TOOLS) {
      expect(TOOL_HELP[tool].trim().length).toBeGreaterThan(0)
    }
    // sin textos sobrantes para herramientas que no existen
    expect(Object.keys(TOOL_HELP).sort()).toEqual([...ALL_TOOLS].sort())
  })
})
