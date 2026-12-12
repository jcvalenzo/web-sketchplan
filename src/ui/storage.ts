// Acceso a localStorage para las preferencias. Puede no existir o lanzar (modo privado, permisos):
// en ese caso se usan los valores por defecto.
import { DEFAULT_PREFERENCES, PREFERENCES_KEY, parsePreferences, serializePreferences } from '../domain/preferences'
import type { Preferences } from '../domain/preferences'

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
