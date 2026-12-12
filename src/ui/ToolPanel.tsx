export type Tool = 'select' | 'freehand' | 'line' | 'rect' | 'circle' | 'door' | 'window' | 'text' | 'erase'

/** Herramientas con su ícono (Fomantic UI) y atajo de teclado. */
export const TOOLS: ReadonlyArray<{ id: Tool; label: string; icon: string; key: string }> = [
  { id: 'select', label: 'Seleccionar', icon: 'mouse pointer', key: 'S' },
  { id: 'freehand', label: 'Trazo libre', icon: 'pencil alternate', key: 'D' },
  { id: 'line', label: 'Línea', icon: 'minus', key: 'L' },
  { id: 'rect', label: 'Rectángulo', icon: 'square outline', key: 'R' },
  { id: 'circle', label: 'Círculo', icon: 'circle outline', key: 'C' },
  { id: 'door', label: 'Puerta', icon: 'door open', key: 'P' },
  { id: 'window', label: 'Ventana', icon: 'window maximize outline', key: 'V' },
  { id: 'text', label: 'Texto', icon: 'font', key: 'T' },
  { id: 'erase', label: 'Borrar elemento', icon: 'eraser', key: 'E' },
]

export function toolForKey(key: string): Tool | undefined {
  return TOOLS.find((t) => t.key === key.toUpperCase())?.id
}

interface ToolPanelProps {
  active: Tool
  onChange: (tool: Tool) => void
}

export function ToolPanel({ active, onChange }: ToolPanelProps) {
  return (
    <nav className="tools" aria-label="Herramientas">
      {TOOLS.map((t) => (
        <button
          key={t.id}
          className={t.id === active ? 'ui primary button tool' : 'ui basic button tool'}
          aria-pressed={t.id === active}
          aria-keyshortcuts={t.key}
          title={`${t.label} (${t.key})`}
          onClick={() => onChange(t.id)}
        >
          <i className={`${t.icon} icon`} aria-hidden="true" />
          <span className="tool-label">{t.label}</span>
          <kbd>{t.key}</kbd>
        </button>
      ))}
    </nav>
  )
}
