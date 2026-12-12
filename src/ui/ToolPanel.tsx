import { ToggleGroup } from '@ark-ui/react/toggle-group'
import { AppWindow, Circle, DoorOpen, Eraser, Minus, MousePointer2, Pencil, Square, Type } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { ALL_TOOLS, TOOL_INFO } from '../domain/tools'
import type { Tool } from '../domain/tools'
import { useMediaQuery } from './controls'

/** Ícono de cada herramienta; el resto de sus datos está en TOOL_INFO. */
const TOOL_ICONS: Record<Tool, LucideIcon> = {
  select: MousePointer2,
  freehand: Pencil,
  line: Minus,
  rect: Square,
  circle: Circle,
  door: DoorOpen,
  window: AppWindow,
  text: Type,
  erase: Eraser,
}

interface ToolPanelProps {
  active: Tool
  onChange: (tool: Tool) => void
}

/** Una sola herramienta activa. Con el teclado: Tab entra al grupo y las flechas cambian de herramienta. */
export function ToolPanel({ active, onChange }: ToolPanelProps) {
  // Mismo corte que styles.css: en pantallas angostas el panel va abajo, en fila.
  const narrow = useMediaQuery('(max-width: 700px)')
  return (
    <ToggleGroup.Root
      className="tools"
      aria-label="Herramientas"
      orientation={narrow ? 'horizontal' : 'vertical'}
      deselectable={false}
      value={[active]}
      onValueChange={(d) => {
        const next = ALL_TOOLS.find((t) => t === d.value[0])
        if (next) onChange(next)
      }}
    >
      {ALL_TOOLS.map((id) => {
        const { label, key } = TOOL_INFO[id]
        const Icon = TOOL_ICONS[id]
        return (
          <ToggleGroup.Item key={id} value={id} className="tool" aria-keyshortcuts={key} title={`${label} (${key})`}>
            <Icon aria-hidden="true" />
            <span className="tool-label">{label}</span>
            <kbd>{key}</kbd>
          </ToggleGroup.Item>
        )
      })}
    </ToggleGroup.Root>
  )
}
