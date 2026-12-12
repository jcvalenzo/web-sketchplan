// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import { App } from './App'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// jsdom no trae URL.createObjectURL ni revokeObjectURL: se simulan para ver la descarga.
const created: Blob[] = []
beforeEach(() => {
  created.length = 0
  URL.createObjectURL = vi.fn((blob: Blob) => {
    created.push(blob)
    return 'blob:prueba'
  })
  URL.revokeObjectURL = vi.fn()
})

const drawn = () =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
    ],
    false,
  )

describe('Exportar', () => {
  it('el botón abre el diálogo con los 4 formatos', async () => {
    render(<App initialPlan={drawn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Exportar/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Exportar plano' })
    const formats = within(dialog).getAllByRole('radio')
    expect(formats.map((r) => (r as HTMLInputElement).value)).toEqual(['pdf', 'png', 'svg', 'dxf'])
    // Cada formato muestra solo sus opciones: la hoja es del PDF, la resolución del PNG.
    expect(within(dialog).getByLabelText('Hoja')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('radio', { name: /PNG/ }))
    expect(within(dialog).queryByLabelText('Hoja')).toBeNull()
    expect(within(dialog).getByLabelText('Resolución')).toBeTruthy()
  })

  it('con el plano vacío está desactivado y dice por qué', () => {
    render(<App />)
    const button = screen.getByRole('button', { name: /^Exportar/ })
    expect((button as HTMLButtonElement).disabled).toBe(true)
    expect(button.getAttribute('aria-label')).toContain('el plano está vacío')
    expect(within(button).getByText('Plano vacío')).toBeTruthy()
  })

  it('elegir SVG descarga el archivo con un enlace temporal y lo libera', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<App initialPlan={drawn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Exportar/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Exportar plano' })
    fireEvent.click(within(dialog).getByRole('radio', { name: /SVG/ }))
    fireEvent.change(within(dialog).getByLabelText('Nombre del archivo'), { target: { value: 'Casa/Ñuñoa:1?' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Exportar SVG' }))

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1))
    const link = click.mock.instances[0] as unknown as HTMLAnchorElement
    expect(link.download).toBe('Casa Ñuñoa 1.svg')
    expect(link.href).toBe('blob:prueba')
    expect(created[0].type).toContain('image/svg+xml')
    expect(await created[0].text()).toContain('<svg')
    await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:prueba'))
    // El diálogo se cierra y queda el mensaje de éxito.
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByText(/Plano exportado como «Casa Ñuñoa 1\.svg»/)).toBeTruthy()
  })
})
