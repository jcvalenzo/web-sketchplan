// Etiquetas de medida: tamaño y posición. TypeScript puro: sin React ni DOM.
// Las etiquetas son siempre horizontales; su tamaño se estima por la cantidad de caracteres.
import { midpoint, segmentLength } from './geometry/segment'
import type { Vec } from './plan'
import { EPSILON } from './tolerances'

export interface LabelSize {
  w: number
  h: number
}

/** Ancho medio de un carácter respecto del tamaño de letra (aproximado para fuentes sans-serif). */
const CHAR_WIDTH = 0.6
/** Relleno horizontal y vertical, y ancho mínimo, en las mismas unidades que fontSize (px). */
const PAD_X = 6
const PAD_Y = 3
export const MIN_LABEL_WIDTH = 28

/** Tamaño de la etiqueta para un texto con letra de `fontSize` px. Un texto vacío no genera etiqueta. */
export function labelSize(text: string, fontSize: number): LabelSize | null {
  const chars = [...text.trim()].length
  if (!chars) return null
  return {
    w: Math.max(MIN_LABEL_WIDTH, chars * fontSize * CHAR_WIDTH + 2 * PAD_X),
    h: fontSize + 2 * PAD_Y,
  }
}

/**
 * Centro de la etiqueta de un segmento a-b: corrida desde el punto medio, perpendicular al segmento,
 * lo justo para que la caja no lo tape más `gap`. Va hacia arriba (o a la izquierda si es vertical).
 * `size` y `gap` en unidades del lienzo.
 */
export function labelCenter(a: Vec, b: Vec, size: LabelSize, gap: number): Vec {
  const mid = midpoint({ a, b })
  const len = segmentLength({ a, b })
  if (!(len > 0)) return { x: mid.x, y: mid.y - size.h / 2 - gap }
  let nx = -(b.y - a.y) / len
  let ny = (b.x - a.x) / len
  if (ny > EPSILON || (Math.abs(ny) <= EPSILON && nx > 0)) {
    nx = -nx
    ny = -ny
  }
  // Distancia del centro de la caja a su borde en la dirección de la normal.
  const reach = (Math.abs(nx) * size.w) / 2 + (Math.abs(ny) * size.h) / 2
  return { x: mid.x + nx * (reach + gap), y: mid.y + ny * (reach + gap) }
}
