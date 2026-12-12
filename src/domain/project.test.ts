import { describe, expect, it } from 'vitest'
import planV3 from './__fixtures__/plan-v3.json'
import { PLAN_VERSION } from './plan'
import type { Plan } from './plan'
import { parsePlan } from './planFormat'
import { checkProjectFile, MAX_PROJECT_BYTES, parseProject, PROJECT_APP, serializeProject } from './project'

function base(): Plan {
  const result = parsePlan(planV3)
  if (!result.ok) throw new Error(result.error)
  return result.plan
}

/** Texto de un proyecto con el plano modificado a mano (para armar archivos inválidos). */
function project(plan: unknown, extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ app: PROJECT_APP, version: PLAN_VERSION, plan, ...extra })
}

describe('archivo de proyecto', () => {
  it('un proyecto válido se abre y se guarda sin diferencias (ida y vuelta)', () => {
    const plan = base()
    const text = serializeProject(plan)
    const opened = parseProject(text)
    expect(opened).toEqual({ ok: true, plan })
    expect(opened.ok && serializeProject(opened.plan)).toBe(text)
    expect(JSON.parse(text)).toMatchObject({ app: PROJECT_APP, version: PLAN_VERSION })
  })

  it('un plano de una versión anterior se migra al abrir', () => {
    const v1 = {
      version: 1,
      points: [
        { id: 'p1', x: 0, y: 0 },
        { id: 'p2', x: 1000, y: 0 },
      ],
      segments: [{ id: 's1', start: 'p1', end: 'p2' }],
    }
    const result = parseProject(JSON.stringify({ app: PROJECT_APP, version: 1, plan: v1 }))
    expect(result.ok && result.plan.version).toBe(PLAN_VERSION)
    expect(result.ok && result.plan.segments).toEqual(v1.segments)
  })

  const p = base()
  const invalid: Array<[string, string]> = [
    ['JSON roto', '{"app": "sketchplan", "version": 3, "plan": {'],
    ['tipo incorrecto', JSON.stringify(['no', 'es', 'un', 'proyecto'])],
    ['otra app', JSON.stringify({ app: 'otra', version: PLAN_VERSION, plan: p })],
    ['versión mayor a la soportada', project(p, { version: PLAN_VERSION + 1 })],
    // JSON no admite NaN ni Infinity: llegan como null o como un número gigante que se vuelve Infinity.
    ['coordenada NaN (null en JSON)', project({ ...p, points: [{ ...p.points[0], x: null }, ...p.points.slice(1)] })],
    ['coordenada infinita', project(p).replace('"x":0', '"x":1e999')],
    ['ids repetidos', project({ ...p, points: [...p.points, { ...p.points[0] }] })],
    ['referencia a un vértice inexistente', project({ ...p, segments: [{ id: 's9', start: 'p1', end: 'p99' }] })],
    ['tamaño mayor a 5 MB', ' '.repeat(MAX_PROJECT_BYTES + 1)],
  ]

  it.each(invalid)('se rechaza: %s', (_, text) => {
    const result = parseProject(text)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error.length).toBeGreaterThan(0)
  })

  it('la versión mayor se rechaza con un mensaje claro', () => {
    const result = parseProject(project(p, { version: PLAN_VERSION + 1 }))
    expect(!result.ok && result.error).toContain('versión más nueva')
  })

  it('revisa nombre, tipo y tamaño antes de leer', () => {
    expect(checkProjectFile({ name: 'casa.json', type: 'application/json', size: 100 })).toBeNull()
    expect(checkProjectFile({ name: 'casa.JSON', type: '', size: 100 })).toBeNull()
    expect(checkProjectFile({ name: 'casa.txt', type: 'text/plain', size: 100 })).toContain('.json')
    expect(checkProjectFile({ name: 'casa.json', type: 'image/png', size: 100 })).not.toBeNull()
    expect(checkProjectFile({ name: 'casa.json', type: 'application/json', size: 0 })).not.toBeNull()
    expect(checkProjectFile({ name: 'casa.json', type: 'application/json', size: MAX_PROJECT_BYTES + 1 })).toContain('5 MB')
  })
})
