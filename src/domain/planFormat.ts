// Formato guardado del plano: migraciones entre versiones y validación estricta de lo que se carga.
// TypeScript puro: sin React ni DOM. Escrito a mano, sin librerías de validación.
//
// Cargar = migrar hasta la versión actual y después validar. El resultado se arma campo por campo con
// solo lo conocido (lo demás se descarta), así nada inesperado del archivo llega al plano.
import { parseText } from './figures'
import { distance } from './geometry/segment'
import { isValidMeasure, PLAN_VERSION } from './plan'
import type { Circle, Opening, Plan, Point, Scale, Segment, TextLabel, Vec } from './plan'

export type ParsePlanResult = { ok: true; plan: Plan } | { ok: false; error: string }

type Data = Record<string, unknown>

/** Largo máximo de un id. */
const MAX_ID_LENGTH = 100

const isRecord = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v)
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/**
 * Una función por cada salto de versión: recibe los datos en la versión de la clave y devuelve la siguiente.
 * La versión 2 nunca se publicó: la 1 pasa directo a la 3.
 */
const MIGRATIONS: Record<number, (data: Data) => Data> = {
  // v1: solo puntos y segmentos, con coordenadas en mm. v3 agrega círculos, puertas y ventanas, textos y la
  // escala (coordenadas en unidades del lienzo). La escala sale del primer segmento medido, como al medir.
  1: (data) => {
    const migrated: Data = { ...data, version: 3, circles: [], openings: [], texts: [] }
    const scale = scaleFromV1(data)
    return scale ? { ...migrated, scale } : migrated
  },
  // v4 agrega `unlocked` (medida desbloqueada). Sin ese campo la medida está bloqueada, que es como funcionaban
  // todas las medidas en v3: solo cambia el número de versión.
  3: (data) => ({ ...data, version: 4 }),
}

function scaleFromV1(data: Data): Scale | undefined {
  if (!Array.isArray(data.points) || !Array.isArray(data.segments)) return undefined
  const points = new Map<unknown, unknown>(data.points.filter(isRecord).map((p) => [p.id, p]))
  for (const s of data.segments) {
    if (!isRecord(s) || typeof s.id !== 'string' || !isValidMeasure(s.measure)) continue
    const a = points.get(s.start)
    const b = points.get(s.end)
    if (!isRecord(a) || !isRecord(b)) continue
    const length = distance({ x: Number(a.x), y: Number(a.y) }, { x: Number(b.x), y: Number(b.y) })
    const mmPerUnit = s.measure / length
    if (isFiniteNumber(mmPerUnit) && mmPerUnit > 0) return { segmentId: s.id, mmPerUnit }
  }
  return undefined
}

/** Lleva los datos a la versión actual. Una versión mayor a la soportada se rechaza. */
export function migratePlan(raw: unknown): { ok: true; data: Data } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: 'El plano no tiene el formato esperado.' }
  let data = raw
  const version = data.version
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'El plano no tiene una versión válida.' }
  }
  if (version > PLAN_VERSION) {
    return {
      ok: false,
      error: `El plano es de una versión más nueva (${version}) que la que entiende esta app (${PLAN_VERSION}). Actualiza la app.`,
    }
  }
  while (data.version !== PLAN_VERSION) {
    const step = MIGRATIONS[Number(data.version)]
    if (!step) return { ok: false, error: `No se puede convertir un plano de la versión ${String(data.version)}.` }
    data = step(data)
  }
  return { ok: true, data }
}

/** Migra y valida un plano leído de un archivo o del navegador. Si algo no es válido, no devuelve plano. */
export function parsePlan(raw: unknown): ParsePlanResult {
  const migrated = migratePlan(raw)
  if (!migrated.ok) return migrated
  try {
    return { ok: true, plan: validatePlan(migrated.data) }
  } catch (e) {
    if (e instanceof PlanError) return { ok: false, error: `El plano no es válido: ${e.message}` }
    throw e
  }
}

class PlanError extends Error {}

function fail(message: string): never {
  throw new PlanError(message)
}

function list(data: Data, key: string): unknown[] {
  const v = data[key]
  return Array.isArray(v) ? v : fail(`falta la lista "${key}".`)
}

function record(v: unknown, what: string): Data {
  return isRecord(v) ? v : fail(`${what} no tiene el formato esperado.`)
}

function vec(v: unknown, what: string): Vec {
  const r = record(v, what)
  if (!isFiniteNumber(r.x) || !isFiniteNumber(r.y)) fail(`${what} tiene coordenadas que no son números finitos.`)
  return { x: r.x, y: r.y }
}

function optionalMeasure(v: unknown, what: string): { measure?: number } {
  if (v === undefined) return {}
  return isValidMeasure(v) ? { measure: v } : fail(`${what} tiene una medida fuera de rango.`)
}

function validatePlan(data: Data): Plan {
  const ids = new Set<string>()
  const id = (r: Data, what: string): string => {
    const v = r.id
    if (typeof v !== 'string' || !v || v.length > MAX_ID_LENGTH) fail(`${what} no tiene un id válido.`)
    if (ids.has(v)) fail(`el id "${v}" está repetido.`)
    ids.add(v)
    return v
  }

  const points: Point[] = list(data, 'points').map((raw, i) => {
    const r = record(raw, `el punto ${i + 1}`)
    return { id: id(r, `el punto ${i + 1}`), ...vec(r, `el punto ${i + 1}`) }
  })
  const pointIds = new Set(points.map((p) => p.id))

  const segments: Segment[] = list(data, 'segments').map((raw, i) => {
    const what = `el segmento ${i + 1}`
    const r = record(raw, what)
    const segmentId = id(r, what)
    const { start, end } = r
    if (typeof start !== 'string' || typeof end !== 'string' || !pointIds.has(start) || !pointIds.has(end)) {
      fail(`${what} usa un punto que no existe.`)
    }
    if (start === end) fail(`${what} empieza y termina en el mismo punto.`)
    const measure = optionalMeasure(r.measure, what)
    if (r.unlocked !== undefined && (r.unlocked !== true || measure.measure === undefined)) {
      fail(`${what} tiene un desbloqueo no válido.`)
    }
    return { id: segmentId, start, end, ...measure, ...(r.unlocked === true ? { unlocked: true as const } : {}) }
  })
  const segmentIds = new Set(segments.map((s) => s.id))

  const circles: Circle[] = list(data, 'circles').map((raw, i) => {
    const what = `el círculo ${i + 1}`
    const r = record(raw, what)
    const circleId = id(r, what)
    if (!isFiniteNumber(r.radius) || r.radius <= 0) fail(`${what} tiene un radio no válido.`)
    return { id: circleId, center: vec(r.center, what), radius: r.radius, ...optionalMeasure(r.measure, what) }
  })

  const openings: Opening[] = list(data, 'openings').map((raw, i) => {
    const what = `la puerta o ventana ${i + 1}`
    const r = record(raw, what)
    const openingId = id(r, what)
    if (r.kind !== 'door' && r.kind !== 'window') fail(`${what} no es puerta ni ventana.`)
    if (typeof r.segmentId !== 'string' || !segmentIds.has(r.segmentId)) fail(`${what} usa una línea que no existe.`)
    if (!isFiniteNumber(r.t) || r.t < 0 || r.t > 1) fail(`${what} tiene una posición fuera de la línea.`)
    if (!isValidMeasure(r.width)) fail(`${what} tiene un ancho fuera de rango.`)
    return { id: openingId, kind: r.kind, segmentId: r.segmentId, t: r.t, width: r.width }
  })

  const texts: TextLabel[] = list(data, 'texts').map((raw, i) => {
    const what = `el texto ${i + 1}`
    const r = record(raw, what)
    const textId = id(r, what)
    const parsed = parseText(r.text)
    if (!parsed.ok || parsed.text !== r.text) fail(`${what} no es un texto válido.`)
    return { id: textId, at: vec(r.at, what), text: parsed.text }
  })

  const plan: Plan = { version: PLAN_VERSION, points, segments, circles, openings, texts }
  if (data.scale === undefined) return plan
  const s = record(data.scale, 'la escala')
  if (typeof s.segmentId !== 'string' || !segmentIds.has(s.segmentId)) fail('la escala usa una línea que no existe.')
  if (!isFiniteNumber(s.mmPerUnit) || s.mmPerUnit <= 0) fail('la escala no es un número positivo.')
  return { ...plan, scale: { segmentId: s.segmentId, mmPerUnit: s.mmPerUnit } }
}
