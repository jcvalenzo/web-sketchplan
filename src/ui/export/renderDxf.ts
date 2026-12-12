// DXF: escribe las entidades del dominio con @tarikjabiri/dxf (MIT), cargada con import() dinámico solo al
// exportar DXF. Formato AC1021 (texto en UTF-8) y unidades en milímetros declaradas en el encabezado.
import { dxfLayers, sceneToDxfEntities } from '../../domain/export/dxf'
import type { ExportScene } from '../../domain/export/scene'

export async function renderDxf(scene: ExportScene): Promise<string> {
  const { DxfWriter, Units, TextHorizontalAlignment, TextVerticalAlignment, point3d } = await import('@tarikjabiri/dxf')
  const dxf = new DxfWriter()
  dxf.setUnits(Units.Millimeters)
  // Sistema métrico (para tipos de línea y sombreados).
  dxf.setVariable('$MEASUREMENT', { 70: 1 })
  for (const layer of dxfLayers(scene)) dxf.addLayer(layer.name, layer.color, 'Continuous')

  for (const e of sceneToDxfEntities(scene)) {
    const options = { layerName: e.layer }
    switch (e.type) {
      case 'LINE':
        dxf.addLine(point3d(e.start.x, e.start.y), point3d(e.end.x, e.end.y), options)
        break
      case 'ARC':
        dxf.addArc(point3d(e.center.x, e.center.y), e.radius, e.startDeg, e.endDeg, options)
        break
      case 'CIRCLE':
        dxf.addCircle(point3d(e.center.x, e.center.y), e.radius, options)
        break
      case 'TEXT': {
        const at = point3d(e.at.x, e.at.y)
        const centered =
          e.align === 'middle'
            ? {
                horizontalAlignment: TextHorizontalAlignment.Center,
                verticalAlignment: TextVerticalAlignment.Middle,
                secondAlignmentPoint: at,
              }
            : {}
        dxf.addText(at, e.height, e.text, { ...options, ...centered })
        break
      }
    }
  }
  return dxf.stringify()
}
