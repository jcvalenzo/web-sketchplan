import { describe, expect, it } from 'vitest'
import { decidePointer, NO_PEN, PALM_REJECTION_MS, parsePenOnly, penAfter } from './pointerPolicy'
import type { PointerContext } from './pointerPolicy'

const ctx = (over: Partial<PointerContext>): PointerContext => ({
  pointerType: 'touch',
  pen: NO_PEN,
  now: 10_000,
  penOnly: false,
  touches: 0,
  ...over,
})

describe('lápiz y táctil', () => {
  it('con un lápiz apoyado, un toque de dedo se ignora; sin lápiz reciente, el dedo se acepta', () => {
    const penDown = penAfter(NO_PEN, 'down', 9_000)
    expect(decidePointer(ctx({ pen: penDown }))).toBe('ignore')
    expect(decidePointer(ctx({}))).toBe('draw')
    // El lápiz y el mouse siempre editan.
    expect(decidePointer(ctx({ pointerType: 'pen', pen: penDown }))).toBe('draw')
    expect(decidePointer(ctx({ pointerType: 'mouse' }))).toBe('draw')
  })

  it('dos dedos sin lápiz permiten pellizco y desplazamiento', () => {
    expect(decidePointer(ctx({ touches: 1 }))).toBe('navigate')
    expect(decidePointer(ctx({ touches: 1, penOnly: true }))).toBe('navigate')
  })

  it('pasada la ventana de tiempo tras levantar el lápiz, el dedo vuelve a aceptarse (con "Solo lápiz" desactivado)', () => {
    const up = penAfter(penAfter(NO_PEN, 'down', 0), 'up', 1_000)
    expect(decidePointer(ctx({ pen: up, now: 1_000 + PALM_REJECTION_MS - 1 }))).toBe('ignore')
    expect(decidePointer(ctx({ pen: up, now: 1_000 + PALM_REJECTION_MS }))).toBe('draw')
    // Con "Solo lápiz", el dedo solo mueve la vista.
    expect(decidePointer(ctx({ pen: up, now: 1_000 + PALM_REJECTION_MS, penOnly: true }))).toBe('navigate')
  })

  it('un reloj no finito no deja pasar la palma por error ni la ignora para siempre', () => {
    const up = penAfter(NO_PEN, 'up', 1_000)
    expect(decidePointer(ctx({ pen: up, now: Number.NaN }))).toBe('draw')
  })
})

describe('preferencia "Solo lápiz"', () => {
  it('valores inválidos o ausentes quedan sin decidir, sin lanzar errores', () => {
    for (const raw of [null, undefined, '', 'true', 'ON', 1, {}]) expect(parsePenOnly(raw)).toBeNull()
    expect(parsePenOnly('on')).toBe(true)
    expect(parsePenOnly('off')).toBe(false)
  })
})
