// PDF: pone el SVG de exportación en una hoja con jspdf y svg2pdf.js, y agrega el pie.
// Las dos librerías se cargan con import() dinámico, solo al exportar PDF (no engordan la carga inicial).
// La hoja y la escala las calcula el dominio (layoutPdf); aquí solo se dibuja.
import { FOOTER_MM, pdfFooter, SHEET_MARGIN_MM } from '../../domain/export/pdf'
import type { PdfLayout } from '../../domain/export/pdf'

/** Tamaño de letra del pie y de la nota, en puntos. */
const FOOTER_PT = 9

export async function renderPdf(svg: string, layout: PdfLayout, title: string, date: Date): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')])
  const element = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
  if (element.tagName !== 'svg') throw new Error('No se pudo preparar el dibujo para el PDF.')

  const doc = new jsPDF({ orientation: layout.orientation, unit: 'mm', format: layout.paper.toLowerCase() })
  const { x, y, w, h } = layout.drawing
  await svg2pdf(element, doc, { x, y, width: w, height: h })

  // Fuente estándar de PDF (Helvetica, codificación WinAnsi): acentos, ñ y ° se ven bien.
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(FOOTER_PT)
  doc.setTextColor(0, 0, 0)
  const baseline = layout.sheet.h - SHEET_MARGIN_MM
  doc.text(pdfFooter(title, date, layout), SHEET_MARGIN_MM, baseline)
  if (layout.note) doc.text(layout.note, SHEET_MARGIN_MM, baseline - FOOTER_MM / 2)
  return doc.output('blob')
}
