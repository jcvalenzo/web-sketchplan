import { useEffect, useRef } from 'react'
import type { Plan } from '../domain/plan'
import { AUTOSAVE_DELAY_MS } from '../domain/project'
import { saveDraft } from './storage'
import type { DraftSaveResult } from './storage'

/**
 * Copia automática del plano en el navegador: se guarda AUTOSAVE_DELAY_MS después del último cambio y al
 * salir de la página. `onProblem` avisa una vez cuando empieza a fallar (no en cada intento).
 */
export function useAutosave(plan: Plan, enabled: boolean, onProblem: (result: Exclude<DraftSaveResult, 'ok'>) => void) {
  const latest = useRef(plan)
  const report = useRef(onProblem)
  const failing = useRef(false)
  useEffect(() => {
    latest.current = plan
    report.current = onProblem
  })

  useEffect(() => {
    if (!enabled) return
    const save = () => {
      const result = saveDraft(latest.current)
      if (result !== 'ok' && !failing.current) report.current(result)
      failing.current = result !== 'ok'
    }
    const timer = setTimeout(save, AUTOSAVE_DELAY_MS)
    // Al cerrar o recargar no se espera el segundo: se guarda de inmediato.
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', save)
    }
  }, [plan, enabled])
}
