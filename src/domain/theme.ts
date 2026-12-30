// Tema de color de la interfaz (claro u oscuro). TypeScript puro: sin React ni DOM.

export type Theme = 'dark' | 'light'

export const THEME_KEY = 'sketchplan.theme'

/** Tema guardado, o null si falta o no es válido (nunca lanza). */
export function parseTheme(raw: unknown): Theme | null {
  return raw === 'dark' || raw === 'light' ? raw : null
}

/** Tema al abrir: el elegido antes o, si nunca se eligió, el del sistema. */
export function initialTheme(saved: Theme | null, systemPrefersLight: boolean): Theme {
  return saved ?? (systemPrefersLight ? 'light' : 'dark')
}
