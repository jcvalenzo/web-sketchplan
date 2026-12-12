import { ToggleGroup } from '@ark-ui/react/toggle-group'
import { AppWindow, Circle, DoorOpen, Eraser, Minus, MousePointer2, Pencil, Square, Type } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Tool } from '../domain/tools'
import { useMediaQuery } from './controls'

export type { Tool }

/** Herramientas con su ícono y atajo de teclado. */
export const TOOLS: ReadonlyArray<{ id: Tool; label: string; icon: LucideIcon; key: string }> = [
  { id: 'select', label: 'Seleccionar', icon: MousePointer2, key: 'S' },
  { id: 'freehand', label: 'Trazo libre', icon: Pencil, key: 'D' },
  { id: 'line', label: 'Línea', icon: Minus, key: 'L' },
  { id: 'rect', label: 'Rectángulo', icon: Square, key: 'R' },
  { id: 'circle', label: 'Círculo', icon: Circle, key: 'C' },
  { id: 'door', label: 'Puerta', icon: DoorOpen, key: 'P' },
  { id: 'window', label: 'Ventana', icon: AppWindow, key: 'V' },
  { id: 'text', label: 'Texto', icon: Type, key: 'T' },
  { id: 'erase', label: 'Borrar elemento', icon: Eraser, key: 'E' },
]

export function toolForKey(key: string): Tool | undefined {
  return TOOLS.find((t) => t.key === key.toUpperCase())?.id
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
        const next = TOOLS.find((t) => t.id === d.value[0])
        if (next) onChange(next.id)
      }}
    >
      {TOOLS.map(({ id, label, icon: Icon, key }) => (
        <ToggleGroup.Item key={id} value={id} className="tool" aria-keyshortcuts={key} title={`${label} (${key})`}>
          <Icon aria-hidden="true" />
          <span className="tool-label">{label}</span>
          <kbd>{key}</kbd>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
