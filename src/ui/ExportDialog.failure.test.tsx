// @vitest-environment jsdom
// Archivo aparte: aquí la exportación se simula fallando para todo el archivo.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import { App } from './App'

vi.mock('./export/createExport', () => ({
  createExport: () => Promise.reject(new Error('Fallo simulado al exportar.')),
}))

afterEach(cleanup)

describe('Exportar con error', () => {
  it('muestra el error en el diálogo, no descarga nada y el plano no cambia', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:prueba')
    const plan = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 400, y: 0 },
      ],
      false,
    )
    const { container } = render(<App initialPlan={plan} />)
    const before = container.querySelector('svg.canvas')?.innerHTML

    fireEvent.click(screen.getByRole('button', { name: /^Exportar/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Exportar plano' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Exportar PDF' }))

    expect(await within(dialog).findByText('Fallo simulado al exportar.')).toBeTruthy()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    // El diálogo sigue abierto para reintentar; al cerrarlo, el dibujo y el historial están igual.
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(container.querySelector('svg.canvas')?.innerHTML).toBe(before)
    expect((screen.getByRole('button', { name: 'Deshacer' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
