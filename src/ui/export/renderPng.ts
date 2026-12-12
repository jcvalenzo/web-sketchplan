// PNG: dibuja el SVG de exportación en un canvas con fondo blanco y lo entrega como Blob.
// El tamaño lo decide el dominio (pngSize); aquí solo se usa el DOM.
import { PRINT_BACKGROUND } from '../../domain/export/palette'

export const PNG_TAINTED_ERROR =
  'El navegador bloqueó la imagen por seguridad (el dibujo usa contenido de otro origen). No se pudo crear el PNG.'

/** Carga el SVG como imagen desde una URL temporal, que se libera al terminar. */
function loadSvg(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('No se pudo preparar la imagen del plano.'))
    img.src = url
  }).finally(() => URL.revokeObjectURL(url))
}

export async function renderPng(svg: string, width: number, height: number): Promise<Blob> {
  const img = await loadSvg(svg)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Este navegador no permite crear imágenes PNG.')
  ctx.fillStyle = PRINT_BACKGROUND
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)
  return new Promise<Blob>((resolve, reject) => {
    try {
      // Un canvas "contaminado" (contenido de otro origen) lanza SecurityError al exportar.
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo crear el PNG.'))), 'image/png')
    } catch (e) {
      reject(e instanceof DOMException && e.name === 'SecurityError' ? new Error(PNG_TAINTED_ERROR) : e)
    }
  })
}
