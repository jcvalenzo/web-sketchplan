import { useEffect, useState } from 'react'
import { APP_NAME } from '../appName'
import {
  addCircle,
  addOpening,
  addRectangle,
  addText,
  distance,
  removeElement,
  setCircleMeasure,
  setOpeningWidth,
  setText,
} from '../domain/figures'
import type { EditResult } from '../domain/figures'
import { createHistory, push, redo, undo } from '../domain/history'
import { addPolyline, clearPlan, createEmptyPlan, isEmptyPlan } from '../domain/plan'
import type { Plan, Vec } from '../domain/plan'
import { applyMeasure } from '../domain/scale'
import { simplifyStroke } from '../domain/simplify'
import { straighten } from '../domain/straighten'
import { isDisplayUnit } from '../domain/units'
import type { DisplayUnit } from '../domain/units'
import { Canvas } from './Canvas'
import { ConfirmModal } from './ConfirmModal'
import { MeasurePanel } from './MeasurePanel'
import { TextPanel } from './TextPanel'
import { ToolPanel, toolForKey } from './ToolPanel'
import type { Tool } from './ToolPanel'

/** Tolerancia de simplificación y distancia para cerrar un trazo, en píxeles de pantalla. */
const SIMPLIFY_PX = 8
const CLOSE_PX = 25
/** Distancia máxima (px) entre el toque y una línea para colocar una puerta o ventana. */
const HIT_PX = 12

interface AppProps {
  /** Plano inicial; por defecto vacío. */
  initialPlan?: Plan
}

export function App({ initialPlan }: AppProps) {
  const [history, setHistory] = useState(() => createHistory<Plan>(initialPlan ?? createEmptyPlan()))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [unit, setUnit] = useState<DisplayUnit>('auto')
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [tool, setTool] = useState<Tool>('freehand')

  const plan = history.present
  const segment = plan.segments.find((s) => s.id === selectedId)
  const circle = plan.circles.find((c) => c.id === selectedId)
  const opening = plan.openings.find((o) => o.id === selectedId)
  const text = plan.texts.find((t) => t.id === selectedId)

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (confirmingClear || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      const next = toolForKey(e.key)
      if (next) setTool(next)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [confirmingClear])

  function commit(next: Plan) {
    setHistory((h) => push(h, next))
    setConflicts([])
    setMessage(null)
  }

  /** Aplica el resultado de una edición del dominio; si crea un elemento, lo selecciona. */
  function apply(result: EditResult) {
    if (!result.ok) {
      setConflicts([])
      setMessage(result.error)
      return
    }
    commit(result.plan)
    if (result.id) setSelectedId(result.id)
  }

  function handleGesture(raw: Vec[], unitsPerPx: number) {
    const first = raw[0]
    const last = raw[raw.length - 1]
    const isTap = distance(first, last) < SIMPLIFY_PX * unitsPerPx
    switch (tool) {
      case 'freehand':
        return handleStroke(raw, unitsPerPx)
      case 'line':
        return isTap ? setSelectedId(null) : commit(addPolyline(plan, [first, last], false))
      case 'rect':
        return isTap ? setSelectedId(null) : apply(addRectangle(plan, first, last))
      case 'circle':
        return isTap ? setSelectedId(null) : apply(addCircle(plan, first, distance(first, last)))
      case 'door':
      case 'window':
        return apply(addOpening(plan, tool, first, HIT_PX * unitsPerPx))
      case 'text':
        apply(addText(plan, first, 'Texto'))
        return setMessage('Escribe el texto en el panel de propiedades.')
      case 'select':
      case 'erase':
        return setSelectedId(null)
    }
  }

  function handleStroke(raw: Vec[], unitsPerPx: number) {
    const { vertices, closed } = simplifyStroke(raw, SIMPLIFY_PX * unitsPerPx, CLOSE_PX * unitsPerPx)
    const tooShort = vertices.length < 2 || distance(vertices[0], vertices[1]) < SIMPLIFY_PX * unitsPerPx
    if (tooShort) {
      // Un toque sin trazo sobre el fondo quita la selección.
      setSelectedId(null)
      return
    }
    commit(addPolyline(plan, vertices, closed))
  }

  function handlePick(id: string) {
    if (tool === 'erase') {
      commit(removeElement(plan, id))
      if (id === selectedId) setSelectedId(null)
    } else {
      setSelectedId(id)
    }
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

  function handleMeasure(segmentId: string, mm: number | undefined) {
    const result = applyMeasure(plan, segmentId, mm)
    if (result.ok) {
      commit(result.plan)
    } else if (result.reason === 'conflict') {
      setConflicts(result.conflicts)
      setMessage('Esa medida no calza con otras (marcadas en rojo). El plano no se modificó.')
    } else {
      setConflicts([])
      setMessage('Medida no válida para este segmento.')
    }
  }

  function handleClear() {
    commit(clearPlan(plan))
    setSelectedId(null)
    setConfirmingClear(false)
    setMessage('Plano borrado. Puedes recuperarlo con "Deshacer".')
  }

  function step(fn: typeof undo) {
    setHistory((h) => fn(h))
    setConflicts([])
    setMessage(null)
  }

  return (
    <div className="app">
      <header className="topbar">
        <h1 className="app-name">{APP_NAME}</h1>
        <BarButton icon="undo" label="Deshacer" onClick={() => step(undo)} disabled={!history.past.length} />
        <BarButton icon="redo" label="Rehacer" onClick={() => step(redo)} disabled={!history.future.length} />
        <BarButton icon="magic" label="Enderezar" onClick={handleStraighten} disabled={!plan.segments.length} />
        <select
          className="ui compact selection dropdown"
          aria-label="Unidad del plano"
          value={unit}
          onChange={(e) => setUnit(isDisplayUnit(e.target.value) ? e.target.value : 'auto')}
        >
          <option value="auto">Unidad: auto</option>
          <option value="cm">Unidad: cm</option>
          <option value="m">Unidad: m</option>
        </select>
        <BarButton icon="trash alternate" label="Limpiar todo" onClick={() => setConfirmingClear(true)} disabled={isEmptyPlan(plan)} />
      </header>
      <main className="canvas-area">
        <Canvas
          plan={plan}
          unit={unit}
          tool={tool}
          selectedId={selectedId}
          conflictIds={conflicts}
          onGesture={handleGesture}
          onPick={handlePick}
        />
      </main>
      <section className="ui segment props" aria-labelledby="props-title">
        <h2 id="props-title" className="ui small header">
          Propiedades
        </h2>
        {!segment && !circle && !opening && !text && (
          <p className="hint">Selecciona una línea, círculo, puerta, ventana o texto para editarlo.</p>
        )}
      {segment && (
        <MeasurePanel key={segment.id} current={segment.measure} unit={unit} onSave={(mm) => handleMeasure(segment.id, mm)} />
      )}
      {circle && (
        <MeasurePanel
          key={circle.id}
          label="Radio"
          current={circle.measure}
          unit={unit}
          onSave={(mm) => apply(setCircleMeasure(plan, circle.id, mm))}
        />
      )}
      {opening && (
        <MeasurePanel
          key={opening.id}
          label="Ancho"
          removable={false}
          current={opening.width}
          unit={unit}
          onSave={(mm) => apply(setOpeningWidth(plan, opening.id, mm))}
        />
      )}
      {text && <TextPanel key={text.id} current={text.text} onSave={(value) => apply(setText(plan, text.id, value))} />}
        <div role="status">
          {message && <div className={conflicts.length ? 'ui small negative message' : 'ui small info message'}>{message}</div>}
        </div>
      </section>
      <ToolPanel active={tool} onChange={setTool} />
      {confirmingClear && (
        <ConfirmModal
          title="¿Limpiar todo?"
          message="Se borrarán todos los puntos, líneas, figuras, textos, medidas y la escala. Podrás recuperarlo con «Deshacer»."
          confirmLabel="Borrar todo"
          onConfirm={handleClear}
          onCancel={() => setConfirmingClear(false)}
        />
      )}
    </div>
  )
}

interface BarButtonProps {
  icon: string
  label: string
  onClick: () => void
  disabled?: boolean
}

/** Botón de la barra superior: en pantallas angostas solo se ve el ícono (el nombre sigue en aria-label). */
function BarButton({ icon, label, onClick, disabled }: BarButtonProps) {
  return (
    <button type="button" className="ui icon button" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <i className={`${icon} icon`} aria-hidden="true" /> <span className="btn-text">{label}</span>
    </button>
  )
}
