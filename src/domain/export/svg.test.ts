// @vitest-environment jsdom
// jsdom solo para DOMParser (validar que la salida es XML bien formado); el código probado no usa el DOM.
import { describe, expect, it } from 'vitest'
import rectangleDoorWindow from '../__fixtures__/rectangle-door-window.json'
import type { Plan } from '../plan'
import { parsePlan } from '../planFormat'
import { PRINT_BACKGROUND, PRINT_COLORS } from './palette'
import { buildExportScene } from './scene'
import type { ExportScene } from './scene'
import { escapeXml, sceneToSvg } from './svg'

function sceneOf(plan: Plan, title = 'Plano'): ExportScene {
  const result = buildExportScene(plan, { title })
  if (!result.ok) throw new Error(result.error)
  return result.scene
}

function base(): Plan {
  const result = parsePlan(rectangleDoorWindow)
  if (!result.ok) throw new Error(result.error)
  return result.plan
}

const hostile = `<script>alert("x")</script> & 'b' <img src=x onerror=alert(1)>`

describe('sceneToSvg', () => {
  it('escapa los textos del usuario y no deja scripts ni atributos de eventos', () => {
    const plan: Plan = { ...base(), texts: [{ id: 't1', at: { x: 0, y: 0 }, text: hostile }] }
    const svg = sceneToSvg(sceneOf(plan, hostile))
    expect(svg).not.toMatch(/<script/i)
    expect(svg).not.toMatch(/<img/i)
    expect(svg).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &apos;b&apos;')
    // Al leerlo, el texto hostil queda como texto: ningún elemento script ni atributo de evento.
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    const elements = [...doc.getElementsByTagName('*')]
    expect(elements.some((el) => el.tagName.toLowerCase() === 'script')).toBe(false)
    expect(elements.some((el) => [...el.attributes].some((a) => a.name.toLowerCase().startsWith('on')))).toBe(false)
    expect([...doc.getElementsByTagName('text')].map((t) => t.textContent)).toContain(hostile)
  })

  it('escapeXml cubre &, <, >, comillas dobles y simples', () => {
    expect(escapeXml(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f')
  })

  it('es un SVG bien formado con un viewBox igual a la caja de la escena (con margen)', () => {
    const scene = sceneOf(base())
    const svg = sceneToSvg(scene)
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0)
    const root = doc.documentElement
    expect(root.tagName).toBe('svg')
    const b = scene.bounds
    expect(root.getAttribute('viewBox')).toBe(`${b.minX} ${b.minY} ${b.maxX - b.minX} ${b.maxY - b.minY}`)
    expect(root.getAttribute('width')).toBe(`${b.maxX - b.minX}mm`)
    // Muros, hoja y arco de la puerta, ventana, medidas y título.
    expect(doc.getElementsByTagName('line').length).toBeGreaterThanOrEqual(6)
    expect(doc.getElementsByTagName('path')).toHaveLength(1)
    expect(doc.getElementsByTagName('title')[0].textContent).toBe('Plano')
  })
})

describe('paleta de impresión', () => {
  it('todos los colores del SVG salen de la paleta de impresión, con fondo blanco', () => {
    const svg = sceneToSvg(sceneOf(base()))
    const allowed = new Set([PRINT_BACKGROUND, ...Object.values(PRINT_COLORS)])
    const used = [...svg.matchAll(/(?:fill|stroke)="(#[0-9a-f]{6})"/gi)].map((m) => m[1])
    expect(used.length).toBeGreaterThan(0)
    expect(used.every((c) => allowed.has(c))).toBe(true)
    expect(svg).toContain(`fill="${PRINT_BACKGROUND}"`)
    expect(PRINT_BACKGROUND).toBe('#ffffff')
    expect(PRINT_COLORS.walls).toBe('#000000')
    // Nada del tema de la app: ni variables CSS ni clases.
    expect(svg).not.toMatch(/var\(--|class=/)
  })
})
