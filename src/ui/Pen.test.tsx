// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PEN_ONLY_KEY } from '../domain/pointerPolicy'
import { App } from './App'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

// jsdom no simula punteros activos y su captura lanza error; en los navegadores funciona.
Element.prototype.setPointerCapture = () => {}

const penSwitch = () => screen.getByRole('switch', { name: /Solo lápiz para dibujar/ }) as HTMLInputElement

function strokeWith(svg: Element, pointerType: string, pointerId: number) {
  const base = { pointerType, pointerId, isPrimary: true, button: 0 }
  fireEvent.pointerDown(svg, { ...base, clientX: 10, clientY: 10 })
  fireEvent.pointerMove(svg, { ...base, clientX: 300, clientY: 200 })
  fireEvent.pointerUp(svg, { ...base, clientX: 300, clientY: 200 })
}

describe('lápiz', () => {
  it('al detectar un lápiz se activa "Solo lápiz"; el lápiz dibuja y el dedo no', async () => {
    const { container } = render(<App />)
    const svg = container.querySelector('svg.canvas')
    if (!svg) throw new Error('sin lienzo')
    expect(penSwitch().checked).toBe(false)

    strokeWith(svg, 'pen', 1)
    await waitFor(() => expect(penSwitch().checked).toBe(true))
    expect(window.localStorage.getItem(PEN_ONLY_KEY)).toBe('on')
    expect(screen.getByText(/Se detectó un lápiz/)).toBeTruthy()
    const drawn = container.querySelectorAll('line.seg').length
    expect(drawn).toBeGreaterThan(0)

    strokeWith(svg, 'touch', 2)
    expect(container.querySelectorAll('line.seg')).toHaveLength(drawn)
  })

  it('si se desactivó, detectar el lápiz otra vez no lo vuelve a activar', () => {
    window.localStorage.setItem(PEN_ONLY_KEY, 'off')
    const { container } = render(<App />)
    const svg = container.querySelector('svg.canvas')
    if (!svg) throw new Error('sin lienzo')
    strokeWith(svg, 'pen', 1)
    expect(penSwitch().checked).toBe(false)
  })
})
