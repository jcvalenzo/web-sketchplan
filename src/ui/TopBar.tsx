import { Grid3x3, Magnet, Redo2, Save, Trash2, Undo2, WandSparkles } from 'lucide-react'
import { APP_NAME } from '../appName'
import type { Preferences } from '../domain/preferences'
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
  unit: DisplayUnit
  prefs: Preferences
  onUndo: () => void
  onRedo: () => void
  onStraighten: () => void
  onClear: () => void
  onUnitChange: (unit: DisplayUnit) => void
  onPrefChange: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void
}

/** Barra superior: nombre del dibujo, acciones sobre el plano, unidad, interruptores y Guardar. */
export function TopBar(props: TopBarProps) {
  const { unit, prefs, onPrefChange } = props
  return (
    <header className="topbar">
      <div className="topbar-title">
        <h1 className="app-name">{APP_NAME}</h1>
        <span className="drawing-name" title="Nombre del dibujo">
          {DRAWING_NAME}
        </span>
      </div>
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
        {/* Guardar todavía no existe: el botón queda visible pero desactivado. */}
        <IconButton icon={Save} label="Guardar" description="Guardar (próximamente)" className="save" disabled>
          <span className="soon">Próximamente</span>
        </IconButton>
      </div>
    </header>
  )
}
