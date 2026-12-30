// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MODE_KEY } from '../domain/modes'
import { App } from './App'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

const modes = () => within(screen.getByRole('radiogroup', { name: 'Modo de trabajo' }))
const mode = (name: RegExp) => modes().getByRole('radio', { name })

describe('selector de modo', () => {
  it('muestra Dibujar, Medir y 3D activos; empieza en Dibujar', () => {
    render(<App />)
    expect(mode(/Dibujar/).hasAttribute('disabled')).toBe(false)
    expect(mode(/Medir/).hasAttribute('disabled')).toBe(false)
    expect(mode(/3D/).hasAttribute('disabled')).toBe(false)
    expect(mode(/Dibujar/).getAttribute('aria-checked')).toBe('true')
  })

  it('el atajo 2 cambia a Medir y el modo se recuerda al recargar', async () => {
    render(<App />)
    fireEvent.keyDown(window, { key: '2' })
    await waitFor(() => expect(mode(/Medir/).getAttribute('aria-checked')).toBe('true'))
    expect(window.localStorage.getItem(MODE_KEY)).toBe('measure')
    cleanup()
    render(<App />)
    expect(mode(/Medir/).getAttribute('aria-checked')).toBe('true')
  })
})

describe('modo 3D', () => {
  it('muestra la vista 3D y el panel de muros, sin herramientas; el plano no cambia', async () => {
    const { container } = render(<App />)
    fireEvent.keyDown(window, { key: '3' })
    await waitFor(() => expect(mode(/3D/).getAttribute('aria-checked')).toBe('true'))
    expect(screen.getByRole('heading', { name: 'Vista 3D' })).toBeTruthy()
    expect(screen.queryByRole('radiogroup', { name: 'Herramientas' })).toBeNull()
    expect(container.querySelector('svg.canvas')).toBeNull()
    // jsdom no tiene WebGL: se avisa en vez de fallar.
    expect(await screen.findByText(/no permite WebGL/)).toBeTruthy()
  })

  it('un espesor fuera de rango se rechaza con un mensaje; uno válido se guarda', async () => {
    window.localStorage.setItem(MODE_KEY, '3d')
    render(<App />)
    const thickness = screen.getByLabelText('Espesor de muros (mm)')
    fireEvent.change(thickness, { target: { value: '0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(screen.getByRole('alert').textContent).toMatch(/espesor/)
    fireEvent.change(thickness, { target: { value: '150' } })
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(window.localStorage.getItem('sketchplan.walls3d')).toBe('{"thicknessMm":150,"heightMm":2400}')
  })
})
