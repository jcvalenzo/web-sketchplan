// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import type { Plan } from '../domain/plan'
import { AUTOSAVE_KEY, parseProject, serializeProject } from '../domain/project'
import { App } from './App'

beforeEach(() => window.localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const twoLines = (): Plan =>
  addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
      { x: 400, y: 300 },
    ],
    false,
  )

const lines = (container: HTMLElement) => container.querySelectorAll('line.seg').length

/** Elige un archivo en el selector oculto de "Abrir proyecto". */
function openFile(file: File) {
  fireEvent.change(screen.getByTestId('open-project-input'), { target: { files: [file] } })
}

describe('copia automática', () => {
  it('con un plano guardado, al montar pregunta si recuperarlo', async () => {
    window.localStorage.setItem(AUTOSAVE_KEY, serializeProject(twoLines()))
    const { container } = render(<App />)
    const dialog = await screen.findByRole('dialog', { name: '¿Recuperar el plano guardado?' })
    expect(lines(container)).toBe(0)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Recuperar' }))
    await waitFor(() => expect(lines(container)).toBe(2))
    expect(screen.getByText('Plano recuperado.')).toBeTruthy()
  })

  it('"Empezar de nuevo" descarta la copia', async () => {
    window.localStorage.setItem(AUTOSAVE_KEY, serializeProject(twoLines()))
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Empezar de nuevo' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(window.localStorage.getItem(AUTOSAVE_KEY)).toBeNull()
  })

  it('guarda el plano un segundo después del último cambio', async () => {
    render(<App initialPlan={twoLines()} />)
    expect(window.localStorage.getItem(AUTOSAVE_KEY)).toBeNull()
    await waitFor(() => expect(window.localStorage.getItem(AUTOSAVE_KEY)).not.toBeNull(), { timeout: 2500 })
    const saved = parseProject(window.localStorage.getItem(AUTOSAVE_KEY))
    expect(saved.ok && saved.plan.segments).toHaveLength(2)
  })

  it('sin espacio en el navegador avisa y sugiere descargar el proyecto', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('lleno', 'QuotaExceededError')
    })
    render(<App initialPlan={twoLines()} />)
    expect(await screen.findByText(/No queda espacio.*Guardar proyecto/, undefined, { timeout: 2500 })).toBeTruthy()
  })
})

describe('archivo de proyecto', () => {
  it('"Guardar proyecto" descarga un .json que se vuelve a abrir igual', async () => {
    const blobs: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => (blobs.push(b), 'blob:prueba'))
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<App initialPlan={twoLines()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Guardar proyecto/ }))
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe('Sin título.json')
    expect(parseProject(await blobs[0].text())).toEqual({ ok: true, plan: twoLines() })
  })

  it('abrir un archivo no válido avisa y no cambia el plano', async () => {
    const { container } = render(<App initialPlan={twoLines()} />)
    openFile(new File(['{ roto'], 'casa.json', { type: 'application/json' }))
    expect(await screen.findByText(/no es un JSON válido.*El plano actual no cambió/)).toBeTruthy()
    openFile(new File(['hola'], 'casa.txt', { type: 'text/plain' }))
    expect(await screen.findByText(/Elige un archivo de proyecto \.json/)).toBeTruthy()
    expect(lines(container)).toBe(2)
    expect((screen.getByRole('button', { name: 'Deshacer' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('abrir un proyecto válido reemplaza el plano y se puede deshacer', async () => {
    const { container } = render(<App initialPlan={twoLines()} />)
    const other = addPolyline(
      createEmptyPlan(),
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
      ],
      true,
    )
    openFile(new File([serializeProject(other)], 'Casa <b>Ñuñoa</b>.json', { type: 'application/json' }))
    await waitFor(() => expect(lines(container)).toBe(4))
    // El nombre del archivo se muestra como texto, sin interpretar HTML.
    expect(screen.getByText(/Proyecto «Casa <b>Ñuñoa<\/b>\.json» abierto/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(lines(container)).toBe(2)
  })
})
