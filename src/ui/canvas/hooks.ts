// Conexión del lienzo con el DOM: tamaño, rueda y tecla Espacio. La lógica de la vista está en domain/viewport.
import { useEffect, useState } from 'react'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { Vec } from '../../domain/plan'
import { zoomAt } from '../../domain/viewport'
import type { Size, Viewport } from '../../domain/viewport'

/** Sensibilidad de la rueda; el pellizco del trackpad llega como rueda con Ctrl y deltas chicos. */
const WHEEL_ZOOM = 0.002
const WHEEL_ZOOM_CTRL = 0.01

/** Posición del puntero en píxeles, relativa a la esquina del contenido del elemento (sin el borde). */
export function localPoint(el: Element, e: { clientX: number; clientY: number }): Vec {
  const rect = el.getBoundingClientRect()
  return { x: e.clientX - rect.left - el.clientLeft, y: e.clientY - rect.top - el.clientTop }
}

/**
 * Tamaño del elemento en píxeles (`fallback` hasta medirlo, o si no hay ResizeObserver, como en las pruebas).
 * `onFirstSize` se llama una vez con la primera medición real.
 */
export function useElementSize(ref: RefObject<Element | null>, fallback: Size, onFirstSize: (size: Size) => void): Size {
  const [size, setSize] = useState(fallback)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let measured = false
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width <= 0 || height <= 0) return
      const next = { w: width, h: height }
      setSize(next)
      if (!measured) onFirstSize(next)
      measured = true
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, onFirstSize])
  return size
}

/** Rueda: zoom centrado en el puntero. Se registra a mano porque React la deja pasiva y hay que evitar el zoom de la página. */
export function useWheelZoom(ref: RefObject<SVGSVGElement | null>, setViewport: Dispatch<SetStateAction<Viewport>>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const target = el
    function handleWheel(e: WheelEvent) {
      e.preventDefault()
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY
      const s = localPoint(target, e)
      setViewport((v) => zoomAt(v, s, Math.exp(-dy * (e.ctrlKey ? WHEEL_ZOOM_CTRL : WHEEL_ZOOM))))
    }
    target.addEventListener('wheel', handleWheel, { passive: false })
    return () => target.removeEventListener('wheel', handleWheel)
  }, [ref, setViewport])
}

/** true mientras se mantiene Espacio con el puntero sobre el lienzo (`hovering`), fuera de los campos de texto. */
export function useSpaceHeld(hovering: RefObject<boolean>): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || !hovering.current) return
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea')) return
      e.preventDefault()
      setHeld(true)
    }
    function handleKeyUp(e: KeyboardEvent) {
      if (e.code !== 'Space') return
      setHeld((was) => {
        if (was) e.preventDefault()
        return false
      })
    }
    const release = () => setHeld(false)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', release)
    }
  }, [hovering])
  return held
}
