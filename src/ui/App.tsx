import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { addCircle, addOpening, addRectangle, addText, distance, removeElement } from '../domain/figures'
import type { EditResult } from '../domain/figures'
import { createHistory, push, redo, undo } from '../domain/history'
import { addPolyline, clearPlan, createEmptyPlan, isEmptyPlan, isLocked } from '../domain/plan'
import type { Plan, Vec } from '../domain/plan'
import { applyMeasure } from '../domain/scale'
import { EMPTY_SELECTION, movePoints, selectInRect } from '../domain/selection'
import { classifyGesture } from '../domain/gesture'
import { makeAxis, setMeasureLock, splitSegment } from '../domain/segmentActions'
import type { ActionResult, QuickAction } from '../domain/segmentActions'
import { measureProgress, modeAllows, nextToMeasure, previousInWalk, saveAndNext } from '../domain/measureWalk'
import { simplifyStroke } from '../domain/simplify'
import { CLOSE_PX, OPENING_HIT_PX, SIMPLIFY_PX } from '../domain/tolerances'
import { straighten } from '../domain/straighten'
import { TOOL_INFO } from '../domain/tools'
import type { Tool } from '../domain/tools'
import type { DisplayUnit } from '../domain/units'
import { Canvas } from './Canvas'
import { canExport, DEFAULT_TITLE } from '../domain/export/scene'
import { safeFileName } from '../domain/export/fileName'
import { checkProjectFile, parseProject, serializeProject } from '../domain/project'
import { ConfirmModal } from './ConfirmModal'
import { ExportDialog } from './ExportDialog'
import { MeasureWalkPanel } from './MeasureWalkPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { QuickActionsBar } from './QuickActionsBar'
import { ToolPanel } from './ToolPanel'
import { TopBar } from './TopBar'
import { usePreferences } from './usePreferences'
import { useShortcuts } from './useShortcuts'
import { useAutosave } from './useAutosave'
import {
  clearDraft,
  loadDraft,
  loadMode,
  loadPenOnly,
  loadTheme,
  loadWallSettings,
  saveMode,
  savePenOnly,
  saveTheme,
  saveWallSettings,
} from './storage'
import { Walls3DPanel } from './Walls3DPanel'
import type { WallSettings } from '../domain/walls3d'
import { initialTheme } from '../domain/theme'
import type { Theme } from '../domain/theme'
import { downloadBlob } from './export/download'

/** Vista 3D con three.js: se descarga solo al entrar al modo 3D. */
const View3D = lazy(() => import('./View3D'))

const PEN_NOTICE =
  'Se detectó un lápiz: «Solo lápiz para dibujar» quedó activado. Con el dedo solo mueves la vista; puedes desactivarlo arriba.'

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
  /** Mensaje del panel; `error` lo muestra como problema aunque no haya elementos en conflicto. */
  const [message, setMessageState] = useState<{ text: string; error: boolean } | null>(null)
  const [unit, setUnit] = useState<DisplayUnit>('auto')
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [exporting, setExporting] = useState(false)
  /** Segmento con medida que se va a dividir: se pide confirmación porque la medida se quita. */
  const [confirmingSplit, setConfirmingSplit] = useState<string | null>(null)
  /** Plano guardado en el navegador que se ofrece recuperar al abrir (no si se pasa un plano inicial). */
  const [draft, setDraft] = useState<Plan | null>(() => (initialPlan ? null : loadDraft()))
  const [tool, setTool] = useState<Tool>('freehand')
  const [mode, setMode] = useState(loadMode)
  // Sin elección guardada se sigue al sistema; solo se guarda cuando se elige con el botón.
  const [theme, setThemeState] = useState<Theme>(() =>
    initialTheme(loadTheme(), window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false),
  )
  // Antes de pintar, para que no se vea un instante el otro tema. La barra del sistema (app instalada) usa el fondo.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()
    if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg)
  }, [theme])
  const [wallSettings, setWallSettingsState] = useState(loadWallSettings)
  /** "Solo lápiz para dibujar"; null = nunca se decidió (se activa sola al detectar un lápiz por primera vez). */
  const [penOnly, setPenOnlyState] = useState(loadPenOnly)
  /** Aviso de que "Solo lápiz" se activó solo: queda hasta el siguiente toque del lápiz (el primer trazo borraría un mensaje común). */
  const [penNotice, setPenNotice] = useState(false)
  useEffect(() => saveMode(mode), [mode])
  /** Cada vez que se pide editar una medida desde el lienzo, el panel se vuelve a montar con el foco en el campo. */
  const [measureEdit, setMeasureEdit] = useState(0)
  const { prefs, setPref, togglePref } = usePreferences()

  const plan = history.present
  const measuring = mode === 'measure'
  const viewing3d = mode === '3d'
  // En Medir, el muro que se mide: el segmento elegido o, si no hay, el primero sin medida del recorrido.
  const walkId = measuring ? (plan.segments.some((s) => s.id === selectedId) ? selectedId : nextToMeasure(plan, null)) : null
  const toggleSnap = useCallback(() => togglePref('snap'), [togglePref])
  // En Medir no hay herramientas: sus atajos no hacen nada.
  const chooseTool = useCallback((t: Tool) => mode === 'draw' && setTool(t), [mode])
  // El atajo llama siempre a la versión actual de handleAction (que usa el plano y la selección de este render).
  const actionRef = useRef<(action: QuickAction) => boolean>(() => false)
  useEffect(() => {
    actionRef.current = handleAction
  })
  const onAction = useCallback((action: QuickAction) => actionRef.current(action), [])
  useShortcuts(!confirmingClear && !exporting && !draft && !confirmingSplit, {
    onTool: chooseTool,
    onToggleSnap: toggleSnap,
    onMode: setMode,
    onAction,
  })
  /** Segmento elegido en Dibujar: muestra la barra de acciones rápidas. */
  const actionSegment = mode !== 'draw' ? undefined : plan.segments.find((s) => s.id === selectedId)
  // Mientras se pregunta si recuperar, no se guarda: el plano vacío borraría la copia.
  useAutosave(plan, !draft, (problem) =>
    setMessage(
      problem === 'quota'
        ? 'No queda espacio en el navegador para guardar la copia automática. Usa «Guardar proyecto» para descargar el plano y no perderlo.'
        : 'Este navegador no permite guardar una copia automática. Usa «Guardar proyecto» para descargar el plano.',
      true,
    ),
  )

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setThemeState(next)
    saveTheme(next)
  }

  function setWallSettings(settings: WallSettings) {
    setWallSettingsState(settings)
    saveWallSettings(settings)
  }

  function setPenOnly(on: boolean) {
    setPenOnlyState(on)
    savePenOnly(on)
    setPenNotice(false)
  }

  /** Cada vez que se apoya un lápiz. La primera vez (sin preferencia guardada) activa "Solo lápiz" y lo avisa. */
  function handlePenDetected() {
    if (penOnly !== null) return setPenNotice(false)
    setPenOnly(true)
    setPenNotice(true)
  }

  function setMessage(text: string | null, error = false) {
    setMessageState(text === null ? null : { text, error })
  }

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
    if (!modeAllows(mode, 'draw')) return
    const first = points[0]
    const last = points[points.length - 1]
    const isTap = classifyGesture(first, last, unitsPerPx) === 'tap'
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
        const placed = addOpening(plan, tool, first, OPENING_HIT_PX * unitsPerPx)
        return apply(placed.ok ? placed : addOpening(plan, tool, raw[0], OPENING_HIT_PX * unitsPerPx))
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
    if (!modeAllows(mode, 'move')) return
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
    if (measuring) {
      // En Medir solo se eligen muros.
      if (plan.segments.some((s) => s.id === id)) setSelectedId(id)
    } else if (tool === 'erase' && modeAllows(mode, 'erase')) {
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

  /** Medir: guarda la medida del muro actual y pasa al siguiente sin medida. Si no calza, no avanza. */
  function handleWalkSave(mm: number) {
    if (!walkId) return
    const result = saveAndNext(plan, walkId, mm)
    if (!result.ok) {
      if (result.reason === 'conflict') {
        return fail('Esa medida no calza con otras (marcadas en rojo). El plano no se modificó.', result.conflicts)
      }
      return fail('Medida no válida para este segmento.')
    }
    commit(result.plan)
    setSelectedId(result.next)
  }

  /** Medir: "Saltar" y "Anterior" solo cambian el muro elegido; el plano no cambia. */
  function walkTo(id: string | null) {
    setConflicts([])
    setMessage(null)
    setSelectedId(id)
  }

  /** Resultado de una acción rápida: una entrada de deshacer, o el aviso con los segmentos en conflicto. */
  function applyAction(result: ActionResult) {
    if (!result.ok) return fail(result.error, result.conflicts)
    if (result.plan === plan) return setMessage('Sin cambios: el segmento ya estaba así.')
    commit(result.plan)
  }

  /** Acción rápida sobre el segmento elegido (botón o atajo). Devuelve false si no había a qué aplicarla. */
  function handleAction(action: QuickAction): boolean {
    const seg = actionSegment
    if (!seg || !modeAllows(mode, 'move')) return false
    switch (action) {
      case 'horizontal':
      case 'vertical':
        applyAction(makeAxis(plan, seg.id, action))
        return true
      case 'split':
        if (seg.measure !== undefined) setConfirmingSplit(seg.id)
        else applyAction(splitSegment(plan, seg.id))
        return true
      case 'lock':
        applyAction(setMeasureLock(plan, seg.id, !isLocked(seg)))
        return true
      case 'delete':
        commit(removeElement(plan, seg.id))
        setSelectedId(null)
        return true
      case 'curve':
        return false
    }
  }

  function handleClear() {
    commit(clearPlan(plan))
    clearSelection()
    setConfirmingClear(false)
    setMessage('Plano borrado. Puedes recuperarlo con "Deshacer".')
  }

  function handleRecover() {
    if (draft) setHistory(createHistory(draft))
    setDraft(null)
    setMessage('Plano recuperado.')
  }

  function handleDiscardDraft() {
    clearDraft()
    setDraft(null)
  }

  function handleSaveProject() {
    const fileName = safeFileName(DEFAULT_TITLE, 'json')
    downloadBlob(new Blob([serializeProject(plan)], { type: 'application/json' }), fileName)
    setMessage(`Proyecto guardado como «${fileName}».`)
  }

  /** Abre un proyecto. Si el archivo no es válido, el plano actual no cambia. Se puede deshacer. */
  async function handleOpenProject(file: File) {
    const problem = checkProjectFile(file)
    if (problem) return setMessage(`${problem} El plano actual no cambió.`, true)
    let text: string
    try {
      text = await file.text()
    } catch {
      return setMessage('No se pudo leer el archivo. El plano actual no cambió.', true)
    }
    const result = parseProject(text)
    if (!result.ok) return setMessage(`${result.error} El plano actual no cambió.`, true)
    commit(result.plan)
    clearSelection()
    setMessage(`Proyecto «${file.name}» abierto. Puedes volver al anterior con «Deshacer».`)
  }

  function step(fn: typeof undo) {
    setHistory((h) => fn(h))
    setConflicts([])
    setMessage(null)
  }

  return (
    <div className={mode === 'draw' ? 'app' : 'app measuring'}>
      <TopBar
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        canStraighten={mode === 'draw' && plan.segments.length > 0}
        canClear={mode === 'draw' && !isEmptyPlan(plan)}
        canExport={canExport(plan)}
        unit={unit}
        prefs={prefs}
        mode={mode}
        onModeChange={setMode}
        penOnly={penOnly === true}
        onPenOnlyChange={setPenOnly}
        theme={theme}
        onToggleTheme={toggleTheme}
        onUndo={() => step(undo)}
        onRedo={() => step(redo)}
        onStraighten={handleStraighten}
        onClear={() => setConfirmingClear(true)}
        onExport={() => setExporting(true)}
        onSaveProject={handleSaveProject}
        onOpenProject={(file) => void handleOpenProject(file)}
        onUnitChange={setUnit}
        onPrefChange={setPref}
      />
      <p className="help-line" aria-live="polite">
        {viewing3d ? (
          <>
            <strong>3D:</strong> vista de los muros extruidos, solo para mirar. Para editar, vuelve a Dibujar.
          </>
        ) : measuring ? (
          <>
            <strong>Medir:</strong> escribe la medida del muro resaltado o toca otro muro. En este modo el plano no se puede
            mover, dibujar ni borrar.
          </>
        ) : (
          <>
            <strong>{TOOL_INFO[tool].label}:</strong> {TOOL_INFO[tool].help}
          </>
        )}
      </p>
      <main className="canvas-area">
        {viewing3d ? (
          <Suspense fallback={<p className="view3d-message">Cargando la vista 3D…</p>}>
            <View3D plan={plan} settings={wallSettings} theme={theme} />
          </Suspense>
        ) : (
          <Canvas
            plan={plan}
            unit={unit}
            tool={measuring ? 'select' : tool}
            readOnly={measuring}
            selectedId={measuring ? walkId : selectedId}
            group={measuring ? EMPTY_SELECTION : group}
            conflictIds={conflicts}
            showGrid={prefs.showGrid}
            snap={prefs.snap}
            onGesture={handleGesture}
            onPick={handlePick}
            onEditMeasure={handleEditMeasure}
            onMove={handleMove}
            penOnly={penOnly === true}
            onPenDetected={handlePenDetected}
          />
        )}
      </main>
      {viewing3d ? (
        <Walls3DPanel settings={wallSettings} onChange={setWallSettings} />
      ) : measuring ? (
        <MeasureWalkPanel
          segmentId={walkId}
          current={plan.segments.find((s) => s.id === walkId)?.measure}
          progress={measureProgress(plan)}
          unit={unit}
          message={message?.text ?? (penNotice ? PEN_NOTICE : null)}
          isError={conflicts.length > 0 || !!message?.error}
          canExport={canExport(plan)}
          onSave={handleWalkSave}
          onSkip={() => walkTo(nextToMeasure(plan, walkId))}
          onPrevious={() => walkTo(previousInWalk(plan, walkId))}
          onDraw={() => setMode('draw')}
          onExport={() => setExporting(true)}
        />
      ) : (
        <PropertiesPanel
          plan={plan}
          selectedId={selectedId}
          group={group}
          unit={unit}
          measureEdit={measureEdit}
          message={message?.text ?? (penNotice ? PEN_NOTICE : null)}
          isError={conflicts.length > 0 || !!message?.error}
          onSegmentMeasure={handleMeasure}
          onEdit={apply}
          actions={actionSegment && <QuickActionsBar segment={actionSegment} onAction={handleAction} />}
        />
      )}
      {mode === 'draw' && <ToolPanel active={tool} onChange={setTool} />}
      {exporting && (
        <ExportDialog
          plan={plan}
          unit={unit}
          onClose={() => setExporting(false)}
          onExported={(text) => {
            setExporting(false)
            setConflicts([])
            setMessage(text)
          }}
        />
      )}
      {draft && (
        <ConfirmModal
          title="¿Recuperar el plano guardado?"
          message="Hay un plano guardado automáticamente en este navegador. Si empiezas de nuevo, esa copia se descarta."
          confirmLabel="Recuperar"
          cancelLabel="Empezar de nuevo"
          tone="primary"
          onConfirm={handleRecover}
          onCancel={handleDiscardDraft}
        />
      )}
      {confirmingSplit && (
        <ConfirmModal
          title="¿Dividir el segmento?"
          message="Su medida se quitará, porque ya no vale para ninguna de las dos mitades. Podrás recuperarla con «Deshacer»."
          confirmLabel="Dividir"
          tone="primary"
          onConfirm={() => {
            applyAction(splitSegment(plan, confirmingSplit))
            setConfirmingSplit(null)
          }}
          onCancel={() => setConfirmingSplit(null)}
        />
      )}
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
