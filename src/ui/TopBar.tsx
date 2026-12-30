import { ToggleGroup } from '@ark-ui/react/toggle-group'
import { useRef } from 'react'
import {
  Download,
  FileDown,
  FolderOpen,
  Grid3x3,
  Magnet,
  Moon,
  PenTool,
  Redo2,
  Save,
  Sun,
  Trash2,
  Undo2,
  WandSparkles,
} from 'lucide-react'
import { APP_NAME } from '../appName'
import { ALL_MODES, MODE_INFO } from '../domain/modes'
import type { Mode } from '../domain/modes'
import type { Preferences } from '../domain/preferences'
import type { Theme } from '../domain/theme'
import type { DisplayUnit } from '../domain/units'
import { BarSwitch, IconButton, OptionSelect } from './controls'
import type { Option } from './controls'
import { SNAP_KEY } from './useShortcuts'

/** Los planos todavía no tienen nombre ni se guardan: se muestra uno fijo. */
const DRAWING_NAME = 'Sin título'

const UNIT_OPTIONS: ReadonlyArray<Option<DisplayUnit>> = [
  { value: 'auto', label: 'auto' },
  { value: 'cm', label: 'cm' },
  { value: 'm', label: 'm' },
]

interface TopBarProps {
  canUndo: boolean
  canRedo: boolean
  canStraighten: boolean
  canClear: boolean
  /** Hay algo dibujado para exportar. */
  canExport: boolean
  unit: DisplayUnit
  prefs: Preferences
  mode: Mode
  onModeChange: (mode: Mode) => void
  penOnly: boolean
  onPenOnlyChange: (on: boolean) => void
  theme: Theme
  onToggleTheme: () => void
  onUndo: () => void
  onRedo: () => void
  onStraighten: () => void
  onClear: () => void
  onExport: () => void
  /** Descarga el proyecto (.json). */
  onSaveProject: () => void
  /** Se eligió un archivo para abrir como proyecto. */
  onOpenProject: (file: File) => void
  onUnitChange: (unit: DisplayUnit) => void
  onPrefChange: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void
}

/** Barra superior: nombre del dibujo, acciones sobre el plano, unidad, interruptores, Exportar y Guardar. */
export function TopBar(props: TopBarProps) {
  const { unit, prefs, onPrefChange } = props
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <header className="topbar">
      <div className="topbar-title">
        <h1 className="app-name">{APP_NAME}</h1>
        <span className="drawing-name" title="Nombre del dibujo">
          {DRAWING_NAME}
        </span>
      </div>
      {/* Modo de trabajo: el activo queda marcado (aria-checked) y resaltado con borde, no solo con color. */}
      <ToggleGroup.Root
        className="modes"
        aria-label="Modo de trabajo"
        deselectable={false}
        value={[props.mode]}
        onValueChange={(d) => {
          const next = ALL_MODES.find((m) => m === d.value[0])
          if (next) props.onModeChange(next)
        }}
      >
        {ALL_MODES.map((id) => {
          const { label, key, available } = MODE_INFO[id]
          return (
            <ToggleGroup.Item
              key={id}
              value={id}
              className="mode"
              disabled={!available}
              aria-keyshortcuts={available ? key : undefined}
              title={available ? `${label} (${key})` : `${label} (próximamente)`}
            >
              {label}
              {available ? <kbd>{key}</kbd> : <span className="soon">próximamente</span>}
            </ToggleGroup.Item>
          )
        })}
      </ToggleGroup.Root>
      <div className="topbar-group">
        <IconButton icon={Undo2} label="Deshacer" onClick={props.onUndo} disabled={!props.canUndo} />
        <IconButton icon={Redo2} label="Rehacer" onClick={props.onRedo} disabled={!props.canRedo} />
        <IconButton icon={WandSparkles} label="Enderezar" onClick={props.onStraighten} disabled={!props.canStraighten} />
        <OptionSelect label="Unidad del plano" options={UNIT_OPTIONS} value={unit} onChange={props.onUnitChange} />
        <IconButton icon={Trash2} label="Limpiar todo" onClick={props.onClear} disabled={!props.canClear} />
      </div>
      <div className="topbar-group">
        <BarSwitch
          icon={Grid3x3}
          label="Mostrar cuadrícula"
          checked={prefs.showGrid}
          onChange={(v) => onPrefChange('showGrid', v)}
        />
        <BarSwitch
          icon={Magnet}
          label="Ajustar a cuadrícula"
          shortcut={SNAP_KEY}
          checked={prefs.snap}
          onChange={(v) => onPrefChange('snap', v)}
        />
        <BarSwitch icon={PenTool} label="Solo lápiz para dibujar" checked={props.penOnly} onChange={props.onPenOnlyChange} />
        {/* El botón dice a qué tema cambia; el ícono muestra el tema de destino. */}
        <IconButton
          icon={props.theme === 'dark' ? Sun : Moon}
          label={props.theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          onClick={props.onToggleTheme}
        />
        <IconButton
          icon={Download}
          label="Guardar proyecto"
          description={props.canExport ? 'Guardar proyecto (archivo .json)' : 'Guardar proyecto: el plano está vacío'}
          onClick={props.onSaveProject}
          disabled={!props.canExport}
        />
        <IconButton
          icon={FolderOpen}
          label="Abrir proyecto"
          description="Abrir proyecto (archivo .json)"
          onClick={() => fileInput.current?.click()}
        />
        {/* Selector de archivo oculto: lo abre el botón de arriba. Se vacía para poder abrir el mismo archivo otra vez. */}
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          data-testid="open-project-input"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) props.onOpenProject(file)
          }}
        />
        {/* Con el plano vacío, Exportar queda desactivado y dice por qué (en el nombre accesible y a la vista). */}
        <IconButton
          icon={FileDown}
          label="Exportar"
          description={props.canExport ? 'Exportar (PDF, PNG, SVG o DXF)' : 'Exportar: el plano está vacío, dibuja algo primero'}
          className="export"
          onClick={props.onExport}
          disabled={!props.canExport}
        >
          {!props.canExport && <span className="soon">Plano vacío</span>}
        </IconButton>
        {/* Guardar todavía no existe: el botón queda visible pero desactivado. */}
        <IconButton icon={Save} label="Guardar" description="Guardar (próximamente)" className="save" disabled>
          <span className="soon">Próximamente</span>
        </IconButton>
      </div>
    </header>
  )
}
