// Qué hacer con cada puntero que toca el lienzo (mouse, lápiz o dedo). TypeScript puro: sin React ni DOM.
// Sirve para dibujar con lápiz apoyando la mano: los toques de la palma se ignoran.

/** Después de levantar el lápiz, durante este tiempo los dedos se siguen ignorando (la palma suele quedar apoyada). */
export const PALM_REJECTION_MS = 500

export const PEN_ONLY_KEY = 'sketchplan.penOnly'

/** Estado del lápiz que lleva el lienzo. Los tiempos en ms, del mismo reloj que `now`. */
export interface PenState {
  /** Hay un lápiz apoyado. */
  down: boolean
  /** Cuándo se levantó el lápiz por última vez; null si nunca se usó. */
  lastUpAt: number | null
}

export const NO_PEN: PenState = { down: false, lastUpAt: null }

/**
 * - draw: el puntero edita como siempre (dibuja, elige, arrastra);
 * - navigate: solo desplaza la vista (o, con otro dedo apoyado, pellizca para zoom);
 * - ignore: no hace nada.
 */
export type PointerDecision = 'draw' | 'navigate' | 'ignore'

export interface PointerContext {
  /** `pointerType` del evento: "mouse", "pen" o "touch" (otros valores se tratan como mouse). */
  pointerType: string
  pen: PenState
  now: number
  /** "Solo lápiz para dibujar": el dedo solo mueve la vista. */
  penOnly: boolean
  /** Dedos ya apoyados (sin contar este). */
  touches: number
}

/** Decide qué hace un puntero al apoyarse. */
export function decidePointer({ pointerType, pen, now, penOnly, touches }: PointerContext): PointerDecision {
  if (pointerType !== 'touch') return 'draw'
  const penRecent = pen.down || (pen.lastUpAt !== null && Number.isFinite(now) && now - pen.lastUpAt < PALM_REJECTION_MS)
  if (penRecent) return 'ignore'
  // Un segundo dedo siempre es pellizco o desplazamiento con dos dedos.
  if (penOnly || touches > 0) return 'navigate'
  return 'draw'
}

/** Estado del lápiz después de apoyarlo o levantarlo. */
export function penAfter(pen: PenState, event: 'down' | 'up', now: number): PenState {
  return event === 'down' ? { ...pen, down: true } : { down: false, lastUpAt: now }
}

/** Preferencia "Solo lápiz" guardada: true, false, o null si nunca se decidió (todavía no se detectó un lápiz). */
export function parsePenOnly(raw: unknown): boolean | null {
  return raw === 'on' ? true : raw === 'off' ? false : null
}
