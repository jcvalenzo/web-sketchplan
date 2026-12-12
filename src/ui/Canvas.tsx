import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { distance, openingEnds, planBounds, rectangleCorners } from '../domain/figures'
import type { Plan, Vec } from '../domain/plan'
import { circleLabel, segmentLabel } from '../domain/scale'
import type { DisplayUnit } from '../domain/units'
import type { Tool } from './ToolPanel'

/** Área visible mínima, en unidades del lienzo. Se agranda si el dibujo no cabe. */
const BASE_VIEW = { x: 0, y: 0, w: 10_000, h: 7_000 }
const MARGIN = 500

/** Herramientas en las que tocar un elemento lo elige (para seleccionarlo o borrarlo) en vez de dibujar. */
const PICK_TOOLS: Tool[] = ['select', 'erase', 'freehand']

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

  const view = viewFor(plan)
  const byId = new Map(plan.points.map((p) => [p.id, p]))
  const fontSize = view.w / 50
  const canPick = PICK_TOOLS.includes(tool)

  function pick(id: string) {
    if (!canPick) return undefined
    return (e: PointerEvent) => {
      e.stopPropagation()
      onPick(id)
    }
  }

  const cls = (base: string, id: string) =>
    conflictIds.includes(id) ? `${base} conflict` : id === selectedId ? `${base} selected` : base

  function toPlan(e: PointerEvent): { p: Vec; unitsPerPx: number } | null {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null
    return { p: { x: p.x, y: p.y }, unitsPerPx: 1 / ctm.a }
  }

  function handleDown(e: PointerEvent<SVGSVGElement>) {
    if (!e.isPrimary) return
    const hit = toPlan(e)
    if (!hit) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setStroke([hit.p])
  }

  function handleMove(e: PointerEvent<SVGSVGElement>) {
    if (!stroke || !e.isPrimary) return
    const hit = toPlan(e)
    if (hit) setStroke([...stroke, hit.p])
  }

  function handleUp(e: PointerEvent<SVGSVGElement>) {
    if (!stroke || !e.isPrimary) return
    const hit = toPlan(e)
    setStroke(null)
    if (hit) onGesture([...stroke, hit.p], hit.unitsPerPx)
  }

  return (
    <svg
      ref={svgRef}
      className={`canvas tool-${tool}`}
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={() => setStroke(null)}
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
    default:
      return null
  }
}

function viewFor(plan: Plan) {
  const bounds = planBounds(plan)
  if (!bounds) return BASE_VIEW
  const x = Math.min(BASE_VIEW.x, bounds.minX - MARGIN)
  const y = Math.min(BASE_VIEW.y, bounds.minY - MARGIN)
  const right = Math.max(BASE_VIEW.x + BASE_VIEW.w, bounds.maxX + MARGIN)
  const bottom = Math.max(BASE_VIEW.y + BASE_VIEW.h, bounds.maxY + MARGIN)
  return { x, y, w: right - x, h: bottom - y }
}
