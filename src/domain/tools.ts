// Herramientas del editor y qué reglas aplican a cada una. TypeScript puro: sin React ni DOM.

/** Todas las herramientas, en el orden del panel. El tipo Tool sale de aquí. */
export const ALL_TOOLS = ['select', 'freehand', 'line', 'rect', 'circle', 'door', 'window', 'text', 'erase'] as const

export type Tool = (typeof ALL_TOOLS)[number]

/** Herramientas cuyos puntos se ajustan a la cuadrícula (el trazo libre no). */
const SNAP_TOOLS: ReadonlySet<Tool> = new Set<Tool>(['line', 'rect', 'circle', 'door', 'window', 'text'])

export function snapsToGrid(tool: Tool): boolean {
  return SNAP_TOOLS.has(tool)
}

/** Línea de ayuda bajo la barra superior: una frase corta por herramienta. */
export const TOOL_HELP: Record<Tool, string> = {
  select: 'Toca para elegir, arrastra para mover. Arrastra sobre el vacío para elegir varios; la marca o etiqueta abre la medida.',
  freehand: 'Arrastra para dibujar; si terminas cerca del inicio, la figura se cierra.',
  line: 'Arrastra de un extremo al otro. Mantén Alt para no ajustar a la cuadrícula.',
  rect: 'Arrastra en diagonal, de una esquina a la opuesta.',
  circle: 'Arrastra desde el centro hacia afuera.',
  door: 'Toca una línea para colocar una puerta.',
  window: 'Toca una línea para colocar una ventana.',
  text: 'Toca donde quieras el texto y escríbelo en Propiedades.',
  erase: 'Toca un elemento para borrarlo.',
}
