// Preferencias de la interfaz que se recuerdan entre visitas. TypeScript puro: sin React ni DOM.
// La UI lee y escribe el texto en localStorage; aquí solo se valida.

export interface Preferences {
  showGrid: boolean
  /** Ajustar a cuadrícula al dibujar. */
  snap: boolean
}

export const DEFAULT_PREFERENCES: Preferences = { showGrid: true, snap: true }

export const PREFERENCES_KEY = 'sketchplan.preferences'

/** Lee las preferencias guardadas. Cada campo ausente o inválido toma su valor por defecto; nunca lanza. */
export function parsePreferences(raw: unknown): Preferences {
  let data: unknown
  try {
    data = typeof raw === 'string' ? JSON.parse(raw) : undefined
  } catch {
    data = undefined
  }
  const obj = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
  return {
    showGrid: typeof obj.showGrid === 'boolean' ? obj.showGrid : DEFAULT_PREFERENCES.showGrid,
    snap: typeof obj.snap === 'boolean' ? obj.snap : DEFAULT_PREFERENCES.snap,
  }
}

export function serializePreferences(prefs: Preferences): string {
  return JSON.stringify(prefs)
}
