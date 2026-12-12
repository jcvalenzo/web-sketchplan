import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { distance, openingEnds, planBounds, rectangleCorners } from '../domain/figures'
import type { Plan, Vec } from '../domain/plan'
import { circleLabel, segmentLabel } from '../domain/scale'
import type { DisplayUnit } from '../domain/units'
import { fitBounds, panBy, pinch, screenToWorld, zoomAt } from '../domain/viewport'
import type { Bounds, Size, Viewport } from '../domain/viewport'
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

/** Herramientas en las que tocar un elemento lo elige (para seleccionarlo o borrarlo) en vez de dibujar. */
const PICK_TOOLS: Tool[] = ['select', 'erase', 'freehand']

/** Desplazamiento o pellizco en curso (el dibujo en curso vive en `stroke`). */
type ViewGesture = { kind: 'pan'; last: Vec } | { kind: 'pinch'; start: Viewport; from: [Vec, Vec] }

interface CanvasProps {
  plan: Plan
  unit: DisplayUnit
  tool: Tool
  selectedId: string | null
  conflictIds: string[]
  /** Gesto terminado (toque o arrastre), en unidades del lienzo, y cuántas unidades mide un píxel de pantalla. */
  onGesture: (points: Vec[], unitsPerPx: number) => void
  /** Se tocó un elemento (segmento, círculo, puerta, ventana o texto). */
  onPick: (id: string) => void
}

export function Canvas({ plan, unit, tool, selectedId, conflictIds, onGesture, onPick }: CanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [stroke, setStroke] = useState<Vec[] | null>(null)
  const [size, setSize] = useState<Size>(FALLBACK_SIZE)
  const [initialBounds] = useState(() => viewFor(plan))
  const [viewport, setViewport] = useState<Viewport>(() => fitBounds(initialBounds, FALLBACK_SIZE, FIT_MARGIN_PX))
  const [spaceHeld, setSpaceHeld] = useState(false)
  const hovering = useRef(false)
  const touches = useRef(new Map<number, Vec>())
  const gesture = useRef<ViewGesture | null>(null)

  const byId = new Map(plan.points.map((p) => [p.id, p]))
  const fontSize = FONT_PX / viewport.zoom
  const canPick = PICK_TOOLS.includes(tool)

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

  function pick(id: string) {
    if (!canPick) return undefined
    return (e: PointerEvent) => {
      e.stopPropagation()
      onPick(id)
    }
  }

  const cls = (base: string, id: string) =>
    conflictIds.includes(id) ? `${base} conflict` : id === selectedId ? `${base} selected` : base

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
    setStroke([screenToWorld(viewport, localPoint(e.currentTarget, e))])
  }

  function handleMove(e: PointerEvent<SVGSVGElement>) {
    const s = localPoint(e.currentTarget, e)
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, s)
    const g = gesture.current
    if (g?.kind === 'pinch') {
      const [a, b] = touches.current.values()
      if (a && b) setViewport(pinch(g.start, g.from, [a, b]))
    } else if (g?.kind === 'pan') {
      const dx = s.x - g.last.x
      const dy = s.y - g.last.y
      g.last = s
      setViewport((v) => panBy(v, dx, dy))
    } else if (stroke && e.isPrimary) {
      setStroke([...stroke, screenToWorld(viewport, s)])
    }
  }

  function handleUp(e: PointerEvent<SVGSVGElement>) {
    touches.current.delete(e.pointerId)
    if (gesture.current) {
      // Al soltar un dedo del pellizco no se empieza a dibujar con el otro.
      if (gesture.current.kind === 'pan' || touches.current.size === 0) gesture.current = null
      return
    }
    if (!stroke || !e.isPrimary) return
    setStroke(null)
    const p = screenToWorld(viewport, localPoint(e.currentTarget, e))
    onGesture([...stroke, p], 1 / viewport.zoom)
  }

  function handleCancel(e: PointerEvent<SVGSVGElement>) {
    touches.current.delete(e.pointerId)
    gesture.current = null
    setStroke(null)
  }

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={spaceHeld ? `canvas tool-${tool} panning` : `canvas tool-${tool}`}
        viewBox={`${viewport.x} ${viewport.y} ${size.w / viewport.zoom} ${size.h / viewport.zoom}`}
        preserveAspectRatio="xMinYMin meet"
        onPointerDownCapture={handleDownCapture}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleCancel}
        onPointerEnter={() => (hovering.current = true)}
        onPointerLeave={() => (hovering.current = false)}
      >
        {plan.segments.map((s) => {
          const a = byId.get(s.start)
          const b = byId.get(s.end)
          if (!a || !b) return null
          const label = segmentLabel(plan, s.id, unit)
          return (
            <g key={s.id}>
              <line className={cls('seg', s.id)} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              {/* línea invisible más gruesa para que sea fácil tocarla */}
              <line className="hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} onPointerDown={pick(s.id)} />
              {label !== null && (
                <text
                  className={s.measure === undefined ? 'label approx' : 'label'}
                  x={(a.x + b.x) / 2}
                  y={(a.y + b.y) / 2 - fontSize / 2}
                  fontSize={fontSize}
                >
                  {label}
                </text>
              )}
            </g>
          )
        })}
        {plan.openings.map((o) => {
          const ends = openingEnds(plan, o)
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
          const label = circleLabel(plan, c.id, unit)
          const edge = { x: c.center.x + c.radius, y: c.center.y }
          return (
            <g key={c.id}>
              <circle className={cls('shape', c.id)} cx={c.center.x} cy={c.center.y} r={c.radius} />
              <line className="radius" x1={c.center.x} y1={c.center.y} x2={edge.x} y2={edge.y} />
              <circle className="hit" cx={c.center.x} cy={c.center.y} r={c.radius} onPointerDown={pick(c.id)} />
              {label !== null && (
                <text
                  className={c.measure === undefined ? 'label approx' : 'label'}
                  x={c.center.x + c.radius / 2}
                  y={c.center.y - fontSize / 2}
                  fontSize={fontSize}
                >
                  r {label}
                </text>
              )}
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
        {stroke && <Preview tool={tool} stroke={stroke} />}
      </svg>
      <button type="button" className="ui icon button fit-button" aria-label="Ajustar a pantalla" title="Ajustar a pantalla" onClick={fitToScreen}>
        <i className="expand icon" aria-hidden="true" />
      </button>
    </div>
  )
}

/** Posición del puntero en píxeles, relativa a la esquina del contenido del lienzo (sin el borde). */
function localPoint(el: Element, e: { clientX: number; clientY: number }): Vec {
  const rect = el.getBoundingClientRect()
  return { x: e.clientX - rect.left - el.clientLeft, y: e.clientY - rect.top - el.clientTop }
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
