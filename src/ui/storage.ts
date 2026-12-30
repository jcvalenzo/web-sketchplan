// Acceso a localStorage para las preferencias y la copia automática del plano. Puede no existir o lanzar
// (modo privado, permisos, sin espacio): en ese caso se usan los valores por defecto o se informa.
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, parsePreferences, serializePreferences } from '../domain/preferences'
import type { Preferences } from '../domain/preferences'
import { isEmptyPlan } from '../domain/plan'
import type { Plan } from '../domain/plan'
import { MODE_KEY, parseMode } from '../domain/modes'
import { parsePenOnly, PEN_ONLY_KEY } from '../domain/pointerPolicy'
import { parseTheme, THEME_KEY } from '../domain/theme'
import type { Theme } from '../domain/theme'
import { parseWallSettings, WALL_SETTINGS_KEY } from '../domain/walls3d'
import type { WallSettings } from '../domain/walls3d'
import type { Mode } from '../domain/modes'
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

export function loadMode(): Mode {
  try {
    return parseMode(window.localStorage.getItem(MODE_KEY))
  } catch {
    return parseMode(null)
  }
}

export function saveMode(mode: Mode): void {
  try {
    window.localStorage.setItem(MODE_KEY, mode)
  } catch {
    // Sin almacenamiento: el modo vale solo en esta visita.
  }
}

/** "Solo lápiz para dibujar": true, false o null si nunca se decidió. */
export function loadPenOnly(): boolean | null {
  try {
    return parsePenOnly(window.localStorage.getItem(PEN_ONLY_KEY))
  } catch {
    return null
  }
}

export function savePenOnly(on: boolean): void {
  try {
    window.localStorage.setItem(PEN_ONLY_KEY, on ? 'on' : 'off')
  } catch {
    // Sin almacenamiento: vale solo en esta visita.
  }
}

/** Espesor y altura de los muros de la vista 3D (preferencia local, no viaja en el proyecto). */
export function loadWallSettings(): WallSettings {
  try {
    return parseWallSettings(window.localStorage.getItem(WALL_SETTINGS_KEY))
  } catch {
    return parseWallSettings(null)
  }
}

export function saveWallSettings(settings: WallSettings): void {
  try {
    window.localStorage.setItem(WALL_SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Sin almacenamiento: vale solo en esta visita.
  }
}

/** Tema elegido, o null si nunca se eligió. */
export function loadTheme(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(THEME_KEY))
  } catch {
    return null
  }
}

export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Sin almacenamiento: vale solo en esta visita.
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
