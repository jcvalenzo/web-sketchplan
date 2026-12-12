import { describe, expect, it } from 'vitest'
import { createHistory, push, undo } from './history'
import { addPolyline, clearPlan, createEmptyPlan, isEmptyPlan } from './plan'
import { applyMeasure } from './scale'

function drawnPlan() {
  const plan = addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
    ],
    true,
  )
  const result = applyMeasure(plan, 's1', 4000)
  if (!result.ok) throw new Error('medida rechazada')
  return result.plan
}

describe('limpiar todo', () => {
  it('deja el plano vacío, sin escala', () => {
    const plan = drawnPlan()
    expect(plan.scale).toBeDefined()

    const cleared = clearPlan(plan)

    expect(cleared).toEqual(createEmptyPlan())
    expect(cleared.scale).toBeUndefined()
    expect(isEmptyPlan(cleared)).toBe(true)
  })

  it('deshacer restaura exactamente el plano anterior', () => {
    const plan = drawnPlan()
    const before = structuredClone(plan)

    const history = undo(push(createHistory(plan), clearPlan(plan)))

    expect(history.present).toEqual(before)
    expect(history.future[0]).toEqual(createEmptyPlan())
  })

  it('limpiar un plano vacío no agrega un paso al historial', () => {
    const empty = createEmptyPlan()
    const history = push(createHistory(empty), clearPlan(empty))
    expect(history.past).toHaveLength(0)
  })
})
