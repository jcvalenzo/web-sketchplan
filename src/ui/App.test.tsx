// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addPolyline, createEmptyPlan } from '../domain/plan'
import { applyMeasure } from '../domain/scale'
import { App } from './App'

afterEach(cleanup)

// jsdom no simula punteros activos y su captura lanza error; en los navegadores funciona.
Element.prototype.setPointerCapture = () => {}

/** Elige una herramienta del panel. Ark UI avisa el cambio de forma asíncrona, así que se espera a que quede activa. */
async function chooseTool(name: RegExp) {
  const radio = screen.getByRole('radio', { name })
  fireEvent.click(radio)
  await waitFor(() => expect(radio.getAttribute('aria-checked')).toBe('true'))
}

/** Hace clic en un interruptor y espera su nuevo estado. */
async function flip(name: string, expected: boolean) {
  const input = screen.getByRole('switch', { name }) as HTMLInputElement
  fireEvent.click(input)
  await waitFor(() => expect((screen.getByRole('switch', { name }) as HTMLInputElement).checked).toBe(expected))
}

function measuredPlan() {
  const plan = addPolyline(
    createEmptyPlan(),
    [
      { x: 0, y: 0 },
      { x: 400, y: 0 },
    ],
    false,
  )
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

describe('Mostrar cuadrícula', () => {
  beforeEach(() => window.localStorage.clear())

  it('quita y vuelve a mostrar el patrón, y lo recuerda al volver a montar', async () => {
    const { container, unmount } = render(<App />)
    const toggle = screen.getByRole('switch', { name: 'Mostrar cuadrícula' }) as HTMLInputElement
    expect(toggle.checked).toBe(true)
    expect(container.querySelector('pattern')).not.toBeNull()

    await flip('Mostrar cuadrícula', false)
    expect(container.querySelector('pattern')).toBeNull()

    unmount()
    const again = render(<App />)
    expect((screen.getByRole('switch', { name: 'Mostrar cuadrícula' }) as HTMLInputElement).checked).toBe(false)
    expect(again.container.querySelector('pattern')).toBeNull()

    await flip('Mostrar cuadrícula', true)
    expect(again.container.querySelector('pattern')).not.toBeNull()
  })
})

describe('Selección', () => {
  it('al seleccionar un segmento recibe el estilo de seleccionado, y la marca del medio abre su medida', async () => {
    const { container } = render(<App initialPlan={measuredPlan()} />)
    await chooseTool(/Seleccionar/)
    const seg = container.querySelector('line.seg')
    expect(seg?.classList.contains('selected')).toBe(false)

    const hit = container.querySelector('line.hit')
    if (!hit) throw new Error('sin línea para tocar')
    fireEvent.pointerDown(hit, { button: 0, isPrimary: true })
    expect(seg?.classList.contains('selected')).toBe(true)
    expect(container.querySelectorAll('circle.node.selected')).toHaveLength(2)

    const mark = container.querySelector('g circle.hit-area')
    if (!mark) throw new Error('sin marca del punto medio')
    fireEvent.pointerDown(mark, { button: 0, isPrimary: true })
    expect(document.activeElement).toBe(screen.getByLabelText('Medida'))
  })
})

describe('Etiquetas de medida', () => {
  it('se dibujan como caja con texto y tocarlas abre la edición de esa medida', async () => {
    const { container } = render(<App initialPlan={measuredPlan()} />)
    await chooseTool(/Seleccionar/)
    const label = screen.getByText('4 m').closest('g.measure-label')
    if (!label) throw new Error('sin etiqueta')
    expect(label.querySelector('rect')).not.toBeNull()
    expect(container.querySelector('foreignObject')).toBeNull()

    fireEvent.pointerDown(label, { button: 0, isPrimary: true })
    expect(container.querySelector('line.seg')?.classList.contains('selected')).toBe(true)
    expect(document.activeElement).toBe(screen.getByLabelText('Medida'))
  })
})

describe('Ajustar a cuadrícula', () => {
  beforeEach(() => window.localStorage.clear())

  it('cambia de estado (con clic o con la tecla A) y se conserva al volver a montar', async () => {
    const { unmount } = render(<App />)
    const toggle = () => screen.getByRole('switch', { name: 'Ajustar a cuadrícula' }) as HTMLInputElement
    expect(toggle().checked).toBe(true)

    await flip('Ajustar a cuadrícula', false)

    unmount()
    render(<App />)
    expect(toggle().checked).toBe(false)

    fireEvent.keyDown(window, { key: 'a' })
    await waitFor(() => expect(toggle().checked).toBe(true))
  })
})

describe('Dibujar una línea', () => {
  beforeEach(() => window.localStorage.clear())

  async function drawLine(container: HTMLElement) {
    const svg = container.querySelector('svg.canvas')
    if (!svg) throw new Error('sin lienzo')
    await chooseTool(/Línea/)
    fireEvent.pointerDown(svg, { button: 0, isPrimary: true, clientX: 101, clientY: 103 })
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 300, clientY: 200 })
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 305, clientY: 207 })
    const line = container.querySelector('line.seg')
    if (!line) throw new Error('no se dibujó la línea')
    return ['x1', 'y1', 'x2', 'y2'].map((k) => Number(line.getAttribute(k)))
  }

  it('con el ajuste activo los extremos caen en la cuadrícula; sin ajuste quedan donde se tocó', async () => {
    const snapped = await drawLine(render(<App />).container)
    for (const v of snapped) expect(Math.abs(v / 100 - Math.round(v / 100))).toBeLessThan(1e-9)
    cleanup()

    window.localStorage.clear()
    const view = render(<App />)
    await flip('Ajustar a cuadrícula', false)
    const free = await drawLine(view.container)
    expect(free.some((v) => Math.abs(v / 100 - Math.round(v / 100)) > 1e-6)).toBe(true)
    // el punto sin ajustar se ajusta al mismo que con ajuste (la cuadrícula más cercana)
    free.forEach((v, i) => expect(Math.abs(v - snapped[i])).toBeLessThanOrEqual(50))
  })
})

describe('Barra superior y ayuda', () => {
  it('muestra el nombre, Guardar desactivado y la ayuda de la herramienta activa', async () => {
    render(<App />)
    expect(screen.getByText('Sin título')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Guardar (próximamente)' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/si terminas cerca del inicio/)).toBeTruthy()
    await chooseTool(/Seleccionar/)
    expect(screen.getByText(/Toca para elegir/)).toBeTruthy()
  })
})

describe('Selección múltiple', () => {
  beforeEach(() => window.localStorage.clear())

  it('el rectángulo elige vértices y líneas, y arrastrar una línea elegida mueve todo junto', async () => {
    const { container } = render(<App initialPlan={measuredPlan()} />)
    const svg = container.querySelector('svg.canvas')
    if (!svg) throw new Error('sin lienzo')
    await chooseTool(/Seleccionar/)

    // rectángulo que cubre todo el lienzo
    fireEvent.pointerDown(svg, { button: 0, isPrimary: true, clientX: 1, clientY: 1 })
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 500, clientY: 300 })
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 999, clientY: 699 })
    expect(container.querySelectorAll('circle.node.selected')).toHaveLength(2)
    expect(container.querySelector('line.seg')?.classList.contains('selected')).toBe(true)

    const coords = () => ['x1', 'y1', 'x2', 'y2'].map((k) => Number(container.querySelector('line.seg')?.getAttribute(k)))
    const [x1, y1, x2, y2] = coords()
    const hit = container.querySelector('line.hit')
    if (!hit) throw new Error('sin línea para tocar')
    fireEvent.pointerDown(hit, { button: 0, isPrimary: true, clientX: 200, clientY: 100 })
    fireEvent.pointerMove(svg, { isPrimary: true, clientX: 260, clientY: 140 })
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 260, clientY: 140 })

    const [nx1, ny1, nx2, ny2] = coords()
    expect(nx1).not.toBe(x1)
    expect(ny1).not.toBe(y1)
    // se movió entera: mismo largo y misma medida
    expect(nx2 - nx1).toBeCloseTo(x2 - x1)
    expect(ny2 - ny1).toBeCloseTo(y2 - y1)
    expect(screen.getByText('4 m')).toBeTruthy()
    // sigue seleccionada, y Deshacer la devuelve a su lugar
    expect(container.querySelectorAll('circle.node.selected')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(coords()).toEqual([x1, y1, x2, y2])
  })

  it('un toque sobre el vacío quita la selección', async () => {
    const { container } = render(<App initialPlan={measuredPlan()} />)
    const svg = container.querySelector('svg.canvas')
    if (!svg) throw new Error('sin lienzo')
    await chooseTool(/Seleccionar/)
    fireEvent.pointerDown(svg, { button: 0, isPrimary: true, clientX: 1, clientY: 1 })
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 999, clientY: 699 })
    expect(container.querySelectorAll('circle.node.selected')).toHaveLength(2)
    fireEvent.pointerDown(svg, { button: 0, isPrimary: true, clientX: 900, clientY: 600 })
    fireEvent.pointerUp(svg, { isPrimary: true, clientX: 900, clientY: 600 })
    expect(container.querySelectorAll('circle.node.selected')).toHaveLength(0)
  })
})
