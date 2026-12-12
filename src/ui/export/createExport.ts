// Arma el archivo exportado: llama al dominio (escena, SVG, tamaños, nombre) y a los renderizadores.
// No modifica el plano. Un error se lanza como Error con un mensaje para mostrar.
import { safeFileName } from '../../domain/export/fileName'
import type { ExportFormat } from '../../domain/export/fileName'
import { layoutPdf } from '../../domain/export/pdf'
import type { PaperSize, PdfScale } from '../../domain/export/pdf'
import { PNG_MAX_SIDE_PX } from '../../domain/export/config'
import { pngSize } from '../../domain/export/png'
import type { PngResolution } from '../../domain/export/png'
import { buildExportScene } from '../../domain/export/scene'
import { sceneToSvg } from '../../domain/export/svg'
import type { Plan } from '../../domain/plan'
import type { DisplayUnit } from '../../domain/units'
import { renderPng } from './renderPng'

export interface ExportSettings {
  format: ExportFormat
  title: string
  fileName: string
  unit: DisplayUnit
  includeMeasures: boolean
  includeGrid: boolean
  pngResolution: PngResolution
  paper: PaperSize
  pdfScale: PdfScale
}

export interface ExportResult {
  blob: Blob
  fileName: string
  /** Aviso para mostrar junto al éxito (p. ej. que el PNG se redujo). */
  notice?: string
}

export async function createExport(plan: Plan, s: ExportSettings, now = new Date()): Promise<ExportResult> {
  const built = buildExportScene(plan, {
    unit: s.unit,
    includeMeasures: s.includeMeasures,
    includeGrid: s.includeGrid,
    title: s.title,
  })
  if (!built.ok) throw new Error(built.error)
  const scene = built.scene
  const fileName = safeFileName(s.fileName, s.format)
  const svg = sceneToSvg(scene)

  switch (s.format) {
    case 'svg':
      return { fileName, blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }) }
    case 'png': {
      const size = pngSize(scene.bounds, s.pngResolution)
      if (!size.ok) throw new Error(size.error)
      const blob = await renderPng(svg, size.width, size.height)
      const notice = size.reduced
        ? `La imagen se redujo a ${size.width} × ${size.height} px (máximo ${PNG_MAX_SIDE_PX} por lado).`
        : undefined
      return { fileName, blob, notice }
    }
    case 'pdf': {
      const layout = layoutPdf(scene, s.paper, s.pdfScale)
      if (!layout.ok) throw new Error(layout.error)
      const { renderPdf } = await import('./renderPdf')
      return { fileName, blob: await renderPdf(svg, layout.layout, scene.title, now) }
    }
    case 'dxf': {
      const { renderDxf } = await import('./renderDxf')
      return { fileName, blob: new Blob([await renderDxf(scene)], { type: 'application/dxf' }) }
    }
  }
}
