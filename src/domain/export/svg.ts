// SVG de exportación como texto, desde la escena. TypeScript puro: sin React ni DOM.
// Sin scripts, estilos externos ni atributos de eventos: solo elementos de dibujo con atributos fijos.
// Todo texto del usuario pasa por `escapeXml`. Unidades: el viewBox está en mm del plano y el ancho y alto
// del documento también, así que 1 unidad del SVG = 1 mm del plano.
import { arcPoint } from '../geometry/segment'
import type { Box } from '../geometry/segment'
import { PRINT_BACKGROUND, PRINT_COLORS, PRINT_FONT_FAMILY, PRINT_STROKE_MM } from './palette'
import type { ExportScene, ScenePrimitive } from './scene'

/** Escapa &, <, >, comillas dobles y simples para texto y atributos XML. */
export function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

/** Número compacto para el SVG: 3 decimales como máximo, sin "-0". */
function n(v: number): string {
  const r = Math.round(v * 1000) / 1000
  return String(r === 0 ? 0 : r)
}

export function sceneToSvg(scene: ExportScene): string {
  const b = scene.bounds
  const w = b.maxX - b.minX
  const h = b.maxY - b.minY
  const body = scene.primitives.map(primitiveSvg).join('\n')
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(w)}mm" height="${n(h)}mm" viewBox="${viewBox(b)}">`,
    `<title>${escapeXml(scene.title)}</title>`,
    `<rect x="${n(b.minX)}" y="${n(b.minY)}" width="${n(w)}" height="${n(h)}" fill="${PRINT_BACKGROUND}"/>`,
    body,
    '</svg>',
    '',
  ].join('\n')
}

function viewBox(b: Box): string {
  return [b.minX, b.minY, b.maxX - b.minX, b.maxY - b.minY].map(n).join(' ')
}

function stroke(p: ScenePrimitive): string {
  return `fill="none" stroke="${PRINT_COLORS[p.layer]}" stroke-width="${n(PRINT_STROKE_MM[p.layer])}" stroke-linecap="round"`
}

function primitiveSvg(p: ScenePrimitive): string {
  switch (p.kind) {
    case 'line':
      return `<line x1="${n(p.a.x)}" y1="${n(p.a.y)}" x2="${n(p.b.x)}" y2="${n(p.b.y)}" ${stroke(p)}/>`
    case 'circle':
      return `<circle cx="${n(p.center.x)}" cy="${n(p.center.y)}" r="${n(p.radius)}" ${stroke(p)}/>`
    case 'arc': {
      // Con y hacia abajo, el ángulo creciente gira en el sentido de las agujas del reloj: sweep-flag = 1.
      const from = arcPoint(p, p.startAngle)
      const to = arcPoint(p, p.endAngle)
      const large = p.endAngle - p.startAngle > Math.PI ? 1 : 0
      const r = n(p.radius)
      return `<path d="M${n(from.x)} ${n(from.y)}A${r} ${r} 0 ${large} 1 ${n(to.x)} ${n(to.y)}" ${stroke(p)}/>`
    }
    case 'text': {
      const anchor = p.align === 'middle' ? ' text-anchor="middle" dominant-baseline="central"' : ''
      return (
        `<text x="${n(p.at.x)}" y="${n(p.at.y)}" font-family="${PRINT_FONT_FAMILY}" font-size="${n(p.height)}" ` +
        `fill="${PRINT_COLORS[p.layer]}"${anchor}>${escapeXml(p.text)}</text>`
      )
    }
  }
}
