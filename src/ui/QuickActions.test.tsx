// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import { App } from './App'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

// jsdom no simula punteros activos y su captura lanza error; en los navegadores funciona.
Element.prototype.setPointerCapture = () => {}

/** Una línea casi horizontal: de (0,0) a (400,30). */
const tilted = () =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 30 },
    ],
    false,
  )

async function selectFirstSegment(container: HTMLElement) {
  const radio = screen.getByRole('radio', { name: /Seleccionar/ })
  fireEvent.click(radio)
  await waitFor(() => expect(radio.getAttribute('aria-checked')).toBe('true'))
  const hit = container.querySelector('line.hit')
  if (!hit) throw new Error('sin línea')
  fireEvent.pointerDown(hit, { button: 0, isPrimary: true })
  fireEvent.pointerUp(container.querySelector('svg.canvas') as Element, { isPrimary: true })
}

describe('barra de acciones rápidas', () => {
  it('aparece al seleccionar un segmento, con sus botones', async () => {
    const { container } = render(<App initialPlan={tilted()} />)
    expect(screen.queryByRole('toolbar', { name: 'Acciones del segmento' })).toBeNull()
    await selectFirstSegment(container)
    const bar = within(screen.getByRole('toolbar', { name: 'Acciones del segmento' }))
    for (const name of ['Hacer horizontal', 'Hacer vertical', 'Dividir', 'Curvar', 'Bloquear medida', 'Eliminar']) {
      expect(bar.getByRole('button', { name: new RegExp(name) })).toBeTruthy()
    }
    expect(bar.getByRole('button', { name: /Curvar/ }).hasAttribute('disabled')).toBe(true)
    // Sin medida, no hay nada que bloquear.
    expect(bar.getByRole('button', { name: /Bloquear medida/ }).hasAttribute('disabled')).toBe(true)
  })

  it('"Hacer horizontal" es una sola entrada de deshacer; el atajo Shift+D divide', async () => {
    const { container } = render(<App initialPlan={tilted()} />)
    await selectFirstSegment(container)
    const end = () => ['x2', 'y2'].map((k) => Number(container.querySelector('line.seg')?.getAttribute(k)))
    fireEvent.click(screen.getByRole('button', { name: /Hacer horizontal/ }))
    const [x2, y2] = end()
    expect(y2).toBe(0)
    expect(x2).toBeCloseTo(Math.hypot(400, 30), 9)
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(end()).toEqual([400, 30])

    fireEvent.keyDown(window, { key: 'D', shiftKey: true })
    expect(container.querySelectorAll('line.seg')).toHaveLength(2)
  })
})
