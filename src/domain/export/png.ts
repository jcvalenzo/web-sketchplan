// Tamaño del PNG exportado. TypeScript puro: el dibujo en el canvas lo hace la UI.
import type { Box } from '../geometry/segment'
import { PNG_MAX_SIDE_PX, PNG_PX_PER_MM } from './config'

export const PNG_RESOLUTIONS = [1, 2, 4] as const
export type PngResolution = (typeof PNG_RESOLUTIONS)[number]

export function isPngResolution(v: unknown): v is PngResolution {
  return PNG_RESOLUTIONS.some((r) => r === v)
}

export type PngSizeResult =
  | { ok: true; width: number; height: number; /** true si se achicó para no pasar de PNG_MAX_SIDE_PX. */ reduced: boolean }
  | { ok: false; error: string }

/**
 * Píxeles del PNG para la caja del dibujo (mm) y la resolución elegida.
 * Si algún lado pasa de PNG_MAX_SIDE_PX, se reduce manteniendo la proporción y se informa con `reduced`.
 */
export function pngSize(bounds: Box, resolution: unknown): PngSizeResult {
  if (!isPngResolution(resolution)) return { ok: false, error: 'Resolución no válida: elige 1x, 2x o 4x.' }
  const wMm = bounds.maxX - bounds.minX
  const hMm = bounds.maxY - bounds.minY
  if (!(wMm > 0 && hMm > 0) || !Number.isFinite(wMm) || !Number.isFinite(hMm)) {
    return { ok: false, error: 'El dibujo no tiene un tamaño válido.' }
  }
  const pxPerMm = PNG_PX_PER_MM * resolution
  const fit = Math.min(1, PNG_MAX_SIDE_PX / (wMm * pxPerMm), PNG_MAX_SIDE_PX / (hMm * pxPerMm))
  return {
    ok: true,
    width: Math.max(1, Math.round(wMm * pxPerMm * fit)),
    height: Math.max(1, Math.round(hMm * pxPerMm * fit)),
    reduced: fit < 1,
  }
}
