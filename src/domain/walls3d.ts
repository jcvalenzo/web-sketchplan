// Vista 3D: muros del plano como prismas, en mm. TypeScript puro: sin React, DOM ni three.js.
// Planta en las coordenadas del plano (x a la derecha, y hacia abajo), pasadas a mm con la escala; z = altura.
//
// Aproximación: cada tramo recto es una caja de largo L + t (se extiende t/2 en cada extremo, centrada en la
// línea), así las esquinas a 90° quedan cerradas. En uniones a otros ángulos puede haber pequeños solapes o huecos.
import { arcOf, arcPoint, distance } from './geometry/segment'
import type { SegmentShape } from './geometry/segment'
import { segmentShape } from './plan'
import type { Plan, Vec } from './plan'
import { LENGTH_EPSILON } from './tolerances'

export const DEFAULT_WALL_THICKNESS_MM = 100
export const DEFAULT_WALL_HEIGHT_MM = 2400
export const MIN_WALL_THICKNESS_MM = 10
export const MAX_WALL_THICKNESS_MM = 1000
export const MIN_WALL_HEIGHT_MM = 500
export const MAX_WALL_HEIGHT_MM = 10_000
/** Tramos rectos con que se aproxima un segmento curvo. */
export const ARC_STEPS_3D = 16
/** Alto del vano de una puerta (encima queda el dintel hasta la altura del muro). */
export const DOOR_HEIGHT_MM = 2100
/** Antepecho y altura superior del vano de una ventana. */
export const WINDOW_SILL_MM = 900
export const WINDOW_HEAD_MM = 2100

export const WALL_SETTINGS_KEY = 'sketchplan.walls3d'

export interface WallSettings {
  thicknessMm: number
  heightMm: number
}

export const DEFAULT_WALL_SETTINGS: WallSettings = { thicknessMm: DEFAULT_WALL_THICKNESS_MM, heightMm: DEFAULT_WALL_HEIGHT_MM }

/** Caja de muro: rectángulo en planta (centro, largo a lo largo de `angle`, ancho = espesor) y rango de altura. */
export interface WallBox {
  center: Vec
  length: number
  thickness: number
  /** Ángulo del largo en planta, en radianes (atan2 con y hacia abajo). */
  angle: number
  bottom: number
  top: number
}

const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

/** Valida espesor y altura (número finito dentro de los límites). */
export function validateWallSettings(
  thicknessMm: unknown,
  heightMm: unknown,
): { ok: true; settings: WallSettings } | { ok: false; error: string } {
  if (!inRange(thicknessMm, MIN_WALL_THICKNESS_MM, MAX_WALL_THICKNESS_MM)) {
    return { ok: false, error: `El espesor debe estar entre ${MIN_WALL_THICKNESS_MM} y ${MAX_WALL_THICKNESS_MM} mm.` }
  }
  if (!inRange(heightMm, MIN_WALL_HEIGHT_MM, MAX_WALL_HEIGHT_MM)) {
    return { ok: false, error: `La altura debe estar entre ${MIN_WALL_HEIGHT_MM} y ${MAX_WALL_HEIGHT_MM} mm.` }
  }
  return { ok: true, settings: { thicknessMm, heightMm } }
}

/** Preferencia guardada (JSON). Ausente o inválida: los valores por defecto, sin lanzar errores. */
export function parseWallSettings(raw: unknown): WallSettings {
  try {
    const data: unknown = typeof raw === 'string' ? JSON.parse(raw) : undefined
    if (typeof data !== 'object' || data === null) return DEFAULT_WALL_SETTINGS
    const r = data as Record<string, unknown>
    const v = validateWallSettings(r.thicknessMm, r.heightMm)
    return v.ok ? v.settings : DEFAULT_WALL_SETTINGS
  } catch {
    return DEFAULT_WALL_SETTINGS
  }
}

/** Puntos de un segmento curvo aproximado con `steps` tramos (steps + 1 puntos, extremos exactos). Recto: sus dos extremos. */
export function approximateArc(shape: SegmentShape, steps = ARC_STEPS_3D): Vec[] {
  const arc = arcOf(shape)
  if (!arc || !Number.isInteger(steps) || steps < 1) return [shape.a, shape.b]
  // arcOf puede recorrer de b hacia a: se ordena para empezar en a.
  const first = arcPoint(arc, arc.startAngle)
  const fromA = distance(first, shape.a) <= distance(first, shape.b)
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const k = fromA ? i / steps : 1 - i / steps
    return arcPoint(arc, arc.startAngle + (arc.endAngle - arc.startAngle) * k)
  })
  points[0] = shape.a
  points[steps] = shape.b
  return points
}

/** Prisma de un tramo recto de muro, extendido t/2 en cada extremo, a toda la altura. */
export function wallPrism(a: Vec, b: Vec, s: WallSettings): WallBox {
  return piece(a, b, -s.thicknessMm / 2, distance(a, b) + s.thicknessMm / 2, 0, s.heightMm, s.thicknessMm)
}

/** Caja entre las posiciones u0 y u1 (mm desde `a` a lo largo del tramo) y entre las alturas z0 y z1. */
function piece(a: Vec, b: Vec, u0: number, u1: number, z0: number, z1: number, thickness: number): WallBox {
  const len = distance(a, b)
  const d = len > 0 ? { x: (b.x - a.x) / len, y: (b.y - a.y) / len } : { x: 1, y: 0 }
  const mid = (u0 + u1) / 2
  return {
    center: { x: a.x + d.x * mid, y: a.y + d.y * mid },
    length: u1 - u0,
    thickness,
    angle: Math.atan2(d.y, d.x),
    bottom: z0,
    top: z1,
  }
}

/**
 * Cajas de todos los muros del plano, en mm. Las puertas dejan un vano hasta DOOR_HEIGHT_MM con dintel encima;
 * las ventanas, un vano entre WINDOW_SILL_MM y WINDOW_HEAD_MM. Los segmentos curvos se aproximan con
 * ARC_STEPS_3D tramos (sin vanos). Sin escala se toma 1 mm por unidad del lienzo.
 */
export function buildWalls(plan: Plan, settings: WallSettings): { ok: true; boxes: WallBox[] } | { ok: false; error: string } {
  const valid = validateWallSettings(settings.thicknessMm, settings.heightMm)
  if (!valid.ok) return valid
  const s = valid.settings
  const k = plan.scale?.mmPerUnit ?? 1
  const mm = (p: Vec): Vec => ({ x: p.x * k, y: p.y * k })
  const boxes: WallBox[] = []

  for (const seg of plan.segments) {
    const shape = segmentShape(plan, seg.id)
    if (!shape) continue
    const a = mm(shape.a)
    const b = mm(shape.b)
    const len = distance(a, b)
    if (len < LENGTH_EPSILON) continue
    if (arcOf(shape)) {
      const pts = approximateArc({ a, b, sagitta: (shape.sagitta ?? 0) * k })
      for (let i = 0; i < pts.length - 1; i++) boxes.push(wallPrism(pts[i], pts[i + 1], s))
      continue
    }

    // Vanos a lo largo del tramo, ordenados y recortados al segmento.
    const gaps = plan.openings
      .filter((o) => o.segmentId === seg.id)
      .map((o) => {
        const c = o.t * len
        return { u0: Math.max(0, c - o.width / 2), u1: Math.min(len, c + o.width / 2), kind: o.kind }
      })
      .filter((g) => g.u1 > g.u0)
      .sort((p, q) => p.u0 - q.u0)

    // shortcut: vanos superpuestos no se fusionan (sus cajas se pisan); fusionar si llega a pasar en planos reales.
    let u = -s.thicknessMm / 2
    for (const g of gaps) {
      if (g.u0 > u) boxes.push(piece(a, b, u, g.u0, 0, s.heightMm, s.thicknessMm))
      const head = g.kind === 'door' ? DOOR_HEIGHT_MM : WINDOW_HEAD_MM
      if (g.kind === 'window') boxes.push(piece(a, b, g.u0, g.u1, 0, Math.min(WINDOW_SILL_MM, s.heightMm), s.thicknessMm))
      if (head < s.heightMm) boxes.push(piece(a, b, g.u0, g.u1, head, s.heightMm, s.thicknessMm))
      u = Math.max(u, g.u1)
    }
    const end = len + s.thicknessMm / 2
    if (end > u) boxes.push(piece(a, b, u, end, 0, s.heightMm, s.thicknessMm))
  }
  return { ok: true, boxes }
}

/** true si el punto de planta `p` está dentro (con tolerancia) del rectángulo de la caja. */
export function boxContains(box: WallBox, p: Vec, tolerance = 1e-6): boolean {
  const dx = p.x - box.center.x
  const dy = p.y - box.center.y
  const along = dx * Math.cos(box.angle) + dy * Math.sin(box.angle)
  const across = -dx * Math.sin(box.angle) + dy * Math.cos(box.angle)
  return Math.abs(along) <= box.length / 2 + tolerance && Math.abs(across) <= box.thickness / 2 + tolerance
}
