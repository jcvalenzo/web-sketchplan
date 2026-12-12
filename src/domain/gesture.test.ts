import { describe, expect, it } from 'vitest'
import { classifyGesture } from './gesture'
import { DRAG_DEAD_ZONE_PX } from './tolerances'

describe('classifyGesture', () => {
  const start = { x: 100, y: 100 }

  it('un movimiento menor a la zona muerta es un toque', () => {
    expect(classifyGesture(start, start)).toBe('tap')
    expect(classifyGesture(start, { x: 103, y: 104 })).toBe('tap') // 5 px
  })

  it('desde la zona muerta es un arrastre', () => {
    expect(classifyGesture(start, { x: 100 + DRAG_DEAD_ZONE_PX, y: 100 })).toBe('drag')
    expect(classifyGesture(start, { x: 100 + DRAG_DEAD_ZONE_PX - 0.1, y: 100 })).toBe('tap')
  })
})
