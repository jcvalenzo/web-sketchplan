// Modos de trabajo de la app. TypeScript puro: sin React ni DOM.

export const ALL_MODES = ['draw', 'measure', '3d'] as const
export type Mode = (typeof ALL_MODES)[number]

export interface ModeInfo {
  label: string
  /** Atajo de teclado (una tecla). */
  key: string
  /** false = se muestra deshabilitado ("próximamente"). */
  available: boolean
}

export const MODE_INFO: Record<Mode, ModeInfo> = {
  draw: { label: 'Dibujar', key: '1', available: true },
  measure: { label: 'Medir', key: '2', available: true },
  '3d': { label: '3D', key: '3', available: true },
}

export const DEFAULT_MODE: Mode = 'draw'
export const MODE_KEY = 'sketchplan.mode'

/** Modo disponible para la tecla dada, o undefined. */
export function modeForKey(key: string): Mode | undefined {
  return ALL_MODES.find((m) => MODE_INFO[m].key === key && MODE_INFO[m].available)
}

/** Modo guardado: si falta, es inválido o no está disponible, el modo por defecto. Nunca lanza. */
export function parseMode(raw: unknown): Mode {
  const mode = ALL_MODES.find((m) => m === raw)
  return mode && MODE_INFO[mode].available ? mode : DEFAULT_MODE
}
