// Acceso a localStorage para las preferencias y la copia automática del plano. Puede no existir o lanzar
// (modo privado, permisos, sin espacio): en ese caso se usan los valores por defecto o se informa.
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, parsePreferences, serializePreferences } from '../domain/preferences'
import type { Preferences } from '../domain/preferences'
import { isEmptyPlan } from '../domain/plan'
import type { Plan } from '../domain/plan'
import { AUTOSAVE_KEY, parseProject, serializeProject } from '../domain/project'

export function loadPreferences(): Preferences {
  try {
    return parsePreferences(window.localStorage.getItem(PREFERENCES_KEY))
  } catch {
    return DEFAULT_PREFERENCES
  }
}

export function savePreferences(prefs: Preferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_KEY, serializePreferences(prefs))
  } catch {
    // Sin almacenamiento: las preferencias valen solo en esta visita.
  }
}

/** Resultado de guardar la copia automática. */
export type DraftSaveResult = 'ok' | 'quota' | 'unavailable'

function isQuotaError(e: unknown): boolean {
  return e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
}

/** Guarda la copia automática del plano. Un plano vacío borra la copia (no hay nada que recuperar). */
export function saveDraft(plan: Plan): DraftSaveResult {
  try {
    if (isEmptyPlan(plan)) window.localStorage.removeItem(AUTOSAVE_KEY)
    else window.localStorage.setItem(AUTOSAVE_KEY, serializeProject(plan))
    return 'ok'
  } catch (e) {
    return isQuotaError(e) ? 'quota' : 'unavailable'
  }
}

/** Copia automática guardada, si existe y es válida (una copia dañada se ignora). */
export function loadDraft(): Plan | null {
  try {
    const result = parseProject(window.localStorage.getItem(AUTOSAVE_KEY))
    return result.ok && !isEmptyPlan(result.plan) ? result.plan : null
  } catch {
    return null
  }
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(AUTOSAVE_KEY)
  } catch {
    // Sin almacenamiento no hay copia que borrar.
  }
}
