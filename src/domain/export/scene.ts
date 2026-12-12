// Escena de exportación: primitivas neutras en milímetros, calculadas desde el modelo del plano (no desde la
// pantalla). SVG, PNG, PDF y DXF salen de esta misma escena. TypeScript puro: sin React ni DOM.
//
// Coordenadas como en la pantalla: x a la derecha, y hacia abajo (el DXF invierte el eje y al escribir).
// Los ángulos de los arcos se miden igual que en geometry/segment.ts y crecen de startAngle a endAngle.
import { openingEnds, parseText } from '../figures'
import { arcOf, arcPoint, distance, segmentBounds } from '../geometry/segment'
import type { Arc, Box, SegmentShape } from '../geometry/segment'
import { labelCenter, labelSize } from '../labels'
import { segmentShape } from '../plan'
import type { Plan, Vec } from '../plan'
import { circleLabel, segmentLabel } from '../scale'
import { isDisplayUnit } from '../units'
import type { DisplayUnit } from '../units'
import { ARC_BOUNDS_STEPS, EXPORT_GRID_MM, EXPORT_MARGIN_MM, EXPORT_TEXT_HEIGHT_MM, WINDOW_OFFSET_MM } from './config'

/** Capa lógica de cada primitiva. Cada formato decide cómo mostrarla (color, nombre de capa). */
export type ExportLayer = 'walls' | 'doors' | 'windows' | 'measures' | 'texts' | 'rooms' | 'grid'

export type ScenePrimitive =
  | { kind: 'line'; layer: ExportLayer; a: Vec; b: Vec }
  | ({ kind: 'arc'; layer: ExportLayer } & Arc)
  | { kind: 'circle'; layer: ExportLayer; center: Vec; radius: number }
  | {
      kind: 'text'
      layer: ExportLayer
      /** Con 'start', `at` es el inicio de la línea base; con 'middle', el centro del texto. */
      at: Vec
      align: 'start' | 'middle'
      text: string
      height: number
    }

export interface ExportOptions {
  unit: DisplayUnit
  /** Etiquetas de medida (sí por defecto). */
  includeMeasures: boolean
  /** Cuadrícula cada EXPORT_GRID_MM (no por defecto). */
  includeGrid: boolean
  /** Título del plano; vacío o no válido usa DEFAULT_TITLE. */
  title: string
}

export const DEFAULT_TITLE = 'Sin título'

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  unit: 'auto',
  includeMeasures: true,
  includeGrid: false,
  title: DEFAULT_TITLE,
}

export interface ExportScene {
  title: string
  /** false si el plano no tiene escala: las medidas son de 1 mm por unidad del lienzo y el dibujo no está a escala. */
  hasScale: boolean
  /** Caja del dibujo con su margen, en mm. */
  bounds: Box
  primitives: ScenePrimitive[]
}

export type ExportSceneResult = { ok: true; scene: ExportScene } | { ok: false; error: string }

export const EMPTY_PLAN_ERROR = 'El plano está vacío: dibuja algo antes de exportar.'

/** true si hay algo que exportar: líneas, círculos o textos (las puertas y ventanas cuelgan de una línea). */
export function canExport(plan: Plan): boolean {
  return plan.segments.length + plan.circles.length + plan.texts.length > 0
}

/** Cambia "≈" por "~" para no depender de fuentes con símbolos especiales. */
export function exportText(text: string): string {
  return text.replace(/≈/g, '~')
}

/** Construye la escena. Las opciones se validan: un valor inválido toma el valor por defecto. */
export function buildExportScene(plan: Plan, options: Partial<ExportOptions> = {}): ExportSceneResult {
  const o = validOptions(options)
  const k = plan.scale?.mmPerUnit ?? 1
  const mm = (v: Vec): Vec => ({ x: v.x * k, y: v.y * k })
  const H = EXPORT_TEXT_HEIGHT_MM
  const out: ScenePrimitive[] = []
  const text = (layer: ExportLayer, at: Vec, align: 'start' | 'middle', value: string) =>
    out.push({ kind: 'text', layer, at, align, text: exportText(value), height: H })
  /** Etiqueta centrada al lado del tramo a-b, como en pantalla. */
  const label = (a: Vec, b: Vec, value: string | null) => {
    const size = value && labelSize(value, H)
    if (value && size) text('measures', labelCenter(a, b, size, H / 2), 'middle', value)
  }

  for (const s of plan.segments) {
    const shape = segmentShape(plan, s.id)
    if (!shape) continue
    const inMm: SegmentShape = { a: mm(shape.a), b: mm(shape.b), sagitta: shape.sagitta && shape.sagitta * k }
    const arc = arcOf(inMm)
    out.push(arc ? { kind: 'arc', layer: 'walls', ...arc } : { kind: 'line', layer: 'walls', a: inMm.a, b: inMm.b })
    if (o.includeMeasures) label(inMm.a, inMm.b, segmentLabel(plan, s.id, o.unit))
  }

  for (const opening of plan.openings) {
    const ends = openingEnds(plan, opening)
    if (!ends) continue
    const [a, b] = ends.map(mm)
    if (opening.kind === 'window') {
      out.push(...windowLines(a, b))
    } else {
      out.push(...doorSwing(a, b))
    }
  }

  for (const c of plan.circles) {
    const center = mm(c.center)
    const radius = c.radius * k
    out.push({ kind: 'circle', layer: 'walls', center, radius })
    if (o.includeMeasures) label(center, { x: center.x + radius, y: center.y }, circleLabel(plan, c.id, o.unit))
  }

  for (const t of plan.texts) text('texts', mm(t.at), 'start', t.text)

  if (!out.length) return { ok: false, error: EMPTY_PLAN_ERROR }
  const bounds = withMargin(primitivesBounds(out), EXPORT_MARGIN_MM)
  const grid = o.includeGrid ? gridLines(bounds) : []
  return { ok: true, scene: { title: o.title, hasScale: !!plan.scale, bounds, primitives: [...grid, ...out] } }
}

function validOptions(options: Partial<ExportOptions>): ExportOptions {
  const d = DEFAULT_EXPORT_OPTIONS
  const title = parseText(options.title)
  return {
    unit: isDisplayUnit(options.unit) ? options.unit : d.unit,
    includeMeasures: typeof options.includeMeasures === 'boolean' ? options.includeMeasures : d.includeMeasures,
    includeGrid: typeof options.includeGrid === 'boolean' ? options.includeGrid : d.includeGrid,
    title: title.ok ? title.text : d.title,
  }
}

/**
 * Puerta: la hoja abierta a 90° y su arco de apertura. La bisagra está en el inicio (a) y la hoja abre hacia
 * la normal izquierda del segmento (el modelo aún no guarda el sentido de apertura).
 */
function doorSwing(a: Vec, b: Vec): ScenePrimitive[] {
  const width = distance(a, b)
  if (!(width > 0)) return []
  const wall = Math.atan2(b.y - a.y, b.x - a.x)
  // El vector a → b girado 90° hacia la normal izquierda (−dy, dx): la hoja mide lo mismo que el vano.
  const leaf = { x: a.x - (b.y - a.y), y: a.y + (b.x - a.x) }
  return [
    { kind: 'line', layer: 'doors', a, b: leaf },
    { kind: 'arc', layer: 'doors', center: a, radius: width, startAngle: wall, endAngle: wall + Math.PI / 2 },
  ]
}

/** Ventana: dos líneas paralelas al muro, una a cada lado (sobre el muro no se distinguiría). */
function windowLines(a: Vec, b: Vec): ScenePrimitive[] {
  const width = distance(a, b)
  if (!(width > 0)) return []
  const nx = (-(b.y - a.y) / width) * WINDOW_OFFSET_MM
  const ny = ((b.x - a.x) / width) * WINDOW_OFFSET_MM
  return [1, -1].map((side) => ({
    kind: 'line' as const,
    layer: 'windows' as const,
    a: { x: a.x + side * nx, y: a.y + side * ny },
    b: { x: b.x + side * nx, y: b.y + side * ny },
  }))
}

/** Caja de una primitiva. Los textos se estiman por cantidad de caracteres, como las etiquetas en pantalla. */
function primitiveBounds(p: ScenePrimitive): Box {
  switch (p.kind) {
    case 'line':
      return segmentBounds(p)
    case 'circle':
      return {
        minX: p.center.x - p.radius,
        minY: p.center.y - p.radius,
        maxX: p.center.x + p.radius,
        maxY: p.center.y + p.radius,
      }
    case 'arc': {
      const points: Vec[] = []
      for (let i = 0; i <= ARC_BOUNDS_STEPS; i++) {
        points.push(arcPoint(p, p.startAngle + ((p.endAngle - p.startAngle) * i) / ARC_BOUNDS_STEPS))
      }
      return boxOf(points)
    }
    case 'text': {
      const size = labelSize(p.text, p.height) ?? { w: 0, h: 0 }
      const left = p.align === 'middle' ? p.at.x - size.w / 2 : p.at.x
      const top = p.align === 'middle' ? p.at.y - size.h / 2 : p.at.y - size.h
      return { minX: left, minY: top, maxX: left + size.w, maxY: top + size.h }
    }
  }
}

function boxOf(points: readonly Vec[]): Box {
  return {
    minX: Math.min(...points.map((p) => p.x)),
    minY: Math.min(...points.map((p) => p.y)),
    maxX: Math.max(...points.map((p) => p.x)),
    maxY: Math.max(...points.map((p) => p.y)),
  }
}

function primitivesBounds(primitives: readonly ScenePrimitive[]): Box {
  const boxes = primitives.map(primitiveBounds)
  return boxOf(
    boxes.flatMap((b) => [
      { x: b.minX, y: b.minY },
      { x: b.maxX, y: b.maxY },
    ]),
  )
}

function withMargin(b: Box, margin: number): Box {
  return { minX: b.minX - margin, minY: b.minY - margin, maxX: b.maxX + margin, maxY: b.maxY + margin }
}

/** Líneas de cuadrícula alineadas a múltiplos de EXPORT_GRID_MM dentro de la caja. */
function gridLines(b: Box): ScenePrimitive[] {
  const lines: ScenePrimitive[] = []
  for (let x = Math.ceil(b.minX / EXPORT_GRID_MM) * EXPORT_GRID_MM; x <= b.maxX; x += EXPORT_GRID_MM) {
    lines.push({ kind: 'line', layer: 'grid', a: { x, y: b.minY }, b: { x, y: b.maxY } })
  }
  for (let y = Math.ceil(b.minY / EXPORT_GRID_MM) * EXPORT_GRID_MM; y <= b.maxY; y += EXPORT_GRID_MM) {
    lines.push({ kind: 'line', layer: 'grid', a: { x: b.minX, y }, b: { x: b.maxX, y } })
  }
  return lines
}
