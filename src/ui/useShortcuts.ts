import { useEffect } from 'react'
import { toolForKey } from '../domain/tools'
import type { Tool } from '../domain/tools'

/** Atajo del interruptor "Ajustar a cuadrícula". */
export const SNAP_KEY = 'A'

interface ShortcutHandlers {
  onTool: (tool: Tool) => void
  onToggleSnap: () => void
}

/**
 * Atajos de una tecla: herramientas (ver TOOL_INFO) y el ajuste a cuadrícula.
 * No actúan con modificadores, mientras se escribe en un campo ni si `enabled` es false (p. ej. con un diálogo abierto).
 * Los manejadores deben ser estables (setState o useCallback) para no volver a registrar el listener en cada render.
 */
export function useShortcuts(enabled: boolean, { onTool, onToggleSnap }: ShortcutHandlers) {
  useEffect(() => {
    if (!enabled) return
    function handleKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      if (e.key.toUpperCase() === SNAP_KEY) {
        onToggleSnap()
        return
      }
      const tool = toolForKey(e.key)
      if (tool) onTool(tool)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [enabled, onTool, onToggleSnap])
}
