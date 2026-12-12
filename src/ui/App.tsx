import { useCallback, useState } from 'react'
import { addCircle, addOpening, addRectangle, addText, distance, removeElement } from '../domain/figures'
import type { EditResult } from '../domain/figures'
import { createHistory, push, redo, undo } from '../domain/history'
import { addPolyline, clearPlan, createEmptyPlan, isEmptyPlan } from '../domain/plan'
import type { Plan, Vec } from '../domain/plan'
import { applyMeasure } from '../domain/scale'
import { EMPTY_SELECTION, movePoints, selectInRect } from '../domain/selection'
import { simplifyStroke } from '../domain/simplify'
import { straighten } from '../domain/straighten'
import { TOOL_INFO } from '../domain/tools'
import type { Tool } from '../domain/tools'
import type { DisplayUnit } from '../domain/units'
import { Canvas } from './Canvas'
import { ConfirmModal } from './ConfirmModal'
import { PropertiesPanel } from './PropertiesPanel'
import { ToolPanel } from './ToolPanel'
import { TopBar } from './TopBar'
import { usePreferences } from './usePreferences'
import { useShortcuts } from './useShortcuts'

/** Tolerancia de simplificación y distancia para cerrar un trazo, en píxeles de pantalla. */
const SIMPLIFY_PX = 8
const CLOSE_PX = 25
/** Distancia máxima (px) entre el toque y una línea para colocar una puerta o ventana. */
const HIT_PX = 12

interface AppProps {
  /** Plano inicial; por defecto vacío. */
  initialPlan?: Plan
}

/**
 * Coordina el estado del editor: el plano con su historial, la selección y los mensajes.
 * Las reglas del plano están en src/domain; aquí solo se aplican sus resultados.
 */
export function App({ initialPlan }: AppProps) {
  const [history, setHistory] = useState(() => createHistory<Plan>(initialPlan ?? createEmptyPlan()))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [group, setGroup] = useState(EMPTY_SELECTION)
  const [conflicts, setConflicts] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [unit, setUnit] = useState<DisplayUnit>('auto')
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [tool, setTool] = useState<Tool>('freehand')
  /** Cada vez que se pide editar una medida desde el lienzo, el panel se vuelve a montar con el foco en el campo. */
  const [measureEdit, setMeasureEdit] = useState(0)
  const { prefs, setPref, togglePref } = usePreferences()

  const plan = history.present
  const toggleSnap = useCallback(() => togglePref('snap'), [togglePref])
  useShortcuts(!confirmingClear, { onTool: setTool, onToggleSnap: toggleSnap })

  /** Guarda un nuevo estado del plano en el historial y limpia los avisos. */
  function commit(next: Plan) {
    setHistory((h) => push(h, next))
    setConflicts([])
    setMessage(null)
  }

  /** Muestra por qué no se aplicó un cambio, marcando en rojo los elementos en conflicto si los hay. */
  function fail(text: string, conflictIds: string[] = []) {
    setConflicts(conflictIds)
    setMessage(text)
  }

  /** Aplica el resultado de una edición del dominio; si crea un elemento, lo selecciona. */
  function apply(result: EditResult) {
    if (!result.ok) return fail(result.error)
    commit(result.plan)
    if (result.id) setSelectedId(result.id)
  }

  function clearSelection() {
    setSelectedId(null)
    setGroup(EMPTY_SELECTION)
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

  /** Rectángulo de selección: si queda una sola línea, también se abre su medida. */
  function handleSelectRect(a: Vec, b: Vec) {
    const sel = selectInRect(plan, a, b)
    setGroup(sel)
    setSelectedId(sel.segmentIds.length === 1 ? sel.segmentIds[0] : null)
  }

  function handleMove(pointIds: string[], delta: Vec) {
    const result = movePoints(plan, pointIds, delta)
    if (!result.ok) {
      return fail('Ese movimiento no calza con las medidas (marcadas en rojo). El plano no se modificó.', result.conflicts)
    }
    commit(result.plan)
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
    if (!result.ok) {
      return fail('Hay medidas incompatibles (marcadas en rojo). Corrígelas; el plano no se modificó.', result.conflicts)
    }
    commit(result.plan)
    setMessage('Plano enderezado.')
  }

  function handleMeasure(segmentId: string, mm: number | undefined) {
    const result = applyMeasure(plan, segmentId, mm)
    if (result.ok) return commit(result.plan)
    if (result.reason === 'conflict') {
      return fail('Esa medida no calza con otras (marcadas en rojo). El plano no se modificó.', result.conflicts)
    }
    fail('Medida no válida para este segmento.')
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
      <TopBar
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        canStraighten={plan.segments.length > 0}
        canClear={!isEmptyPlan(plan)}
        unit={unit}
        prefs={prefs}
        onUndo={() => step(undo)}
        onRedo={() => step(redo)}
        onStraighten={handleStraighten}
        onClear={() => setConfirmingClear(true)}
        onUnitChange={setUnit}
        onPrefChange={setPref}
      />
      <p className="help-line" aria-live="polite">
        <strong>{TOOL_INFO[tool].label}:</strong> {TOOL_INFO[tool].help}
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
      <PropertiesPanel
        plan={plan}
        selectedId={selectedId}
        group={group}
        unit={unit}
        measureEdit={measureEdit}
        message={message}
        isError={conflicts.length > 0}
        onSegmentMeasure={handleMeasure}
        onEdit={apply}
      />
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
