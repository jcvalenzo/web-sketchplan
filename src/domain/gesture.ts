// Clasificación de gestos del puntero. TypeScript puro: sin React ni DOM.
import { distance } from './geometry/segment'
import type { Vec } from './plan'
import { DRAG_DEAD_ZONE_PX } from './tolerances'

export type GestureKind = 'tap' | 'drag'

/**
 * Toque o arrastre según cuánto se alejó el puntero de donde empezó. Los puntos van en píxeles de pantalla,
 * o en unidades del lienzo indicando cuántas unidades mide un píxel (`unitsPerPx`).
 */
export function classifyGesture(start: Vec, current: Vec, unitsPerPx = 1): GestureKind {
  return distance(start, current) / unitsPerPx < DRAG_DEAD_ZONE_PX ? 'tap' : 'drag'
}
