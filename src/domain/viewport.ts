// Vista del lienzo: qué parte del plano se ve y con qué zoom. TypeScript puro: sin React ni DOM.
// "Pantalla" son píxeles relativos a la esquina superior izquierda del lienzo; "mundo" son unidades del lienzo.
import type { Vec } from './plan'

/** Esquina superior izquierda visible (en el mundo) y píxeles de pantalla por unidad del lienzo. */
export interface Viewport {
  x: number
  y: number
  zoom: number
}

export interface Size {
  w: number
  h: number
}

export interface Bounds {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** Límites del zoom, en píxeles por unidad del lienzo (sin escala, 1 unidad = 1 mm). */
export const MIN_ZOOM = 0.002
export const MAX_ZOOM = 5

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

export function screenToWorld(v: Viewport, s: Vec): Vec {
  return { x: v.x + s.x / v.zoom, y: v.y + s.y / v.zoom }
}

export function worldToScreen(v: Viewport, p: Vec): Vec {
  return { x: (p.x - v.x) * v.zoom, y: (p.y - v.y) * v.zoom }
}

/** Multiplica el zoom por `factor` dejando fijo el punto del mundo que está bajo el píxel `s`. */
export function zoomAt(v: Viewport, s: Vec, factor: number): Viewport {
  const zoom = clampZoom(v.zoom * factor)
  const world = screenToWorld(v, s)
  return { x: world.x - s.x / zoom, y: world.y - s.y / zoom, zoom }
}

/** Desplaza la vista lo que se movió el puntero, en píxeles. */
export function panBy(v: Viewport, dx: number, dy: number): Viewport {
  return { ...v, x: v.x - dx / v.zoom, y: v.y - dy / v.zoom }
}

/**
 * Pellizco con dos dedos, relativo a la vista al empezar el gesto: el zoom sigue la distancia
 * entre los dedos y el punto del mundo que estaba entre ellos sigue al punto medio actual.
 */
export function pinch(start: Viewport, from: [Vec, Vec], to: [Vec, Vec]): Viewport {
  const d0 = Math.hypot(from[1].x - from[0].x, from[1].y - from[0].y)
  const d1 = Math.hypot(to[1].x - to[0].x, to[1].y - to[0].y)
  const zoom = clampZoom(d0 > 0 ? (start.zoom * d1) / d0 : start.zoom)
  const world = screenToWorld(start, midpoint(from[0], from[1]))
  const mid = midpoint(to[0], to[1])
  return { x: world.x - mid.x / zoom, y: world.y - mid.y / zoom, zoom }
}

/** Vista que muestra toda la caja `b` centrada, dejando `marginPx` píxeles a cada lado. */
export function fitBounds(b: Bounds, size: Size, marginPx = 0): Viewport {
  const w = Math.max(size.w - 2 * marginPx, 1)
  const h = Math.max(size.h - 2 * marginPx, 1)
  const bw = Math.max(b.maxX - b.minX, 1e-9)
  const bh = Math.max(b.maxY - b.minY, 1e-9)
  const zoom = clampZoom(Math.min(w / bw, h / bh))
  return {
    x: (b.minX + b.maxX) / 2 - size.w / 2 / zoom,
    y: (b.minY + b.maxY) / 2 - size.h / 2 / zoom,
    zoom,
  }
}

/**
 * Caja que muestra "Ajustar a pantalla": el contenido con `margin` alrededor, y como mínimo `minimum`
 * (así un plano vacío o pequeño no queda con un zoom exagerado).
 */
export function contentView(content: Bounds | null, minimum: Bounds, margin: number): Bounds {
  if (!content) return minimum
  return {
    minX: Math.min(minimum.minX, content.minX - margin),
    minY: Math.min(minimum.minY, content.minY - margin),
    maxX: Math.max(minimum.maxX, content.maxX + margin),
    maxY: Math.max(minimum.maxY, content.maxY + margin),
  }
}

function midpoint(a: Vec, b: Vec): Vec {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
