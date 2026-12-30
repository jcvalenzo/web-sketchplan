import { useEffect } from 'react'
import { modeForKey } from '../domain/modes'
import { quickActionForKey } from '../domain/segmentActions'
import type { QuickAction } from '../domain/segmentActions'
import type { Mode } from '../domain/modes'
import { toolForKey } from '../domain/tools'
import type { Tool } from '../domain/tools'

/** Atajo del interruptor "Ajustar a cuadrícula". */
export const SNAP_KEY = 'A'

interface ShortcutHandlers {
  onTool: (tool: Tool) => void
  onToggleSnap: () => void
  onMode: (mode: Mode) => void
  /** Acción rápida (Shift + letra o Supr); la app decide si aplica. Devuelve true si la usó. */
  onAction: (action: QuickAction) => boolean
}

/**
 * Atajos de una tecla: herramientas (ver TOOL_INFO), modos (ver MODE_INFO), el ajuste a cuadrícula y las acciones
 * rápidas del segmento (Shift + letra o Supr, ver QUICK_ACTION_KEYS).
 * No actúan con modificadores, mientras se escribe en un campo ni si `enabled` es false (p. ej. con un diálogo abierto).
 * Los manejadores deben ser estables (setState o useCallback) para no volver a registrar el listener en cada render.
 */
export function useShortcuts(enabled: boolean, { onTool, onToggleSnap, onMode, onAction }: ShortcutHandlers) {
  useEffect(() => {
    if (!enabled) return
    function handleKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      const action = quickActionForKey(e.key, e.shiftKey)
      if (action && onAction(action)) {
        e.preventDefault()
        return
      }
      if (e.shiftKey) return
      if (e.key.toUpperCase() === SNAP_KEY) {
        onToggleSnap()
        return
      }
      const mode = modeForKey(e.key)
      if (mode) {
        onMode(mode)
        return
      }
      const tool = toolForKey(e.key)
      if (tool) onTool(tool)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [enabled, onTool, onToggleSnap, onMode, onAction])
}
