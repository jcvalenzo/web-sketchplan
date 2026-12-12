// Archivo de proyecto (.json) y copia automática en el navegador. TypeScript puro: leer el archivo y usar
// localStorage lo hace la UI.
//
// Formato: un sobre { app, version, plan } con la versión del formato del plano. Al abrir se valida de forma
// estricta (parsePlan): un archivo no válido nunca llega al plano. Ningún dato se inserta como HTML.
import { PLAN_VERSION } from './plan'
import type { Plan } from './plan'
import { parsePlan } from './planFormat'
import type { ParsePlanResult } from './planFormat'

/** Identifica los archivos de esta app. */
export const PROJECT_APP = 'sketchplan'
/** Tamaño máximo de un archivo de proyecto. */
export const MAX_PROJECT_BYTES = 5 * 1024 * 1024
/** Clave de la copia automática en localStorage. */
export const AUTOSAVE_KEY = 'sketchplan.autosave'
/** Espera tras el último cambio antes de guardar la copia automática. */
export const AUTOSAVE_DELAY_MS = 1000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Texto del archivo de proyecto. */
export function serializeProject(plan: Plan): string {
  return JSON.stringify({ app: PROJECT_APP, version: plan.version, plan }, null, 2)
}

/** Revisa nombre, tipo y tamaño antes de leer el archivo. Devuelve el error o null si se puede leer. */
export function checkProjectFile(file: { name: string; type: string; size: number }): string | null {
  if (!/\.json$/i.test(file.name)) return 'Elige un archivo de proyecto .json.'
  // Algunos sistemas no informan el tipo de un .json: vacío se acepta, otro tipo no.
  if (file.type && !/json/i.test(file.type)) return 'El archivo no es un proyecto .json.'
  if (!(file.size > 0)) return 'El archivo está vacío.'
  if (file.size > MAX_PROJECT_BYTES) return 'El archivo es demasiado grande (máximo 5 MB).'
  return null
}

/** Lee el texto de un proyecto: JSON, sobre de esta app y plano válido (migrado si es de una versión anterior). */
export function parseProject(text: unknown): ParsePlanResult {
  if (typeof text !== 'string') return { ok: false, error: 'El archivo no tiene texto.' }
  // Un carácter ocupa al menos un byte: si hay más caracteres que el máximo de bytes, ya es demasiado grande.
  if (text.length > MAX_PROJECT_BYTES) return { ok: false, error: 'El archivo es demasiado grande (máximo 5 MB).' }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'El archivo está dañado: no es un JSON válido.' }
  }
  if (!isRecord(data) || data.app !== PROJECT_APP || !('plan' in data)) {
    return { ok: false, error: 'El archivo no es un proyecto de SketchPlan.' }
  }
  if (typeof data.version !== 'number' || !Number.isInteger(data.version)) {
    return { ok: false, error: 'El proyecto no tiene una versión válida.' }
  }
  if (data.version > PLAN_VERSION) {
    return {
      ok: false,
      error: `El proyecto es de una versión más nueva (${data.version}) que la que entiende esta app (${PLAN_VERSION}). Actualiza la app.`,
    }
  }
  return parsePlan(data.plan)
}
