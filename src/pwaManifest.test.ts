import { describe, expect, it } from 'vitest'
import { PWA_MANIFEST } from './pwaManifest'

describe('manifiesto PWA', () => {
  it('tiene nombre, idioma español, modo standalone y orientación libre', () => {
    expect(PWA_MANIFEST.name).toBe('SketchPlan')
    expect(PWA_MANIFEST.short_name).toBeTruthy()
    expect(PWA_MANIFEST.lang).toBe('es')
    expect(PWA_MANIFEST.display).toBe('standalone')
    expect(PWA_MANIFEST.orientation).toBe('any')
  })

  it('incluye íconos de 192 y 512 px (uno "maskable") y los archivos existen', () => {
    const icons = PWA_MANIFEST.icons ?? []
    const sizes = icons.map((i) => i.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect(icons.some((i) => i.purpose === 'maskable')).toBe(true)
    const files = Object.keys(import.meta.glob('../public/icons/*', { query: '?url' }))
    for (const icon of icons) expect(files).toContain(`../public/${icon.src}`)
  })
})
