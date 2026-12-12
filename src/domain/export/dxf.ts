// DXF: traduce la escena de exportación a entidades DXF (LINE, ARC, CIRCLE, TEXT). TypeScript puro: el archivo
// lo escribe la UI con @tarikjabiri/dxf, que se carga solo al exportar DXF.
//
// Unidades: mm. Ejes: en DXF y crece hacia arriba, así que y se invierte (y_dxf = −y_pantalla) con el mismo
// origen; el plano no sale espejado. Los ángulos de ARC van en grados, en sentido antihorario, de 0 a 360.
import type { Vec } from '../plan'
import type { ExportLayer, ExportScene } from './scene'

/** Nombre (ASCII en mayúsculas) y color (índice de color de AutoCAD) de cada capa. */
export const DXF_LAYERS: Record<ExportLayer, { name: string; color: number }> = {
  walls: { name: 'MUROS', color: 7 }, // blanco/negro según el fondo del programa
  doors: { name: 'PUERTAS', color: 1 }, // rojo
  windows: { name: 'VENTANAS', color: 5 }, // azul
  measures: { name: 'MEDIDAS', color: 3 }, // verde
  texts: { name: 'TEXTOS', color: 6 }, // magenta
  rooms: { name: 'HABITACIONES', color: 4 }, // cian
  grid: { name: 'CUADRICULA', color: 8 }, // gris
}

export type DxfEntity =
  | { type: 'LINE'; layer: string; start: Vec; end: Vec }
  | { type: 'ARC'; layer: string; center: Vec; radius: number; startDeg: number; endDeg: number }
  | { type: 'CIRCLE'; layer: string; center: Vec; radius: number }
  | { type: 'TEXT'; layer: string; at: Vec; height: number; text: string; align: 'start' | 'middle' }

/** De la pantalla (y hacia abajo) a DXF (y hacia arriba). */
export function toDxfPoint(p: Vec): Vec {
  return { x: p.x, y: p.y === 0 ? 0 : -p.y }
}

/** Ángulo en grados entre 0 y 360. */
function degrees(rad: number): number {
  const d = ((rad * 180) / Math.PI) % 360
  return d < 0 ? d + 360 : d
}

/**
 * Ángulos DXF de un arco de la escena. En la escena el ángulo crece de start a end con y hacia abajo;
 * al invertir y, cada ángulo θ pasa a −θ y el sentido se invierte: el arco DXF (antihorario) va de −end a −start.
 */
export function dxfArcAngles(startAngle: number, endAngle: number): { startDeg: number; endDeg: number } {
  return { startDeg: degrees(-endAngle), endDeg: degrees(-startAngle) }
}

/**
 * Texto seguro para DXF: sin caracteres de control, y "%%" (que el DXF lee como código, p. ej. %%d = °)
 * escrito como dos "%" literales ("%%%" es un "%" en DXF).
 */
export function dxfText(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/%%/g, '%%%%%%')
}

/** Capas usadas por la escena, en el orden de DXF_LAYERS. */
export function dxfLayers(scene: ExportScene): Array<{ name: string; color: number }> {
  const used = new Set(scene.primitives.map((p) => p.layer))
  return (Object.keys(DXF_LAYERS) as ExportLayer[]).filter((l) => used.has(l)).map((l) => DXF_LAYERS[l])
}

export function sceneToDxfEntities(scene: ExportScene): DxfEntity[] {
  return scene.primitives.map((p): DxfEntity => {
    const layer = DXF_LAYERS[p.layer].name
    switch (p.kind) {
      case 'line':
        return { type: 'LINE', layer, start: toDxfPoint(p.a), end: toDxfPoint(p.b) }
      case 'arc':
        return { type: 'ARC', layer, center: toDxfPoint(p.center), radius: p.radius, ...dxfArcAngles(p.startAngle, p.endAngle) }
      case 'circle':
        return { type: 'CIRCLE', layer, center: toDxfPoint(p.center), radius: p.radius }
      case 'text':
        return { type: 'TEXT', layer, at: toDxfPoint(p.at), height: p.height, text: dxfText(p.text), align: p.align }
    }
  })
}
