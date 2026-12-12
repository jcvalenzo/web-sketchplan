import { useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Plan, Vec } from '../domain/plan'
import { formatMeasure } from '../domain/units'

/** Área visible mínima: 10 m × 7 m. Se agranda si el dibujo no cabe. */
const BASE_VIEW = { x: 0, y: 0, w: 10_000, h: 7_000 }
const MARGIN_MM = 500

interface CanvasProps {
  plan: Plan
  selectedId: string | null
  conflictIds: string[]
  /** Trazo terminado, en mm, y cuántos mm mide un píxel de pantalla. */
  onStroke: (points: Vec[], mmPerPx: number) => void
  onSelect: (segmentId: string) => void
}

export function Canvas({ plan, selectedId, conflictIds, onStroke, onSelect }: CanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [stroke, setStroke] = useState<Vec[] | null>(null)

  const view = viewFor(plan)
  const byId = new Map(plan.points.map((p) => [p.id, p]))
  const fontSize = view.w / 50

  function toPlan(e: PointerEvent): { p: Vec; mmPerPx: number } | null {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null
    return { p: { x: p.x, y: p.y }, mmPerPx: 1 / ctm.a }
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
    if (hit) onStroke(stroke, hit.mmPerPx)
  }

  return (
    <svg
      ref={svgRef}
      className="canvas"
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
        const cls = conflictIds.includes(s.id) ? 'seg conflict' : s.id === selectedId ? 'seg selected' : 'seg'
        return (
          <g key={s.id}>
            <line className={cls} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
            {/* línea invisible más gruesa para que sea fácil tocarla */}
            <line
              className="hit"
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              onPointerDown={(e) => {
                e.stopPropagation()
                onSelect(s.id)
              }}
            />
            {s.measure !== undefined && (
              <text className="label" x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - fontSize / 2} fontSize={fontSize}>
                {formatMeasure(s.measure)}
              </text>
            )}
          </g>
        )
      })}
      {stroke && <polyline className="stroke" points={stroke.map((p) => `${p.x},${p.y}`).join(' ')} />}
    </svg>
  )
}

function viewFor(plan: Plan) {
  if (!plan.points.length) return BASE_VIEW
  const xs = plan.points.map((p) => p.x)
  const ys = plan.points.map((p) => p.y)
  const x = Math.min(BASE_VIEW.x, Math.min(...xs) - MARGIN_MM)
  const y = Math.min(BASE_VIEW.y, Math.min(...ys) - MARGIN_MM)
  const right = Math.max(BASE_VIEW.x + BASE_VIEW.w, Math.max(...xs) + MARGIN_MM)
  const bottom = Math.max(BASE_VIEW.y + BASE_VIEW.h, Math.max(...ys) + MARGIN_MM)
  return { x, y, w: right - x, h: bottom - y }
}
