import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Dialog } from '@ark-ui/react/dialog'
import { Portal } from '@ark-ui/react/portal'
import { EXPORT_FORMATS } from '../domain/export/fileName'
import type { ExportFormat } from '../domain/export/fileName'
import { FIXED_SCALES, isPaperSize, isPdfScale, PAPER_SIZES } from '../domain/export/pdf'
import type { PaperSize, PdfScale } from '../domain/export/pdf'
import { isPngResolution, PNG_RESOLUTIONS } from '../domain/export/png'
import type { PngResolution } from '../domain/export/png'
import { DEFAULT_TITLE } from '../domain/export/scene'
import type { Plan } from '../domain/plan'
import type { DisplayUnit } from '../domain/units'
import { createExport } from './export/createExport'
import { downloadBlob } from './export/download'

const FORMAT_INFO: Record<ExportFormat, { label: string; detail: string }> = {
  pdf: { label: 'PDF', detail: 'Hoja A4 o A3 para imprimir, a escala o ajustada.' },
  png: { label: 'PNG', detail: 'Imagen con fondo blanco.' },
  svg: { label: 'SVG', detail: 'Dibujo vectorial, en milímetros.' },
  dxf: { label: 'DXF', detail: 'Para programas de CAD, en milímetros y por capas.' },
}

interface ExportDialogProps {
  plan: Plan
  unit: DisplayUnit
  onClose: () => void
  /** La descarga empezó: cierra el diálogo y muestra el mensaje de éxito. */
  onExported: (message: string) => void
}

/** Diálogo "Exportar" (Ark Dialog): formato, sus opciones, nombre de archivo y descarga. */
export function ExportDialog({ plan, unit, onClose, onExported }: ExportDialogProps) {
  const id = useId()
  const [format, setFormat] = useState<ExportFormat>('pdf')
  const [title, setTitle] = useState(DEFAULT_TITLE)
  /** null: el nombre sigue al título hasta que se edita. */
  const [fileName, setFileName] = useState<string | null>(null)
  const [includeMeasures, setIncludeMeasures] = useState(true)
  const [includeGrid, setIncludeGrid] = useState(false)
  const [pngResolution, setPngResolution] = useState<PngResolution>(2)
  const [paper, setPaper] = useState<PaperSize>('A4')
  const [pdfScale, setPdfScale] = useState<PdfScale>('fit')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasScale = !!plan.scale

  async function handleExport() {
    setBusy(true)
    setError(null)
    try {
      const result = await createExport(plan, {
        format,
        title,
        fileName: fileName ?? title,
        unit,
        includeMeasures,
        includeGrid,
        pngResolution,
        paper,
        pdfScale: hasScale ? pdfScale : 'fit',
      })
      downloadBlob(result.blob, result.fileName)
      onExported(`Plano exportado como «${result.fileName}».${result.notice ? ` ${result.notice}` : ''}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo exportar el plano.')
      setBusy(false)
    }
  }

  /** Campo con etiqueta; el control debe tener id `${id}-${name}`. */
  const field = (label: string, control: ReactNode, name: string) => (
    <div className="field">
      <label htmlFor={`${id}-${name}`}>{label}</label>
      {control}
    </div>
  )

  return (
    <Dialog.Root open onOpenChange={(d) => !d.open && !busy && onClose()}>
      <Portal>
        <Dialog.Backdrop className="dialog-backdrop" />
        <Dialog.Positioner className="dialog-positioner">
          <Dialog.Content className="dialog export-dialog" aria-busy={busy}>
            <Dialog.Title className="dialog-title">Exportar plano</Dialog.Title>
            <Dialog.Description className="sr-only">Elige el formato y sus opciones, y descarga el archivo.</Dialog.Description>
            <form
              className="export-form"
              onSubmit={(e) => {
                e.preventDefault()
                void handleExport()
              }}
            >
              <fieldset className="format-group">
                <legend>Formato</legend>
                {EXPORT_FORMATS.map((f) => (
                  <label key={f} className="format-option">
                    <input type="radio" name={`${id}-format`} value={f} checked={format === f} onChange={() => setFormat(f)} />
                    <span>
                      <strong>{FORMAT_INFO[f].label}</strong> <span className="format-detail">{FORMAT_INFO[f].detail}</span>
                    </span>
                  </label>
                ))}
              </fieldset>

              {field(
                'Título',
                <input
                  id={`${id}-title`}
                  className="text-input wide"
                  value={title}
                  maxLength={100}
                  onChange={(e) => setTitle(e.target.value)}
                />,
                'title',
              )}
              {field(
                'Nombre del archivo',
                <span className="file-name">
                  <input
                    id={`${id}-file`}
                    className="text-input wide"
                    value={fileName ?? title}
                    maxLength={100}
                    aria-describedby={`${id}-ext`}
                    onChange={(e) => setFileName(e.target.value)}
                  />
                  <span id={`${id}-ext`}>.{format}</span>
                </span>,
                'file',
              )}

              <label className="check">
                <input type="checkbox" checked={includeMeasures} onChange={(e) => setIncludeMeasures(e.target.checked)} /> Incluir
                medidas
              </label>
              <label className="check">
                <input type="checkbox" checked={includeGrid} onChange={(e) => setIncludeGrid(e.target.checked)} /> Incluir
                cuadrícula (cada 1 m)
              </label>

              {format === 'png' &&
                field(
                  'Resolución',
                  <select
                    id={`${id}-res`}
                    className="native-select"
                    value={pngResolution}
                    onChange={(e) => {
                      const v = Number(e.target.value)
                      if (isPngResolution(v)) setPngResolution(v)
                    }}
                  >
                    {PNG_RESOLUTIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}x
                      </option>
                    ))}
                  </select>,
                  'res',
                )}

              {format === 'pdf' && (
                <>
                  {field(
                    'Hoja',
                    <select
                      id={`${id}-paper`}
                      className="native-select"
                      value={paper}
                      onChange={(e) => isPaperSize(e.target.value) && setPaper(e.target.value)}
                    >
                      {PAPER_SIZES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>,
                    'paper',
                  )}
                  {field(
                    'Escala',
                    <select
                      id={`${id}-scale`}
                      className="native-select"
                      value={hasScale ? String(pdfScale) : 'fit'}
                      aria-describedby={hasScale ? undefined : `${id}-noscale`}
                      onChange={(e) => {
                        const v = e.target.value === 'fit' ? 'fit' : Number(e.target.value)
                        if (isPdfScale(v)) setPdfScale(v)
                      }}
                    >
                      <option value="fit">Ajustar a la hoja</option>
                      {FIXED_SCALES.map((s) => (
                        <option key={s} value={s} disabled={!hasScale}>
                          1:{s}
                        </option>
                      ))}
                    </select>,
                    'scale',
                  )}
                  <p className="hint">Orientación automática según el dibujo.</p>
                  {!hasScale && (
                    <p id={`${id}-noscale`} className="hint">
                      El plano no tiene escala: solo se puede ajustar a la hoja. Mide una línea para usar 1:50, 1:100…
                    </p>
                  )}
                </>
              )}

              <div role="status" aria-live="polite" className="export-status">
                {busy && (
                  <p className="message info">
                    {format === 'pdf' || format === 'dxf' ? 'Cargando y preparando el archivo…' : 'Preparando el archivo…'}
                  </p>
                )}
                {error && <p className="message negative">{error}</p>}
              </div>

              <div className="dialog-actions">
                <button type="button" className="btn" onClick={onClose} disabled={busy}>
                  Cancelar
                </button>
                <button type="submit" className="btn primary" disabled={busy}>
                  {busy ? 'Exportando…' : `Exportar ${FORMAT_INFO[format].label}`}
                </button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  )
}
