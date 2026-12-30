// Piezas de dibujo del lienzo, sin estado: reciben coordenadas del lienzo y devuelven SVG.
import { memo } from 'react'
import type { PointerEvent } from 'react'
import { distance, rectangleCorners } from '../../domain/figures'
import { labelCenter, labelSize } from '../../domain/labels'
import type { Vec } from '../../domain/plan'
import type { Tool } from '../../domain/tools'

/** Tamaño de los textos en píxeles de pantalla, sin importar el zoom. */
export const FONT_PX = 14
/** Largo (px) de cada mitad de la marca del punto medio. */
export const TICK_PX = 5
/** Separación entre la etiqueta y su línea (deja libre la marca del punto medio) y radio de sus esquinas, en px. */
const LABEL_GAP_PX = TICK_PX + 3
const LABEL_RADIUS_PX = 4
export const GRID_PATTERN_ID = 'sp-grid'

/**
 * Patrón de la cuadrícula en unidades del lienzo: un cuadro mayor con sus líneas menores interiores.
 * Memorizado: solo cambia con el paso, no al mover el puntero ni al desplazar la vista.
 */
export const GridPattern = memo(function GridPattern({ minor, major }: { minor: number; major: number }) {
  const n = Math.round(major / minor)
  let minorPath = ''
  for (let i = 1; i < n; i++) minorPath += `M${i * minor} 0V${major}M0 ${i * minor}H${major}`
  // Las líneas mayores van en los bordes del cuadro; cada mitad la completa el cuadro vecino.
  const majorPath = `M0 0V${major}M${major} 0V${major}M0 0H${major}M0 ${major}H${major}`
  return (
    <defs>
      <pattern id={GRID_PATTERN_ID} patternUnits="userSpaceOnUse" width={major} height={major}>
        {minorPath && <path className="grid-minor" d={minorPath} />}
        <path className="grid-major" d={majorPath} />
      </pattern>
    </defs>
  )
})

interface MeasureLabelProps {
  text: string
  approx: boolean
  /** Extremos del segmento al que pertenece; la etiqueta va corrida desde su punto medio. */
  a: Vec
  b: Vec
  unitsPerPx: number
  /** Muro que se está midiendo (modo Medir): etiqueta destacada. */
  current?: boolean
  onPointerDown?: (e: PointerEvent) => void
}

/** Etiqueta de medida: caja redondeada con el texto, siempre horizontal y del mismo tamaño en pantalla. */
export function MeasureLabel({ text, approx, a, b, unitsPerPx, current = false, onPointerDown }: MeasureLabelProps) {
  const px = labelSize(text, FONT_PX)
  if (!px) return null
  const size = { w: px.w * unitsPerPx, h: px.h * unitsPerPx }
  const c = labelCenter(a, b, size, LABEL_GAP_PX * unitsPerPx)
  const className = `measure-label${approx ? ' approx' : ''}${current ? ' current' : ''}${onPointerDown ? ' clickable' : ''}`
  return (
    <g className={className} onPointerDown={onPointerDown}>
      <rect x={c.x - size.w / 2} y={c.y - size.h / 2} width={size.w} height={size.h} rx={LABEL_RADIUS_PX * unitsPerPx} />
      <text x={c.x} y={c.y} fontSize={FONT_PX * unitsPerPx}>
        {text}
      </text>
    </g>
  )
}

const toPoints = (ps: Vec[]) => ps.map((p) => `${p.x},${p.y}`).join(' ')

/** Vista previa del gesto mientras se arrastra (o el rectángulo de selección). */
export function Preview({ tool, stroke }: { tool: Tool; stroke: Vec[] }) {
  const a = stroke[0]
  const b = stroke[stroke.length - 1]
  switch (tool) {
    case 'freehand':
      return <polyline className="stroke" points={toPoints(stroke)} />
    case 'line':
      return <line className="stroke" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
    case 'rect':
      return <polygon className="stroke" points={toPoints(rectangleCorners(a, b))} />
    case 'circle':
      return <circle className="stroke" cx={a.x} cy={a.y} r={distance(a, b)} />
    case 'select':
      return <polygon className="selection-rect" points={toPoints(rectangleCorners(a, b))} />
    default:
      return null
  }
}
