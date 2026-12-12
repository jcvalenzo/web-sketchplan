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
import type { Preferences } from '../domain/preferences'
import { TOOL_HELP } from '../domain/tools'
import { addPolyline, clearPlan, createEmptyPlan, isEmptyPlan } from '../domain/plan'
import type { Plan, Vec } from '../domain/plan'
import { applyMeasure } from '../domain/scale'
import { EMPTY_SELECTION, movePoints, selectInRect } from '../domain/selection'
import { simplifyStroke } from '../domain/simplify'
import { straighten } from '../domain/straighten'
import { isDisplayUnit } from '../domain/units'
import type { DisplayUnit } from '../domain/units'
import { Canvas } from './Canvas'
import { ConfirmModal } from './ConfirmModal'
import { MeasurePanel } from './MeasurePanel'
import { loadPreferences, savePreferences } from './storage'
import { TextPanel } from './TextPanel'
import { TOOLS, ToolPanel, toolForKey } from './ToolPanel'
import type { Tool } from './ToolPanel'

/** Tolerancia de simplificación y distancia para cerrar un trazo, en píxeles de pantalla. */
const SIMPLIFY_PX = 8
const CLOSE_PX = 25
/** Distancia máxima (px) entre el toque y una línea para colocar una puerta o ventana. */
const HIT_PX = 12
/** Los planos todavía no tienen nombre ni se guardan: se muestra uno fijo. */
const DRAWING_NAME = 'Sin título'
/** Atajo del interruptor "Ajustar a cuadrícula". */
const SNAP_KEY = 'A'

interface AppProps {
  /** Plano inicial; por defecto vacío. */
  initialPlan?: Plan
}

export function App({ initialPlan }: AppProps) {
  const [history, setHistory] = useState(() => createHistory<Plan>(initialPlan ?? createEmptyPlan()))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [group, setGroup] = useState(EMPTY_SELECTION)
  const [conflicts, setConflicts] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [unit, setUnit] = useState<DisplayUnit>('auto')
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [tool, setTool] = useState<Tool>('freehand')
  const [prefs, setPrefs] = useState(loadPreferences)
  /** Cada vez que se pide editar una medida desde el lienzo, el panel se vuelve a montar con el foco en el campo. */
  const [measureEdit, setMeasureEdit] = useState(0)

  const plan = history.present
  const segment = plan.segments.find((s) => s.id === selectedId)
  const circle = plan.circles.find((c) => c.id === selectedId)
  const opening = plan.openings.find((o) => o.id === selectedId)
  const text = plan.texts.find((t) => t.id === selectedId)
  // Ids que ya no existen (por deshacer o borrar) no se cuentan.
  const groupPoints = group.pointIds.filter((id) => plan.points.some((p) => p.id === id)).length
  const groupSegments = group.segmentIds.filter((id) => plan.segments.some((s) => s.id === id)).length

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (confirmingClear || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      if (e.key.toUpperCase() === SNAP_KEY) {
        setPrefs((p) => ({ ...p, snap: !p.snap }))
        return
      }
      const next = toolForKey(e.key)
      if (next) setTool(next)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [confirmingClear])

  useEffect(() => savePreferences(prefs), [prefs])

  function setPref<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setPrefs((p) => ({ ...p, [key]: value }))
  }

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

  function handleGesture(points: Vec[], unitsPerPx: number, raw: Vec[]) {
    const first = points[0]
    const last = points[points.length - 1]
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
      case 'window': {
        // Si el punto ajustado queda lejos de toda línea, se usa el punto tocado.
        const placed = addOpening(plan, tool, first, HIT_PX * unitsPerPx)
        return apply(placed.ok ? placed : addOpening(plan, tool, raw[0], HIT_PX * unitsPerPx))
      }
      case 'text':
        apply(addText(plan, first, 'Texto'))
        return setMessage('Escribe el texto en el panel de propiedades.')
      case 'select':
        return isTap ? clearSelection() : handleSelectRect(first, last)
      case 'erase':
        return clearSelection()
    }
  }

  function clearSelection() {
    setSelectedId(null)
    setGroup(EMPTY_SELECTION)
  }

  /** Rectángulo de selección: si queda una sola línea, también se abre su medida. */
  function handleSelectRect(a: Vec, b: Vec) {
    const sel = selectInRect(plan, a, b)
    setGroup(sel)
    setSelectedId(sel.segmentIds.length === 1 ? sel.segmentIds[0] : null)
  }

  function handleMove(pointIds: string[], delta: Vec) {
    const result = movePoints(plan, pointIds, delta)
    if (result.ok) {
      commit(result.plan)
    } else {
      setConflicts(result.conflicts)
      setMessage('Ese movimiento no calza con las medidas (marcadas en rojo). El plano no se modificó.')
    }
  }

  function handleStroke(raw: Vec[], unitsPerPx: number) {
    const { vertices, closed } = simplifyStroke(raw, SIMPLIFY_PX * unitsPerPx, CLOSE_PX * unitsPerPx)
    const tooShort = vertices.length < 2 || distance(vertices[0], vertices[1]) < SIMPLIFY_PX * unitsPerPx
    if (tooShort) {
      // Un toque sin trazo sobre el fondo quita la selección.
      clearSelection()
      return
    }
    commit(addPolyline(plan, vertices, closed))
  }

  function handleEditMeasure(segmentId: string) {
    setSelectedId(segmentId)
    setMeasureEdit((n) => n + 1)
  }

  function handlePick(id: string) {
    setMeasureEdit(0)
    setGroup(EMPTY_SELECTION)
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
    clearSelection()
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
        <div className="topbar-title">
          <h1 className="app-name">{APP_NAME}</h1>
          <span className="drawing-name" title="Nombre del dibujo">
            {DRAWING_NAME}
          </span>
        </div>
        <div className="topbar-group">
          <BarButton icon="undo" label="Deshacer" onClick={() => step(undo)} disabled={!history.past.length} />
          <BarButton icon="redo" label="Rehacer" onClick={() => step(redo)} disabled={!history.future.length} />
          <BarButton icon="magic" label="Enderezar" onClick={handleStraighten} disabled={!plan.segments.length} />
          <select
            className="ui compact selection dropdown"
            aria-label="Unidad del plano"
            title="Unidad del plano"
            value={unit}
            onChange={(e) => setUnit(isDisplayUnit(e.target.value) ? e.target.value : 'auto')}
          >
            <option value="auto">auto</option>
            <option value="cm">cm</option>
            <option value="m">m</option>
          </select>
          <BarButton icon="trash alternate" label="Limpiar todo" onClick={() => setConfirmingClear(true)} disabled={isEmptyPlan(plan)} />
        </div>
        <div className="topbar-group">
          <BarSwitch icon="th" label="Mostrar cuadrícula" checked={prefs.showGrid} onChange={(v) => setPref('showGrid', v)} />
          <BarSwitch
            icon="magnet"
            label="Ajustar a cuadrícula"
            shortcut={SNAP_KEY}
            checked={prefs.snap}
            onChange={(v) => setPref('snap', v)}
          />
          {/* Guardar todavía no existe: el botón queda visible pero desactivado. */}
          <button type="button" className="ui button save-button" disabled aria-label="Guardar (próximamente)" title="Guardar (próximamente)">
            <i className="save icon" aria-hidden="true" /> <span className="btn-text">Guardar</span>{' '}
            <span className="soon">Próximamente</span>
          </button>
        </div>
      </header>
      <p className="help-line" aria-live="polite">
        <strong>{TOOLS.find((t) => t.id === tool)?.label}:</strong> {TOOL_HELP[tool]}
      </p>
      <main className="canvas-area">
        <Canvas
          plan={plan}
          unit={unit}
          tool={tool}
          selectedId={selectedId}
          group={group}
          conflictIds={conflicts}
          showGrid={prefs.showGrid}
          snap={prefs.snap}
          onGesture={handleGesture}
          onPick={handlePick}
          onEditMeasure={handleEditMeasure}
          onMove={handleMove}
        />
      </main>
      <section className="ui segment props" aria-labelledby="props-title">
        <h2 id="props-title" className="ui small header">
          Propiedades
        </h2>
        {groupPoints > 1 && (
          <p className="hint">
            {groupPoints} vértices y {groupSegments} {groupSegments === 1 ? 'línea seleccionada' : 'líneas seleccionadas'}. Arrastra
            una para mover todo junto.
          </p>
        )}
        {!segment && !circle && !opening && !text && groupPoints <= 1 && (
          <p className="hint">Selecciona una línea, círculo, puerta, ventana o texto para editarlo.</p>
        )}
      {segment && (
        <MeasurePanel
          key={`${segment.id}:${measureEdit}`}
          current={segment.measure}
          unit={unit}
          autoFocus={measureEdit > 0}
          onSave={(mm) => handleMeasure(segment.id, mm)}
        />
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

interface BarSwitchProps {
  icon: string
  label: string
  checked: boolean
  /** Tecla que lo alterna, si tiene. */
  shortcut?: string
  onChange: (checked: boolean) => void
}

/** Interruptor de la barra superior. El estado se ve por el ícono de encendido/apagado, no solo por el color. */
function BarSwitch({ icon, label, checked, shortcut, onChange }: BarSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={shortcut ? `${label} (${shortcut})` : label}
      className="ui icon button switch"
      onClick={() => onChange(!checked)}
    >
      <i className={`${icon} icon`} aria-hidden="true" /> <span className="btn-text">{label}</span>{' '}
      <i className={checked ? 'toggle on icon' : 'toggle off icon'} aria-hidden="true" />
    </button>
  )
}
