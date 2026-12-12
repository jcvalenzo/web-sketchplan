// Ajuste de puntos a la cuadrícula o a vértices existentes. TypeScript puro: sin React ni DOM.
import { distance } from './geometry/segment'
import type { Vec } from './plan'
import { snapsToGrid } from './tools'
import type { Tool } from './tools'

export interface SnapOptions {
  /** Ajuste activo (interruptor encendido y sin Alt). */
  enabled: boolean
  tool: Tool
  /** Paso de la cuadrícula en unidades del lienzo (el cuadro menor visible). */
  step: number
  /** Vértices existentes; uno dentro de `capture` tiene prioridad sobre la cuadrícula. */
  vertices: readonly Vec[]
  /** Distancia de captura de vértices, en unidades del lienzo. */
  capture: number
}

/** Punto ajustado para una herramienta de dibujo: solo si el ajuste está activo y la herramienta lo usa. */
export function snapPoint(p: Vec, o: SnapOptions): Vec {
  if (!o.enabled || !snapsToGrid(o.tool)) return p
  return snapToGridOrVertex(p, o)
}

/** Al vértice más cercano dentro de la captura, o a la intersección de cuadrícula más cercana (también al mover vértices). */
export function snapToGridOrVertex(p: Vec, o: Pick<SnapOptions, 'step' | 'vertices' | 'capture'>): Vec {
  let best: Vec | null = null
  let bestDist = o.capture
  for (const v of o.vertices) {
    const d = distance(v, p)
    if (d <= bestDist) {
      best = v
      bestDist = d
    }
  }
  if (best) return { x: best.x, y: best.y }
  if (!(o.step > 0) || !Number.isFinite(o.step)) return p
  return { x: Math.round(p.x / o.step) * o.step, y: Math.round(p.y / o.step) * o.step }
}

/**
 * Desplazamiento al arrastrar vértices: el ancla (el vértice más cercano al puntero) se mueve lo que el puntero
 * y, si hay opciones de ajuste, cae en la cuadrícula o en otro vértice. Sin opciones el movimiento es libre.
 */
export function dragDelta(anchor: Vec, pointerDelta: Vec, snap: Pick<SnapOptions, 'step' | 'vertices' | 'capture'> | null): Vec {
  const target = { x: anchor.x + pointerDelta.x, y: anchor.y + pointerDelta.y }
  const end = snap ? snapToGridOrVertex(target, snap) : target
  return { x: end.x - anchor.x, y: end.y - anchor.y }
}
