// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import { App } from './App'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

// jsdom no simula punteros activos y su captura lanza error; en los navegadores funciona.
Element.prototype.setPointerCapture = () => {}

const rectangle = () =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
      { x: 0, y: 300 },
    ],
    true,
  )

/** Índice del segmento resaltado (seleccionado) en el lienzo. */
const selectedIndex = (container: HTMLElement) =>
  [...container.querySelectorAll('line.seg')].findIndex((l) => l.classList.contains('selected'))

async function enterMeasure() {
  const radio = within(screen.getByRole('radiogroup', { name: 'Modo de trabajo' })).getByRole('radio', { name: /Medir/ })
  fireEvent.click(radio)
  await waitFor(() => expect(radio.getAttribute('aria-checked')).toBe('true'))
}

describe('modo Medir', () => {
  it('"Guardar y siguiente" guarda la medida y pasa al siguiente muro sin medida', async () => {
    const { container } = render(<App initialPlan={rectangle()} />)
    await enterMeasure()
    expect(selectedIndex(container)).toBe(0)
    expect(screen.getByText('0 de 4 medidas')).toBeTruthy()
    // Sin herramientas en este modo.
    expect(screen.queryByRole('radiogroup', { name: 'Herramientas' })).toBeNull()

    fireEvent.change(screen.getByLabelText('Medida del muro resaltado'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y siguiente' }))

    expect(selectedIndex(container)).toBe(1)
    expect(screen.getByText('1 de 4 medidas')).toBeTruthy()
    expect(screen.getByText('4 m')).toBeTruthy()
  })

  it('una medida inválida muestra el error y no avanza', async () => {
    const { container } = render(<App initialPlan={rectangle()} />)
    await enterMeasure()
    fireEvent.change(screen.getByLabelText('Medida del muro resaltado'), { target: { value: 'abc' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y siguiente' }))
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(selectedIndex(container)).toBe(0)
    expect(screen.getByText('0 de 4 medidas')).toBeTruthy()
  })

  it('arrastrar un muro no lo mueve', async () => {
    const { container } = render(<App initialPlan={rectangle()} />)
    await enterMeasure()
    const svg = container.querySelector('svg.canvas')
    const hit = container.querySelector('line.hit')
    if (!svg || !hit) throw new Error('sin lienzo')
    const coords = () => ['x1', 'y1', 'x2', 'y2'].map((k) => container.querySelector('line.seg')?.getAttribute(k))
    const before = coords()
    fireEvent.pointerDown(hit, { button: 0, isPrimary: true, clientX: 200, clientY: 100 })
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 300, clientY: 200 })
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 300, clientY: 200 })
    expect(coords()).toEqual(before)
    expect(screen.getByRole('button', { name: 'Deshacer' }).hasAttribute('disabled')).toBe(true)
  })
})
