// Paso de la cuadrícula según el zoom y la escala. TypeScript puro: sin React ni DOM.
import { formatMeasure } from './units'
import type { DisplayUnit } from './units'

/** Paso de la cuadrícula. `minor` y `major` en unidades del lienzo; `minorMm` solo si hay escala. */
export interface GridStep {
  minor: number
  major: number
  minorMm?: number
}

/** Rango en pantalla (px) en el que debe quedar el cuadro menor cuando hay escala. */
export const MIN_MINOR_PX = 8
export const MAX_MINOR_PX = 40

/** Paso fijo sin escala, en unidades del lienzo. */
export const FIXED_GRID: GridStep = { minor: 100, major: 500 }

/**
 * Con escala, el cuadro menor es el menor valor de la serie 1-2-5 (en mm) que se ve de al menos
 * MIN_MINOR_PX; como cada valor es a lo más 2,5 veces el anterior, nunca pasa de MAX_MINOR_PX.
 * El mayor es el siguiente "redondo": ×10 para 1 y 5, ×5 para 2. Sin escala usa FIXED_GRID.
 */
export function gridStep(zoom: number, mmPerUnit: number | undefined): GridStep {
  if (mmPerUnit === undefined || !(mmPerUnit > 0) || !(zoom > 0)) return FIXED_GRID
  const pxPerMm = zoom / mmPerUnit
  const target = MIN_MINOR_PX / pxPerMm
  for (let exp = Math.floor(Math.log10(target)); ; exp++) {
    for (const m of [1, 2, 5]) {
      const mm = roundStep(m, exp)
      if (mm >= target * (1 - 1e-9)) {
        const majorMm = roundStep(m === 2 ? 1 : m, exp + 1)
        return { minor: mm / mmPerUnit, major: majorMm / mmPerUnit, minorMm: mm }
      }
    }
  }
}

/** Debajo de este tamaño en pantalla (px) las líneas de la cuadrícula se omiten: serían una mancha. */
export const MIN_VISIBLE_PX = 4

/**
 * Qué líneas dibujar con este zoom: si el cuadro menor queda muy chico se dibujan solo las mayores
 * (minor = major), y si también las mayores, nada. Solo pasa con el paso fijo sin escala.
 */
export function visibleGrid(step: GridStep, zoom: number): { minor: number; major: number } | null {
  if (step.major * zoom < MIN_VISIBLE_PX) return null
  return { minor: step.minor * zoom < MIN_VISIBLE_PX ? step.major : step.minor, major: step.major }
}

/** Paso para el ajuste: el cuadro menor visible con este zoom (o el mayor si las menores no se dibujan). */
export function snapStep(step: GridStep, zoom: number): number {
  return visibleGrid(step, zoom)?.minor ?? step.major
}

/** Texto discreto con el paso actual, p. ej. "cuadro: 10 cm". */
export function gridLabel(step: GridStep, unit: DisplayUnit): string {
  return step.minorMm === undefined ? 'cuadro: sin escala' : `cuadro: ${formatMeasure(step.minorMm, unit)}`
}

/** m × 10^exp sin errores de redondeo visibles (10^-1 no es exacto en binario). */
function roundStep(m: number, exp: number): number {
  return exp >= 0 ? m * 10 ** exp : m / 10 ** -exp
}
