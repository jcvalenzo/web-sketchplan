// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { THEME_KEY } from '../domain/theme'
import { App } from './App'

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

describe('modo claro / oscuro', () => {
  it('el botón cambia el tema de la página, se guarda y se recuerda al recargar', () => {
    // Se parte de una elección guardada: sin ella se sigue al sistema (ver initialTheme).
    window.localStorage.setItem(THEME_KEY, 'dark')
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Modo claro' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(THEME_KEY)).toBe('light')

    cleanup()
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('light')
    fireEvent.click(screen.getByRole('button', { name: 'Modo oscuro' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
