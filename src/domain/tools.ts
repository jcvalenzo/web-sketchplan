// Herramientas del editor: todo lo que la app sabe de cada una, en un solo lugar.
// TypeScript puro: sin React ni DOM (los íconos los pone la UI).

/** Todas las herramientas, en el orden del panel. El tipo Tool sale de aquí. */
export const ALL_TOOLS = ['select', 'freehand', 'line', 'rect', 'circle', 'door', 'window', 'text', 'erase'] as const

export type Tool = (typeof ALL_TOOLS)[number]

export interface ToolInfo {
  label: string
  /** Atajo de teclado (una letra, en mayúscula). */
  key: string
  /** Frase corta para la línea de ayuda bajo la barra superior. */
  help: string
  /** Sus puntos se ajustan a la cuadrícula. */
  snaps: boolean
  /** Tocar un elemento lo elige (para seleccionarlo o borrarlo) en vez de dibujar. */
  picks: boolean
}

/** Agregar una herramienta es agregarla a ALL_TOOLS y aquí: TypeScript exige que no falte ningún campo. */
export const TOOL_INFO: Record<Tool, ToolInfo> = {
  select: {
    label: 'Seleccionar',
    key: 'S',
    help: 'Toca para elegir, arrastra para mover. Arrastra sobre el vacío para elegir varios; la marca o etiqueta abre la medida.',
    snaps: false,
    picks: true,
  },
  freehand: {
    label: 'Trazo libre',
    key: 'D',
    help: 'Arrastra para dibujar; si terminas cerca del inicio, la figura se cierra.',
    snaps: false,
    picks: true,
  },
  line: {
    label: 'Línea',
    key: 'L',
    help: 'Arrastra de un extremo al otro. Mantén Alt para no ajustar a la cuadrícula.',
    snaps: true,
    picks: false,
  },
  rect: { label: 'Rectángulo', key: 'R', help: 'Arrastra en diagonal, de una esquina a la opuesta.', snaps: true, picks: false },
  circle: { label: 'Círculo', key: 'C', help: 'Arrastra desde el centro hacia afuera.', snaps: true, picks: false },
  door: { label: 'Puerta', key: 'P', help: 'Toca una línea para colocar una puerta.', snaps: true, picks: false },
  window: { label: 'Ventana', key: 'V', help: 'Toca una línea para colocar una ventana.', snaps: true, picks: false },
  text: { label: 'Texto', key: 'T', help: 'Toca donde quieras el texto y escríbelo en Propiedades.', snaps: true, picks: false },
  erase: { label: 'Borrar elemento', key: 'E', help: 'Toca un elemento para borrarlo.', snaps: false, picks: true },
}

export function snapsToGrid(tool: Tool): boolean {
  return TOOL_INFO[tool].snaps
}

export function picksElements(tool: Tool): boolean {
  return TOOL_INFO[tool].picks
}

/** Herramienta cuyo atajo es esa tecla (sin importar mayúsculas), si hay una. */
export function toolForKey(key: string): Tool | undefined {
  return ALL_TOOLS.find((t) => TOOL_INFO[t].key === key.toUpperCase())
}
