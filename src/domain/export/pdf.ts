// Hoja y escala del PDF. TypeScript puro: el PDF lo arma la UI con jspdf y svg2pdf.js desde el SVG de exportación.
// Todo en mm: "mm del plano" son los de la escena; "mm de la hoja" son los del papel.
import type { Box } from '../geometry/segment'
import type { ExportScene } from './scene'

export type PaperSize = 'A4' | 'A3'
export type Orientation = 'portrait' | 'landscape'
/** "Ajustar a la hoja" o una escala fija 1:N. */
export type PdfScale = 'fit' | 20 | 50 | 100 | 200

export const PAPER_SIZES: readonly PaperSize[] = ['A4', 'A3']
export const FIXED_SCALES = [20, 50, 100, 200] as const
export const PDF_SCALES: readonly PdfScale[] = ['fit', ...FIXED_SCALES]

/** Ancho × alto en vertical, en mm. */
const PAPER_MM: Record<PaperSize, { w: number; h: number }> = { A4: { w: 210, h: 297 }, A3: { w: 297, h: 420 } }
/** Margen alrededor de la hoja y alto reservado abajo para el pie, en mm de la hoja. */
export const SHEET_MARGIN_MM = 10
export const FOOTER_MM = 12

export const NO_SCALE_NOTE = 'Sin escala definida: el dibujo no está a escala'

export function isPaperSize(v: unknown): v is PaperSize {
  return v === 'A4' || v === 'A3'
}

export function isPdfScale(v: unknown): v is PdfScale {
  return PDF_SCALES.some((s) => s === v)
}

/** Tamaño de la hoja en mm según la orientación. */
export function sheetSize(paper: PaperSize, orientation: Orientation): { w: number; h: number } {
  const p = PAPER_MM[paper]
  return orientation === 'landscape' ? { w: p.h, h: p.w } : p
}

/** Orientación automática: apaisada si el dibujo es más ancho que alto. */
export function autoOrientation(bounds: Box): Orientation {
  return bounds.maxX - bounds.minX > bounds.maxY - bounds.minY ? 'landscape' : 'portrait'
}

/** Cuánto mide en la hoja un largo real a escala 1:N. */
export function sheetMm(realMm: number, scale: number): number {
  return realMm / scale
}

export interface PdfLayout {
  paper: PaperSize
  orientation: Orientation
  sheet: { w: number; h: number }
  /** Rectángulo donde va el dibujo, en mm de la hoja. */
  drawing: { x: number; y: number; w: number; h: number }
  /** Texto de la escala para el pie, p. ej. "1:50" o "ajustada a la hoja (aprox. 1:73)". */
  scaleText: string
  /** Nota visible cuando el plano no tiene escala. */
  note?: string
}

export type PdfLayoutResult = { ok: true; layout: PdfLayout } | { ok: false; error: string }

/** Coloca el dibujo en la hoja. Valida las opciones y explica qué hacer si no cabe. */
export function layoutPdf(scene: ExportScene, paper: unknown, scale: unknown): PdfLayoutResult {
  if (!isPaperSize(paper)) return { ok: false, error: 'Tamaño de hoja no válido: elige A4 o A3.' }
  if (!isPdfScale(scale)) return { ok: false, error: 'Escala no válida.' }
  if (scale !== 'fit' && !scene.hasScale) {
    return {
      ok: false,
      error: 'El plano no tiene escala definida: solo se puede "Ajustar a la hoja". Mide una línea para fijarla.',
    }
  }
  const bw = scene.bounds.maxX - scene.bounds.minX
  const bh = scene.bounds.maxY - scene.bounds.minY
  if (!(bw > 0 && bh > 0) || !Number.isFinite(bw) || !Number.isFinite(bh)) {
    return { ok: false, error: 'El dibujo no tiene un tamaño válido.' }
  }

  const orientation = autoOrientation(scene.bounds)
  const sheet = sheetSize(paper, orientation)
  const area = available(paper, orientation)
  const fitFactor = Math.min(area.w / bw, area.h / bh)

  if (scale !== 'fit' && 1 / scale > fitFactor) {
    return { ok: false, error: `El dibujo no cabe en ${paper} a escala 1:${scale}. ${suggestion(scene.bounds, paper, scale)}` }
  }
  const factor = scale === 'fit' ? fitFactor : 1 / scale
  const w = bw * factor
  const h = bh * factor
  const scaleText = !scene.hasScale
    ? 'sin escala'
    : scale === 'fit'
      ? `ajustada a la hoja (aprox. 1:${Math.round(1 / factor)})`
      : `1:${scale}`
  const layout: PdfLayout = {
    paper,
    orientation,
    sheet,
    // Centrado en el área libre (sobre el pie).
    drawing: { x: SHEET_MARGIN_MM + (area.w - w) / 2, y: SHEET_MARGIN_MM + (area.h - h) / 2, w, h },
    scaleText,
  }
  return { ok: true, layout: scene.hasScale ? layout : { ...layout, note: NO_SCALE_NOTE } }
}

/** Área para el dibujo: la hoja menos los márgenes y el pie. */
function available(paper: PaperSize, orientation: Orientation): { w: number; h: number } {
  const s = sheetSize(paper, orientation)
  return { w: s.w - 2 * SHEET_MARGIN_MM, h: s.h - 2 * SHEET_MARGIN_MM - FOOTER_MM }
}

function fits(bounds: Box, paper: PaperSize, scale: number): boolean {
  const area = available(paper, autoOrientation(bounds))
  return (bounds.maxX - bounds.minX) / scale <= area.w && (bounds.maxY - bounds.minY) / scale <= area.h
}

/** Sugerencia: la escala fija más grande que cabe en esta hoja, o A3 a la misma escala, o ajustar a la hoja. */
function suggestion(bounds: Box, paper: PaperSize, scale: number): string {
  const options: string[] = []
  const bigger = FIXED_SCALES.find((s) => s > scale && fits(bounds, paper, s))
  if (bigger) options.push(`usa 1:${bigger}`)
  if (paper === 'A4' && fits(bounds, 'A3', scale)) options.push(`usa A3 a 1:${scale}`)
  if (!options.length) options.push('usa "Ajustar a la hoja"')
  return `Prueba: ${options.join(' o ')}.`
}

/** Fecha para el pie, p. ej. "12/12/2026". */
export function formatDate(d: Date): string {
  const two = (v: number) => String(v).padStart(2, '0')
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Pie de la hoja: título, fecha y escala usada. Solo caracteres de la fuente estándar de PDF. */
export function pdfFooter(title: string, date: Date, layout: PdfLayout): string {
  return `${title} - ${formatDate(date)} - Escala: ${layout.scaleText}`
}
