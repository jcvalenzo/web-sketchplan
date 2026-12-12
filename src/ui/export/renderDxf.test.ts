import { describe, expect, it } from 'vitest'
import rectangle from '../../domain/__fixtures__/rectangle-4000x3000.json'
import { buildExportScene } from '../../domain/export/scene'
import type { ExportScene } from '../../domain/export/scene'
import type { Plan } from '../../domain/plan'
import { parsePlan } from '../../domain/planFormat'
import { renderDxf } from './renderDxf'

function sceneOf(edit: (plan: Plan) => Plan = (p) => p): ExportScene {
  const plan = parsePlan(rectangle)
  if (!plan.ok) throw new Error(plan.error)
  const scene = buildExportScene(edit(plan.plan))
  if (!scene.ok) throw new Error(scene.error)
  return scene.scene
}

/** Pares (código, valor) del DXF, sin espacios de relleno. */
function pairs(dxf: string): Array<[string, string]> {
  const lines = dxf.split(/\r?\n/)
  const out: Array<[string, string]> = []
  for (let i = 0; i + 1 < lines.length; i += 2) out.push([lines[i].trim(), lines[i + 1].trim()])
  return out
}

/** Entidades de la sección ENTITIES con su capa (código 8). */
function entities(dxf: string): Array<{ type: string; layer: string }> {
  const p = pairs(dxf)
  const start = p.findIndex(([c, v], i) => c === '2' && v === 'ENTITIES' && p[i - 1][1] === 'SECTION')
  const out: Array<{ type: string; layer: string }> = []
  for (let i = start + 1; i < p.length && p[i][1] !== 'ENDSEC'; i++) {
    if (p[i][0] !== '0') continue
    const layer = p.slice(i + 1).find(([c]) => c === '8')?.[1] ?? ''
    out.push({ type: p[i][1], layer })
  }
  return out
}

/** Valor de una variable del encabezado (el par que sigue a su nombre). */
function header(dxf: string, name: string): string | undefined {
  const p = pairs(dxf)
  const i = p.findIndex(([c, v]) => c === '9' && v === name)
  return i < 0 ? undefined : p[i + 1][1]
}

describe('renderDxf', () => {
  it('un rectángulo da 4 LINE en MUROS; un círculo, 1 CIRCLE', async () => {
    const dxf = await renderDxf(sceneOf((p) => ({ ...p, circles: [{ id: 'c1', center: { x: 1000, y: 750 }, radius: 200 }] })))
    const list = entities(dxf)
    expect(list.filter((e) => e.type === 'LINE' && e.layer === 'MUROS')).toHaveLength(4)
    expect(list.filter((e) => e.type === 'CIRCLE')).toHaveLength(1)
    expect(list.some((e) => e.type === 'DIMENSION')).toBe(false)
  })

  it('encabezado en mm, formato AC1021 (UTF-8) y marcador de fin de archivo', async () => {
    const dxf = await renderDxf(sceneOf())
    expect(header(dxf, '$INSUNITS')).toBe('4')
    expect(header(dxf, '$ACADVER')).toBe('AC1021')
    expect(header(dxf, '$MEASUREMENT')).toBe('1')
    const p = pairs(dxf)
    expect(p[p.length - 1]).toEqual(['0', 'EOF'])
  })

  it('las capas existen con sus nombres y los textos conservan acentos y ñ', async () => {
    const dxf = await renderDxf(sceneOf((p) => ({ ...p, texts: [{ id: 't1', at: { x: 0, y: 0 }, text: 'Baño Ñuñoa 90°' }] })))
    const p = pairs(dxf)
    // Cada registro LAYER lleva su nombre en el primer código 2 que le sigue.
    const names = p.flatMap(([c, v], i) => (c === '0' && v === 'LAYER' ? [p.slice(i + 1).find(([k]) => k === '2')?.[1]] : []))
    expect(names).toEqual(expect.arrayContaining(['MUROS', 'MEDIDAS', 'TEXTOS']))
    expect(p).toContainEqual(['1', 'Baño Ñuñoa 90°'])
  })
})
