// Paleta de impresión: colores y grosores fijos de la exportación (fondo blanco, líneas y textos negros).
// No depende del tema de la app (theme.css): exportar en modo oscuro da el mismo archivo.
import type { ExportLayer } from './scene'

export const PRINT_BACKGROUND = '#ffffff'

/** Color de cada capa. Todo negro salvo la cuadrícula, que va en gris claro para no competir con el dibujo. */
export const PRINT_COLORS: Record<ExportLayer, string> = {
  walls: '#000000',
  doors: '#000000',
  windows: '#000000',
  measures: '#000000',
  texts: '#000000',
  rooms: '#000000',
  grid: '#d0d0d0',
}

/** Grosor de línea por capa, en mm del plano (escala con el dibujo, como un muro dibujado). */
export const PRINT_STROKE_MM: Record<ExportLayer, number> = {
  walls: 25,
  doors: 12,
  windows: 10,
  measures: 10,
  texts: 10,
  rooms: 10,
  grid: 6,
}

/** Fuente de los textos: genérica, sin archivos externos. */
export const PRINT_FONT_FAMILY = 'Helvetica, Arial, sans-serif'
