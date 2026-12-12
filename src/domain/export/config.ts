// Medidas fijas de la exportación, en milímetros reales del plano. Las usan todos los formatos.

/** Altura de los textos y etiquetas exportados. */
export const EXPORT_TEXT_HEIGHT_MM = 150
/** Margen alrededor del dibujo. */
export const EXPORT_MARGIN_MM = 500
/** Separación de la cuadrícula exportada (1 m). */
export const EXPORT_GRID_MM = 1000
/** Tramos con que se aproxima un arco al calcular su caja contenedora. */
export const ARC_BOUNDS_STEPS = 16

/** PNG a 1x: píxeles por mm del plano (1 px cada 10 mm; un plano de 10 m mide 1000 px). */
export const PNG_PX_PER_MM = 0.1
/** Lado máximo del PNG, en píxeles. Si se pasa, la imagen se reduce hasta caber. */
export const PNG_MAX_SIDE_PX = 8192
/** Separación entre el muro y cada una de las dos líneas paralelas de una ventana. */
export const WINDOW_OFFSET_MM = 60
