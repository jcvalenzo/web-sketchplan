// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import { applyMeasure } from '../domain/scale'
import { App } from './App'

afterEach(cleanup)

function measuredPlan() {
  const plan = addPolyline(createEmptyPlan(), [{ x: 0, y: 0 }, { x: 400, y: 0 }], false)
  const result = applyMeasure(plan, 's1', 4000)
  if (!result.ok) throw new Error('medida rechazada')
  return result.plan
}

describe('Limpiar todo', () => {
  it('muestra el modal; Cancelar no borra y Confirmar sí', () => {
    render(<App initialPlan={measuredPlan()} />)
    expect(screen.getByText('4 m')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar todo' }))
    expect(screen.getByRole('dialog', { name: '¿Limpiar todo?' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('4 m')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar todo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Borrar todo' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('4 m')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(screen.getByText('4 m')).toBeTruthy()
  })
})
