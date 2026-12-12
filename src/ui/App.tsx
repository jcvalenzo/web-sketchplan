import { useState } from 'react'
import { APP_NAME } from '../appName'
import { createHistory, push, redo, undo } from '../domain/history'
import { addPolyline, createEmptyPlan, setMeasure } from '../domain/plan'
import type { Plan, Vec } from '../domain/plan'
import { simplifyStroke } from '../domain/simplify'
import { straighten } from '../domain/straighten'
import { Canvas } from './Canvas'
import { MeasurePanel } from './MeasurePanel'

/** Tolerancia de simplificación y distancia para cerrar un trazo, en píxeles de pantalla. */
const SIMPLIFY_PX = 8
const CLOSE_PX = 25

export function App() {
  const [history, setHistory] = useState(() => createHistory<Plan>(createEmptyPlan()))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)

  const plan = history.present
  const selected = plan.segments.find((s) => s.id === selectedId)

  function commit(next: Plan) {
    setHistory((h) => push(h, next))
    setConflicts([])
    setMessage(null)
  }

  function handleStroke(raw: Vec[], mmPerPx: number) {
    const { vertices, closed } = simplifyStroke(raw, SIMPLIFY_PX * mmPerPx, CLOSE_PX * mmPerPx)
    const tooShort = vertices.length < 2 || Math.hypot(vertices[1].x - vertices[0].x, vertices[1].y - vertices[0].y) < SIMPLIFY_PX * mmPerPx
    if (tooShort) {
      // Un toque sin trazo sobre el fondo quita la selección.
      setSelectedId(null)
      return
    }
    commit(addPolyline(plan, vertices, closed))
  }

  function handleStraighten() {
    const result = straighten(plan)
    if (result.ok) {
      commit(result.plan)
      setMessage('Plano enderezado.')
    } else {
      setConflicts(result.conflicts)
      setMessage('Hay medidas incompatibles (marcadas en rojo). Corrígelas; el plano no se modificó.')
    }
  }

  function step(fn: typeof undo) {
    setHistory((h) => fn(h))
    setConflicts([])
    setMessage(null)
  }

  return (
    <main className="app">
      <header className="toolbar">
        <h1>{APP_NAME}</h1>
        <button onClick={() => step(undo)} disabled={!history.past.length}>
          Deshacer
        </button>
        <button onClick={() => step(redo)} disabled={!history.future.length}>
          Rehacer
        </button>
        <button onClick={handleStraighten} disabled={!plan.segments.length}>
          Enderezar
        </button>
      </header>
      {selected && (
        <MeasurePanel key={selected.id} current={selected.measure} onSave={(mm) => commit(setMeasure(plan, selected.id, mm))} />
      )}
      {message && (
        <p className={conflicts.length ? 'notice warn' : 'notice'} role="status">
          {message}
        </p>
      )}
      <Canvas plan={plan} selectedId={selected?.id ?? null} conflictIds={conflicts} onStroke={handleStroke} onSelect={setSelectedId} />
    </main>
  )
}
