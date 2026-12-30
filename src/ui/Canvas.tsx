import { useCallback, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { Maximize } from 'lucide-react'
import { midpointTick, openingEnds, planBounds, segmentAtVertex } from '../domain/figures'
import { midpoint } from '../domain/geometry/segment'
import { classifyGesture } from '../domain/gesture'
import { gridLabel, gridStep, snapStep, visibleGrid } from '../domain/grid'
import type { Plan, Vec } from '../domain/plan'
import { circleLabel, segmentLabel } from '../domain/scale'
import { decidePointer, NO_PEN, penAfter } from '../domain/pointerPolicy'
import { nearestPoint, pointsToMove, translatePoints } from '../domain/selection'
import type { Selection } from '../domain/selection'
import { dragDelta, snapPoint } from '../domain/snap'
import { NODE_HIT_PX, SNAP_CAPTURE_PX, TICK_HIT_PX } from '../domain/tolerances'
import { picksElements, snapsToGrid } from '../domain/tools'
import type { Tool } from '../domain/tools'
import type { DisplayUnit } from '../domain/units'
import { contentView, fitBounds, panBy, pinch, screenToWorld } from '../domain/viewport'
import type { Bounds, Size, Viewport } from '../domain/viewport'
import { localPoint, useElementSize, useSpaceHeld, useWheelZoom } from './canvas/hooks'
import { FONT_PX, GRID_PATTERN_ID, GridPattern, MeasureLabel, Preview, TICK_PX } from './canvas/layers'
import { Hint } from './controls'

/** Área mínima que muestra "Ajustar a pantalla", en unidades del lienzo, y margen alrededor del dibujo. */
const BASE_VIEW: Bounds = { minX: 0, minY: 0, maxX: 10_000, maxY: 7_000 }
const VIEW_MARGIN = 500
/** Tamaño supuesto del lienzo hasta medirlo (y en pruebas sin layout). */
const FALLBACK_SIZE: Size = { w: 1000, h: 700 }
const FIT_MARGIN_PX = 16
/** Radio del vértice en píxeles de pantalla, normal y seleccionado (las áreas de toque están en tolerances.ts). */
const NODE_PX = 4
const NODE_SELECTED_PX = 6

/** Desplazamiento, pellizco o arrastre de vértices en curso (el dibujo en curso vive en `stroke`). */
type ViewGesture =
  | { kind: 'pan'; start: Viewport; from: Vec }
  | { kind: 'pinch'; start: Viewport; from: [Vec, Vec] }
  | { kind: 'move'; pointIds: string[]; anchor: Vec; start: Vec; dragging: boolean }

interface CanvasProps {
  plan: Plan
  unit: DisplayUnit
  tool: Tool
  /** Solo mirar y elegir (modo Medir): no se dibuja ni se arrastran vértices. */
  readOnly?: boolean
  selectedId: string | null
  /** Selección múltiple (rectángulo de selección). */
  group: Selection
  conflictIds: string[]
  showGrid: boolean
  /** Ajustar a cuadrícula (Alt lo desactiva mientras se mantiene). */
  snap: boolean
  /**
   * Gesto terminado (toque o arrastre), en unidades del lienzo, y cuántas unidades mide un píxel de pantalla.
   * Con herramientas que se ajustan, `points` son el inicio y el fin ya ajustados; `raw` es siempre el gesto sin ajustar.
   */
  onGesture: (points: Vec[], unitsPerPx: number, raw: Vec[]) => void
  /** Se tocó un elemento (segmento, círculo, puerta, ventana o texto). */
  onPick: (id: string) => void
  /** Se tocó la marca (o etiqueta) de medida de un segmento: abrir su edición. */
  onEditMeasure: (segmentId: string) => void
  /** Se soltó un arrastre de vértices con Seleccionar. */
  onMove: (pointIds: string[], delta: Vec) => void
  /** "Solo lápiz para dibujar": con un dedo solo se mueve la vista. */
  penOnly: boolean
  /** Se apoyó un lápiz en el lienzo. */
  onPenDetected: () => void
}

/** Lienzo SVG: dibuja el plano con la vista actual y traduce los gestos del puntero a eventos del editor. */
export function Canvas(props: CanvasProps) {
  const { plan, unit, tool, selectedId, group, conflictIds, showGrid, snap } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const hovering = useRef(false)
  const touches = useRef(new Map<number, Vec>())
  /** Estado del lápiz (para ignorar la palma) y punteros ignorados hasta que se levanten. */
  const pen = useRef(NO_PEN)
  const ignored = useRef(new Set<number>())
  const gesture = useRef<ViewGesture | null>(null)
  const [stroke, setStroke] = useState<Vec[] | null>(null)
  const [altHeld, setAltHeld] = useState(false)
  /** Vértices arrastrados y cuánto: el plano se dibuja así hasta soltar. */
  const [drag, setDrag] = useState<{ pointIds: string[]; delta: Vec } | null>(null)
  const [initialView] = useState(() => contentView(planBounds(plan), BASE_VIEW, VIEW_MARGIN))
  const [viewport, setViewport] = useState<Viewport>(() => fitBounds(initialView, FALLBACK_SIZE, FIT_MARGIN_PX))
  const fitInitialView = useCallback(
    (measured: Size) => setViewport(fitBounds(initialView, measured, FIT_MARGIN_PX)),
    [initialView],
  )
  const size = useElementSize(svgRef, FALLBACK_SIZE, fitInitialView)
  const spaceHeld = useSpaceHeld(hovering)
  useWheelZoom(svgRef, setViewport)

  const shown = drag ? translatePoints(plan, drag.pointIds, drag.delta) : plan
  const byId = new Map(shown.points.map((p) => [p.id, p]))
  const unitsPerPx = 1 / viewport.zoom
  const canPick = picksElements(tool)
  const step = gridStep(viewport.zoom, plan.scale?.mmPerUnit)
  const grid = showGrid ? visibleGrid(step, viewport.zoom) : null
  const viewW = size.w * unitsPerPx
  const viewH = size.h * unitsPerPx
  const selectedSegment = plan.segments.find((s) => s.id === selectedId)
  const selectedEnds = selectedSegment ? [selectedSegment.start, selectedSegment.end] : []
  const selectedPoints = new Set([...group.pointIds, ...selectedEnds])
  const selectedSegments = new Set([...group.segmentIds, ...(selectedId ? [selectedId] : [])])

  const cls = (base: string, id: string) =>
    conflictIds.includes(id) ? `${base} conflict` : selectedSegments.has(id) ? `${base} selected` : base

  /** Opciones de ajuste para este zoom, sin los vértices que se están moviendo. */
  function snapOptions(exclude: ReadonlySet<string> = new Set()) {
    return {
      step: snapStep(step, viewport.zoom),
      vertices: plan.points.filter((p) => !exclude.has(p.id)),
      capture: SNAP_CAPTURE_PX * unitsPerPx,
    }
  }

  /** Inicio y fin del gesto ajustados a vértices o cuadrícula; el trazo libre y las herramientas de elegir no se tocan. */
  function snapped(points: Vec[], alt: boolean): Vec[] {
    if (!snap || alt || !snapsToGrid(tool)) return points
    const opts = { enabled: true, tool, ...snapOptions() }
    return [snapPoint(points[0], opts), snapPoint(points[points.length - 1], opts)]
  }

  /**
   * Tocar un elemento lo elige. Con Seleccionar, un segmento o vértice además se puede arrastrar
   * (`grab`); si es parte de la selección múltiple se arrastra toda y la selección no cambia.
   */
  function pick(id: string, grab?: { kind: 'point' | 'segment'; id: string }) {
    if (!canPick) return undefined
    return (e: PointerEvent) => {
      e.stopPropagation()
      const move = tool === 'select' && grab ? pointsToMove(plan, grab, group) : null
      if (!move?.group) props.onPick(id)
      if (move && move.pointIds.length && e.button === 0 && e.isPrimary && !props.readOnly) startMove(e, move.pointIds)
    }
  }

  function startMove(e: PointerEvent, pointIds: string[]) {
    const svg = svgRef.current
    if (!svg) return
    const s = localPoint(svg, e)
    const anchor = nearestPoint(plan, pointIds, screenToWorld(viewport, s))
    if (!anchor) return
    svg.setPointerCapture(e.pointerId)
    gesture.current = { kind: 'move', pointIds, anchor, start: s, dragging: false }
  }

  /** Tocar la marca del punto medio: abre la medida; con Borrar, borra el segmento. Con herramientas de dibujo no hace nada. */
  function editMeasure(segmentId: string) {
    if (!canPick) return undefined
    return (e: PointerEvent) => {
      e.stopPropagation()
      if (tool === 'erase') props.onPick(segmentId)
      else props.onEditMeasure(segmentId)
    }
  }

  function fitToScreen() {
    setViewport(fitBounds(contentView(planBounds(plan), BASE_VIEW, VIEW_MARGIN), size, FIT_MARGIN_PX))
  }

  /**
   * Antes que los elementos: decide qué hace el puntero (ver decidePointer). Un toque de palma se ignora; un segundo
   * dedo pellizca; un dedo con "Solo lápiz", el botón central o Espacio desplazan la vista.
   */
  function handleDownCapture(e: PointerEvent<SVGSVGElement>) {
    const now = e.timeStamp
    if (e.pointerType === 'pen') {
      pen.current = penAfter(pen.current, 'down', now)
      // La palma pudo apoyarse antes que el lápiz: esos dedos dejan de contar y se cancela lo que empezaron.
      if (touches.current.size) {
        for (const id of touches.current.keys()) ignored.current.add(id)
        touches.current.clear()
        gesture.current = null
        setDrag(null)
        setStroke(null)
      }
      props.onPenDetected()
    }
    const decision = decidePointer({
      pointerType: e.pointerType,
      pen: pen.current,
      now,
      penOnly: props.penOnly,
      touches: touches.current.size,
    })
    if (decision === 'ignore') {
      ignored.current.add(e.pointerId)
      e.preventDefault()
      e.stopPropagation()
      return
    }
    const s = localPoint(e.currentTarget, e)
    if (e.pointerType === 'touch') touches.current.set(e.pointerId, s)
    if (touches.current.size === 2) {
      const [a, b] = touches.current.values()
      gesture.current = { kind: 'pinch', start: viewport, from: [a, b] }
      setStroke(null)
      setDrag(null)
    } else if (decision === 'navigate' || e.button === 1 || (e.button === 0 && spaceHeld)) {
      gesture.current = { kind: 'pan', start: viewport, from: s }
    } else {
      return
    }
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handleDown(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0 || props.readOnly) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setAltHeld(e.altKey)
    setStroke([screenToWorld(viewport, localPoint(e.currentTarget, e))])
  }

  function handleMove(e: PointerEvent<SVGSVGElement>) {
    if (ignored.current.has(e.pointerId)) return
    const s = localPoint(e.currentTarget, e)
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, s)
    const g = gesture.current
    if (g?.kind === 'pinch') {
      const [a, b] = touches.current.values()
      if (a && b) setViewport(pinch(g.start, g.from, [a, b]))
    } else if (g?.kind === 'move') {
      if (!g.dragging && classifyGesture(g.start, s) === 'tap') return
      g.dragging = true
      const pointer = { x: (s.x - g.start.x) * unitsPerPx, y: (s.y - g.start.y) * unitsPerPx }
      const opts = snap && !e.altKey ? snapOptions(new Set(g.pointIds)) : null
      setDrag({ pointIds: g.pointIds, delta: dragDelta(g.anchor, pointer, opts) })
    } else if (g?.kind === 'pan') {
      // Desde la vista al empezar más el desplazamiento total: sin deriva.
      setViewport(panBy(g.start, s.x - g.from.x, s.y - g.from.y))
    } else if (stroke && e.isPrimary) {
      setAltHeld(e.altKey)
      setStroke([...stroke, screenToWorld(viewport, s)])
    }
  }

  /** Al levantar o perder un puntero: deja de ignorarlo y, si es el lápiz, empieza la ventana de rechazo de palma. Devuelve si estaba ignorado. */
  function release(e: PointerEvent<SVGSVGElement>): boolean {
    if (e.pointerType === 'pen') pen.current = penAfter(pen.current, 'up', e.timeStamp)
    touches.current.delete(e.pointerId)
    return ignored.current.delete(e.pointerId)
  }

  function handleUp(e: PointerEvent<SVGSVGElement>) {
    if (release(e)) return
    if (gesture.current?.kind === 'move') {
      gesture.current = null
      setDrag(null)
      if (drag && (drag.delta.x !== 0 || drag.delta.y !== 0)) props.onMove(drag.pointIds, drag.delta)
      return
    }
    if (gesture.current) {
      // Al soltar un dedo del pellizco no se empieza a dibujar con el otro.
      if (gesture.current.kind === 'pan' || touches.current.size === 0) gesture.current = null
      return
    }
    if (!stroke || !e.isPrimary) return
    setStroke(null)
    const raw = [...stroke, screenToWorld(viewport, localPoint(e.currentTarget, e))]
    props.onGesture(snapped(raw, e.altKey), unitsPerPx, raw)
  }

  function handleCancel(e: PointerEvent<SVGSVGElement>) {
    if (release(e)) return
    gesture.current = null
    setStroke(null)
    setDrag(null)
  }

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={`canvas tool-${tool}${props.readOnly ? ' read-only' : ''}${spaceHeld ? ' panning' : ''}`}
        viewBox={`${viewport.x} ${viewport.y} ${viewW} ${viewH}`}
        style={{ '--zoom': viewport.zoom } as CSSProperties}
        preserveAspectRatio="xMinYMin meet"
        onPointerDownCapture={handleDownCapture}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleCancel}
        // Sin menú contextual: en pantallas táctiles una pulsación larga lo abriría sobre el dibujo.
        onContextMenu={(e) => e.preventDefault()}
        onPointerEnter={() => (hovering.current = true)}
        onPointerLeave={() => (hovering.current = false)}
      >
        {grid && (
          <>
            <GridPattern minor={grid.minor} major={grid.major} />
            <rect className="grid" x={viewport.x} y={viewport.y} width={viewW} height={viewH} fill={`url(#${GRID_PATTERN_ID})`} />
          </>
        )}
        {plan.segments.map((s) => {
          const a = byId.get(s.start)
          const b = byId.get(s.end)
          if (!a || !b) return null
          const [t1, t2] = midpointTick(a, b, TICK_PX * unitsPerPx)
          const mid = midpoint({ a, b })
          return (
            <g key={s.id}>
              <line className={cls('seg', s.id)} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              {/* línea invisible más gruesa para que sea fácil tocarla */}
              <line
                className="hit"
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                onPointerDown={pick(s.id, { kind: 'segment', id: s.id })}
              />
              <line className={cls('tick', s.id)} x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} />
              <circle className="hit-area" cx={mid.x} cy={mid.y} r={TICK_HIT_PX * unitsPerPx} onPointerDown={editMeasure(s.id)} />
            </g>
          )
        })}
        {plan.openings.map((o) => {
          const ends = openingEnds(shown, o)
          if (!ends) return null
          const [a, b] = ends
          return (
            <g key={o.id}>
              <line className={cls(`opening ${o.kind}`, o.id)} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              <line className="hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} onPointerDown={pick(o.id)} />
            </g>
          )
        })}
        {plan.circles.map((c) => (
          <g key={c.id}>
            <circle className={cls('shape', c.id)} cx={c.center.x} cy={c.center.y} r={c.radius} />
            <line className="radius" x1={c.center.x} y1={c.center.y} x2={c.center.x + c.radius} y2={c.center.y} />
            <circle className="hit" cx={c.center.x} cy={c.center.y} r={c.radius} onPointerDown={pick(c.id)} />
          </g>
        ))}
        {plan.texts.map((t) => (
          <text
            key={t.id}
            className={cls('free-text', t.id)}
            x={t.at.x}
            y={t.at.y}
            fontSize={FONT_PX * unitsPerPx}
            onPointerDown={pick(t.id)}
          >
            {t.text}
          </text>
        ))}
        {shown.points.map((p) => {
          const selected = selectedPoints.has(p.id)
          const segmentId = canPick ? segmentAtVertex(plan, p.id, selectedId) : null
          const radius = (selected ? NODE_SELECTED_PX : NODE_PX) * unitsPerPx
          return (
            <g key={p.id}>
              <circle className={selected ? 'node selected' : 'node'} cx={p.x} cy={p.y} r={radius} />
              {/* área de toque más grande que el círculo visible */}
              {segmentId && (
                <circle
                  className="hit-area"
                  cx={p.x}
                  cy={p.y}
                  r={NODE_HIT_PX * unitsPerPx}
                  onPointerDown={pick(segmentId, { kind: 'point', id: p.id })}
                />
              )}
            </g>
          )
        })}
        {/* Etiquetas al final: quedan encima de todo y se pueden tocar. */}
        {plan.segments.map((s) => {
          const a = byId.get(s.start)
          const b = byId.get(s.end)
          const current = !!props.readOnly && s.id === selectedId
          // El muro que se mide siempre lleva etiqueta: "?" si todavía no hay escala para estimarlo.
          const text = segmentLabel(shown, s.id, unit) ?? (current ? '?' : null)
          if (!a || !b || text === null) return null
          return (
            <MeasureLabel
              key={s.id}
              text={text}
              approx={s.measure === undefined}
              current={current}
              a={a}
              b={b}
              unitsPerPx={unitsPerPx}
              onPointerDown={editMeasure(s.id)}
            />
          )
        })}
        {plan.circles.map((c) => {
          const text = circleLabel(plan, c.id, unit)
          if (text === null) return null
          return (
            <MeasureLabel
              key={c.id}
              text={`r ${text}`}
              approx={c.measure === undefined}
              a={c.center}
              b={{ x: c.center.x + c.radius, y: c.center.y }}
              unitsPerPx={unitsPerPx}
              onPointerDown={pick(c.id)}
            />
          )
        })}
        {stroke && <Preview tool={tool} stroke={snapped(stroke, altHeld)} />}
      </svg>
      {showGrid && <div className="grid-label">{gridLabel(step, unit)}</div>}
      <Hint label="Ajustar a pantalla">
        <button type="button" className="btn fit-button" aria-label="Ajustar a pantalla" onClick={fitToScreen}>
          <Maximize aria-hidden="true" />
        </button>
      </Hint>
    </div>
  )
}
