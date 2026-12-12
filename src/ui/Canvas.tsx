import { memo, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { distance, midpointTick, openingEnds, planBounds, rectangleCorners, segmentAtVertex } from '../domain/figures'
import { gridLabel, gridStep, snapStep, visibleGrid } from '../domain/grid'
import { labelCenter, labelSize } from '../domain/labels'
import type { Plan, Vec } from '../domain/plan'
import { circleLabel, segmentLabel } from '../domain/scale'
import { nearestPoint, pointsToMove, translatePoints } from '../domain/selection'
import type { Selection } from '../domain/selection'
import { snapPoint, snapToGridOrVertex } from '../domain/snap'
import { snapsToGrid } from '../domain/tools'
import type { DisplayUnit } from '../domain/units'
import { fitBounds, panBy, pinch, screenToWorld, zoomAt } from '../domain/viewport'
import type { Bounds, Size, Viewport } from '../domain/viewport'
import { Maximize } from 'lucide-react'
import { Hint } from './controls'
import type { Tool } from './ToolPanel'

/** Área mínima que muestra "Ajustar a pantalla", en unidades del lienzo. Se agranda si el dibujo no cabe. */
const BASE_VIEW = { x: 0, y: 0, w: 10_000, h: 7_000 }
const MARGIN = 500
/** Tamaño supuesto del lienzo hasta medirlo (y en pruebas sin layout). */
const FALLBACK_SIZE: Size = { w: 1000, h: 700 }
const FIT_MARGIN_PX = 16
/** Tamaño de los textos en píxeles de pantalla, sin importar el zoom. */
const FONT_PX = 14
/** Sensibilidad de la rueda; el pellizco del trackpad llega como rueda con Ctrl y deltas chicos. */
const WHEEL_ZOOM = 0.002
const WHEEL_ZOOM_CTRL = 0.01
const GRID_PATTERN_ID = 'sp-grid'
/** Tamaños en píxeles de pantalla: radio del vértice (normal y seleccionado), su área de toque y la marca del punto medio. */
const NODE_PX = 4
const NODE_SELECTED_PX = 6
const NODE_HIT_PX = 16
const TICK_PX = 5
const TICK_HIT_PX = 14
/** Separación entre la etiqueta y su línea (deja libre la marca del punto medio) y radio de sus esquinas, en px. */
const LABEL_GAP_PX = TICK_PX + 3
const LABEL_RADIUS_PX = 4
/** Distancia de captura de vértices al ajustar, en px. */
const SNAP_CAPTURE_PX = 12
/** Cuánto (px) hay que arrastrar un elemento para que empiece a moverse; menos es solo un toque. */
const DRAG_START_PX = 4

/** Herramientas en las que tocar un elemento lo elige (para seleccionarlo o borrarlo) en vez de dibujar. */
const PICK_TOOLS: Tool[] = ['select', 'erase', 'freehand']

/** Desplazamiento, pellizco o arrastre de vértices en curso (el dibujo en curso vive en `stroke`). */
type ViewGesture =
  | { kind: 'pan'; last: Vec }
  | { kind: 'pinch'; start: Viewport; from: [Vec, Vec] }
  | { kind: 'move'; pointIds: string[]; anchor: Vec; start: Vec; dragging: boolean }

interface CanvasProps {
  plan: Plan
  unit: DisplayUnit
  tool: Tool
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
}

export function Canvas({ plan, unit, tool, selectedId, group, conflictIds, showGrid, snap, onGesture, onPick, onEditMeasure, onMove }: CanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [stroke, setStroke] = useState<Vec[] | null>(null)
  const [size, setSize] = useState<Size>(FALLBACK_SIZE)
  const [initialBounds] = useState(() => viewFor(plan))
  const [viewport, setViewport] = useState<Viewport>(() => fitBounds(initialBounds, FALLBACK_SIZE, FIT_MARGIN_PX))
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [altHeld, setAltHeld] = useState(false)
  const hovering = useRef(false)
  const touches = useRef(new Map<number, Vec>())
  const gesture = useRef<ViewGesture | null>(null)
  /** Vértices arrastrados y cuánto: el plano se dibuja así hasta soltar. */
  const [drag, setDrag] = useState<{ pointIds: string[]; delta: Vec } | null>(null)

  const shown = drag ? translatePoints(plan, drag.pointIds, drag.delta) : plan
  const byId = new Map(shown.points.map((p) => [p.id, p]))
  const fontSize = FONT_PX / viewport.zoom
  const canPick = PICK_TOOLS.includes(tool)
  const step = gridStep(viewport.zoom, plan.scale?.mmPerUnit)
  const grid = showGrid ? visibleGrid(step, viewport.zoom) : null
  const viewW = size.w / viewport.zoom
  const viewH = size.h / viewport.zoom

  // Mide el lienzo; la primera medición real ajusta la vista al dibujo.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || typeof ResizeObserver === 'undefined') return
    let fitted = false
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width <= 0 || height <= 0) return
      const next = { w: width, h: height }
      setSize(next)
      if (!fitted) setViewport(fitBounds(initialBounds, next, FIT_MARGIN_PX))
      fitted = true
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [initialBounds])

  // Rueda: zoom centrado en el puntero. Se registra a mano porque React la deja pasiva y hay que evitar el zoom de la página.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const el = svg
    function handleWheel(e: WheelEvent) {
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY
      const s = localPoint(el, e)
      setViewport((v) => zoomAt(v, s, Math.exp(-dy * (e.ctrlKey ? WHEEL_ZOOM_CTRL : WHEEL_ZOOM))))
    }
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [])

  // Espacio mantenido con el puntero sobre el lienzo: arrastrar desplaza la vista.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || !hovering.current) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      e.preventDefault()
      setSpaceHeld(true)
    }
    function handleKeyUp(e: KeyboardEvent) {
      if (e.code !== 'Space') return
      setSpaceHeld((held) => {
        if (held) e.preventDefault()
        return false
      })
    }
    const release = () => setSpaceHeld(false)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', release)
    }
  }, [])

  /**
   * Tocar un elemento lo elige. Con Seleccionar, un segmento o vértice además se puede arrastrar
   * (`grab`); si es parte de la selección múltiple se arrastra toda y la selección no cambia.
   */
  function pick(id: string, grab?: { kind: 'point' | 'segment'; id: string }) {
    if (!canPick) return undefined
    return (e: PointerEvent) => {
      e.stopPropagation()
      const move = tool === 'select' && grab ? pointsToMove(plan, grab, group) : null
      if (!move?.group) onPick(id)
      if (move && move.pointIds.length && e.button === 0 && e.isPrimary) startMove(e, move.pointIds)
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
      if (tool === 'erase') onPick(segmentId)
      else onEditMeasure(segmentId)
    }
  }

  const selectedSegment = plan.segments.find((s) => s.id === selectedId)
  const selectedPoints = new Set([...group.pointIds, ...(selectedSegment ? [selectedSegment.start, selectedSegment.end] : [])])
  const selectedSegments = new Set([...group.segmentIds, ...(selectedId ? [selectedId] : [])])
  const unitsPerPx = 1 / viewport.zoom

  /** Inicio y fin del gesto ajustados a vértices o cuadrícula; el trazo libre y las herramientas de elegir no se tocan. */
  function snapped(points: Vec[], alt: boolean): Vec[] {
    if (!snap || alt || !snapsToGrid(tool)) return points
    const opts = {
      enabled: true,
      tool,
      step: snapStep(step, viewport.zoom),
      vertices: plan.points,
      capture: SNAP_CAPTURE_PX * unitsPerPx,
    }
    return [snapPoint(points[0], opts), snapPoint(points[points.length - 1], opts)]
  }

  const cls = (base: string, id: string) =>
    conflictIds.includes(id) ? `${base} conflict` : selectedSegments.has(id) ? `${base} selected` : base

  function fitToScreen() {
    setViewport(fitBounds(viewFor(plan), size, FIT_MARGIN_PX))
  }

  /** Antes que los elementos: segundo dedo (pellizco), botón central o Espacio (desplazamiento). */
  function handleDownCapture(e: PointerEvent<SVGSVGElement>) {
    const s = localPoint(e.currentTarget, e)
    if (e.pointerType === 'touch') touches.current.set(e.pointerId, s)
    if (touches.current.size === 2) {
      const [a, b] = touches.current.values()
      gesture.current = { kind: 'pinch', start: viewport, from: [a, b] }
      setStroke(null)
      setDrag(null)
    } else if (e.button === 1 || (e.button === 0 && spaceHeld)) {
      gesture.current = { kind: 'pan', last: s }
    } else {
      return
    }
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function handleDown(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setAltHeld(e.altKey)
    setStroke([screenToWorld(viewport, localPoint(e.currentTarget, e))])
  }

  function handleMove(e: PointerEvent<SVGSVGElement>) {
    const s = localPoint(e.currentTarget, e)
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, s)
    const g = gesture.current
    if (g?.kind === 'pinch') {
      const [a, b] = touches.current.values()
      if (a && b) setViewport(pinch(g.start, g.from, [a, b]))
    } else if (g?.kind === 'move') {
      if (!g.dragging && Math.hypot(s.x - g.start.x, s.y - g.start.y) < DRAG_START_PX) return
      g.dragging = true
      const target = { x: g.anchor.x + (s.x - g.start.x) * unitsPerPx, y: g.anchor.y + (s.y - g.start.y) * unitsPerPx }
      const moving = new Set(g.pointIds)
      const end =
        snap && !e.altKey
          ? snapToGridOrVertex(target, {
              step: snapStep(step, viewport.zoom),
              vertices: plan.points.filter((p) => !moving.has(p.id)),
              capture: SNAP_CAPTURE_PX * unitsPerPx,
            })
          : target
      setDrag({ pointIds: g.pointIds, delta: { x: end.x - g.anchor.x, y: end.y - g.anchor.y } })
    } else if (g?.kind === 'pan') {
      const dx = s.x - g.last.x
      const dy = s.y - g.last.y
      g.last = s
      setViewport((v) => panBy(v, dx, dy))
    } else if (stroke && e.isPrimary) {
      setAltHeld(e.altKey)
      setStroke([...stroke, screenToWorld(viewport, s)])
    }
  }

  function handleUp(e: PointerEvent<SVGSVGElement>) {
    touches.current.delete(e.pointerId)
    if (gesture.current?.kind === 'move') {
      gesture.current = null
      setDrag(null)
      if (drag && (drag.delta.x !== 0 || drag.delta.y !== 0)) onMove(drag.pointIds, drag.delta)
      return
    }
    if (gesture.current) {
      // Al soltar un dedo del pellizco no se empieza a dibujar con el otro.
      if (gesture.current.kind === 'pan' || touches.current.size === 0) gesture.current = null
      return
    }
    if (!stroke || !e.isPrimary) return
    setStroke(null)
    const p = screenToWorld(viewport, localPoint(e.currentTarget, e))
    const raw = [...stroke, p]
    onGesture(snapped(raw, e.altKey), unitsPerPx, raw)
  }

  function handleCancel(e: PointerEvent<SVGSVGElement>) {
    touches.current.delete(e.pointerId)
    gesture.current = null
    setStroke(null)
    setDrag(null)
  }

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={spaceHeld ? `canvas tool-${tool} panning` : `canvas tool-${tool}`}
        viewBox={`${viewport.x} ${viewport.y} ${viewW} ${viewH}`}
      style={{ '--zoom': viewport.zoom } as CSSProperties}
        preserveAspectRatio="xMinYMin meet"
        onPointerDownCapture={handleDownCapture}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleCancel}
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
          return (
            <g key={s.id}>
              <line className={cls('seg', s.id)} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              {/* línea invisible más gruesa para que sea fácil tocarla */}
              <line className="hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} onPointerDown={pick(s.id, { kind: 'segment', id: s.id })} />
              <line className={cls('tick', s.id)} x1={t1.x} y1={t1.y} x2={t2.x} y2={t2.y} />
              <circle
                className="hit-area"
                cx={(a.x + b.x) / 2}
                cy={(a.y + b.y) / 2}
                r={TICK_HIT_PX * unitsPerPx}
                onPointerDown={editMeasure(s.id)}
              />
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
        {plan.circles.map((c) => {
          const edge = { x: c.center.x + c.radius, y: c.center.y }
          return (
            <g key={c.id}>
              <circle className={cls('shape', c.id)} cx={c.center.x} cy={c.center.y} r={c.radius} />
              <line className="radius" x1={c.center.x} y1={c.center.y} x2={edge.x} y2={edge.y} />
              <circle className="hit" cx={c.center.x} cy={c.center.y} r={c.radius} onPointerDown={pick(c.id)} />
            </g>
          )
        })}
        {plan.texts.map((t) => (
          <text
            key={t.id}
            className={cls('free-text', t.id)}
            x={t.at.x}
            y={t.at.y}
            fontSize={fontSize}
            onPointerDown={pick(t.id)}
          >
            {t.text}
          </text>
        ))}
        {shown.points.map((p) => {
          const selected = selectedPoints.has(p.id)
          const segmentId = canPick ? segmentAtVertex(plan, p.id, selectedId) : null
          return (
            <g key={p.id}>
              <circle className={selected ? 'node selected' : 'node'} cx={p.x} cy={p.y} r={(selected ? NODE_SELECTED_PX : NODE_PX) * unitsPerPx} />
              {/* área de toque más grande que el círculo visible */}
              {segmentId && <circle className="hit-area" cx={p.x} cy={p.y} r={NODE_HIT_PX * unitsPerPx} onPointerDown={pick(segmentId, { kind: 'point', id: p.id })} />}
            </g>
          )
        })}
        {/* Etiquetas al final: quedan encima de todo y se pueden tocar. */}
        {plan.segments.map((s) => {
          const a = byId.get(s.start)
          const b = byId.get(s.end)
          const text = segmentLabel(shown, s.id, unit)
          if (!a || !b || text === null) return null
          return (
            <MeasureLabel
              key={s.id}
              text={text}
              approx={s.measure === undefined}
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

/** Posición del puntero en píxeles, relativa a la esquina del contenido del lienzo (sin el borde). */
function localPoint(el: Element, e: { clientX: number; clientY: number }): Vec {
  const rect = el.getBoundingClientRect()
  return { x: e.clientX - rect.left - el.clientLeft, y: e.clientY - rect.top - el.clientTop }
}

/**
 * Patrón de la cuadrícula en unidades del lienzo: un cuadro mayor con sus líneas menores interiores.
 * Memorizado: solo cambia con el paso, no al mover el puntero ni al desplazar la vista.
 */
const GridPattern = memo(function GridPattern({ minor, major }: { minor: number; major: number }) {
  const n = Math.round(major / minor)
  let minorPath = ''
  for (let i = 1; i < n; i++) minorPath += `M${i * minor} 0V${major}M0 ${i * minor}H${major}`
  // Las líneas mayores van en los bordes del cuadro; cada mitad la completa el cuadro vecino.
  const majorPath = `M0 0V${major}M${major} 0V${major}M0 0H${major}M0 ${major}H${major}`
  return (
    <defs>
      <pattern id={GRID_PATTERN_ID} patternUnits="userSpaceOnUse" width={major} height={major}>
        {minorPath && <path className="grid-minor" d={minorPath} />}
        <path className="grid-major" d={majorPath} />
      </pattern>
    </defs>
  )
})

interface MeasureLabelProps {
  text: string
  approx: boolean
  /** Extremos del segmento al que pertenece; la etiqueta va corrida desde su punto medio. */
  a: Vec
  b: Vec
  unitsPerPx: number
  onPointerDown?: (e: PointerEvent) => void
}

/** Etiqueta de medida: caja redondeada con el texto, siempre horizontal y del mismo tamaño en pantalla. */
function MeasureLabel({ text, approx, a, b, unitsPerPx, onPointerDown }: MeasureLabelProps) {
  const px = labelSize(text, FONT_PX)
  if (!px) return null
  const size = { w: px.w * unitsPerPx, h: px.h * unitsPerPx }
  const c = labelCenter(a, b, size, LABEL_GAP_PX * unitsPerPx)
  return (
    <g className={`measure-label${approx ? ' approx' : ''}${onPointerDown ? ' clickable' : ''}`} onPointerDown={onPointerDown}>
      <rect x={c.x - size.w / 2} y={c.y - size.h / 2} width={size.w} height={size.h} rx={LABEL_RADIUS_PX * unitsPerPx} />
      <text x={c.x} y={c.y} fontSize={FONT_PX * unitsPerPx}>
        {text}
      </text>
    </g>
  )
}

/** Vista previa del gesto mientras se arrastra. */
function Preview({ tool, stroke }: { tool: Tool; stroke: Vec[] }) {
  const a = stroke[0]
  const b = stroke[stroke.length - 1]
  switch (tool) {
    case 'freehand':
      return <polyline className="stroke" points={stroke.map((p) => `${p.x},${p.y}`).join(' ')} />
    case 'line':
      return <line className="stroke" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
    case 'rect':
      return <polygon className="stroke" points={rectangleCorners(a, b).map((p) => `${p.x},${p.y}`).join(' ')} />
    case 'circle':
      return <circle className="stroke" cx={a.x} cy={a.y} r={distance(a, b)} />
    case 'select':
      return <polygon className="selection-rect" points={rectangleCorners(a, b).map((p) => `${p.x},${p.y}`).join(' ')} />
    default:
      return null
  }
}

/** Caja que muestra "Ajustar a pantalla": el dibujo con margen, y como mínimo BASE_VIEW. */
function viewFor(plan: Plan): Bounds {
  const bounds = planBounds(plan)
  const base = { minX: BASE_VIEW.x, minY: BASE_VIEW.y, maxX: BASE_VIEW.x + BASE_VIEW.w, maxY: BASE_VIEW.y + BASE_VIEW.h }
  if (!bounds) return base
  return {
    minX: Math.min(base.minX, bounds.minX - MARGIN),
    minY: Math.min(base.minY, bounds.minY - MARGIN),
    maxX: Math.max(base.maxX, bounds.maxX + MARGIN),
    maxY: Math.max(base.maxY, bounds.maxY + MARGIN),
  }
}
