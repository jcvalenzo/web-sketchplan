// Todas las tolerancias del programa en un solo lugar: distancias, ángulos, píxeles y márgenes numéricos.
// Ningún otro archivo debe repetir estos números; se importan desde aquí.
//
// Regla de cálculo: durante un arrastre la posición se calcula siempre desde el estado al inicio del
// arrastre más el desplazamiento total del puntero, nunca acumulando cada movimiento (así no hay deriva).

// --- Píxeles de pantalla (se pasan a unidades del lienzo dividiendo por el zoom) ---

/** Zona muerta: un gesto que se mueve menos que esto es un toque, no un arrastre. */
export const DRAG_DEAD_ZONE_PX = 6
/** Distancia de captura del ajuste: un vértice a esta distancia gana a la cuadrícula. */
export const SNAP_CAPTURE_PX = 12
/** Distancia máxima entre el toque y una línea para colocar una puerta o ventana. */
export const OPENING_HIT_PX = 12
/** Radio del área de toque de un vértice (mayor que el círculo visible). */
export const NODE_HIT_PX = 16
/** Radio del área de toque de la marca del punto medio. */
export const TICK_HIT_PX = 14
/** Tolerancia de simplificación del trazo libre. */
export const SIMPLIFY_PX = 8
/** Distancia entre el inicio y el fin de un trazo libre para cerrarlo. */
export const CLOSE_PX = 25
/** Debajo de este tamaño las líneas de la cuadrícula se omiten: serían una mancha. */
export const MIN_VISIBLE_GRID_PX = 4

// --- Ángulos ---

/** Botón Enderezar: diferencia máxima con 0°, 45° o 90° para llevar una línea a ese ángulo. */
export const STRAIGHTEN_TOLERANCE_DEG = 12
/** Enderezar al soltar: diferencia máxima con 0° o 90° (más estricta: no debe sorprender). */
export const AUTO_STRAIGHTEN_TOLERANCE_DEG = 5

// --- Medidas y coordenadas ---

/** Redondeo de las medidas confirmadas por el usuario, en mm. */
export const MEASURE_ROUNDING_MM = 1
/** Redondeo de las coordenadas que deja el enderezado, en unidades del lienzo. */
export const STRAIGHTEN_ROUNDING = 0.1
/** Error máximo aceptado al verificar la solución del enderezado, en unidades del lienzo. */
export const STRAIGHTEN_RESIDUAL = 0.5

// --- Márgenes numéricos ---

/** Largo mínimo con sentido (unidades o mm); también el margen al comparar largos. */
export const LENGTH_EPSILON = 1e-6
/** Margen de comparación para valores sin unidad (proporciones, componentes de vectores unitarios). */
export const EPSILON = 1e-9

// --- Zoom ---

/** Límites del zoom, en píxeles por unidad del lienzo (sin escala, 1 unidad = 1 mm). */
export const MIN_ZOOM = 0.002
export const MAX_ZOOM = 5
