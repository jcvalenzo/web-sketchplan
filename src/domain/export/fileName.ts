// Nombre del archivo exportado. TypeScript puro.

export type ExportFormat = 'pdf' | 'png' | 'svg' | 'dxf'

export const EXPORT_FORMATS: readonly ExportFormat[] = ['pdf', 'png', 'svg', 'dxf']

export function isExportFormat(v: unknown): v is ExportFormat {
  return EXPORT_FORMATS.some((f) => f === v)
}

/** Nombre cuando el escrito queda vacío. */
export const DEFAULT_FILE_NAME = 'plano'
/** Largo máximo del nombre, sin la extensión. */
const MAX_NAME_LENGTH = 100

/**
 * Nombre seguro con la extensión dada (sin punto, p. ej. "pdf" o "json"): solo letras (con tildes y ñ), números, espacios y . _ -;
 * lo demás (barras, dos puntos, comodines…) pasa a espacio. Sin puntos al inicio o al final, sin espacios
 * repetidos y sin repetir la extensión. Si queda vacío, DEFAULT_FILE_NAME.
 */
export function safeFileName(name: unknown, extension: string): string {
  const raw = typeof name === 'string' ? name : ''
  const repeated = new RegExp(`\\.${extension}$`, 'i')
  const clean = raw
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ._-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(repeated, '')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .slice(0, MAX_NAME_LENGTH)
    .trim()
  return `${clean || DEFAULT_FILE_NAME}.${extension}`
}
