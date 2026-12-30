import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import {
  MAX_WALL_HEIGHT_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_WALL_HEIGHT_MM,
  MIN_WALL_THICKNESS_MM,
  validateWallSettings,
} from '../domain/walls3d'
import type { WallSettings } from '../domain/walls3d'

interface Walls3DPanelProps {
  settings: WallSettings
  onChange: (settings: WallSettings) => void
}

/** Panel del modo 3D: espesor y altura de los muros (en mm, validados) y cómo mover la vista. */
export function Walls3DPanel({ settings, onChange }: Walls3DPanelProps) {
  const id = useId()
  const [thickness, setThickness] = useState(String(settings.thicknessMm))
  const [height, setHeight] = useState(String(settings.heightMm))
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    // Number('') es 0 y Number('abc') es NaN: los dos los rechaza la validación.
    const result = validateWallSettings(Number(thickness.trim().replace(',', '.')), Number(height.trim().replace(',', '.')))
    if (!result.ok) return setError(result.error)
    setError(null)
    onChange(result.settings)
  }

  return (
    <section className="panel props" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="panel-title">
        Vista 3D
      </h2>
      <p className="hint">
        Solo para mirar: arrastra para girar, rueda o pellizco para acercar, botón derecho o dos dedos para desplazar.
      </p>
      <form className="prop-form" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor={`${id}-t`}>Espesor de muros (mm)</label>
          <input
            id={`${id}-t`}
            className="text-input"
            inputMode="numeric"
            value={thickness}
            onChange={(e) => setThickness(e.target.value)}
            aria-describedby={`${id}-t-range`}
            aria-invalid={error !== null}
          />
          <span id={`${id}-t-range`} className="hint">
            {MIN_WALL_THICKNESS_MM}–{MAX_WALL_THICKNESS_MM}
          </span>
        </div>
        <div className="field">
          <label htmlFor={`${id}-h`}>Altura de muros (mm)</label>
          <input
            id={`${id}-h`}
            className="text-input"
            inputMode="numeric"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            aria-describedby={`${id}-h-range`}
            aria-invalid={error !== null}
          />
          <span id={`${id}-h-range`} className="hint">
            {MIN_WALL_HEIGHT_MM}–{MAX_WALL_HEIGHT_MM}
          </span>
        </div>
        <button type="submit" className="btn primary">
          Aplicar
        </button>
        {error && (
          <div className="field-error" role="alert">
            {error}
          </div>
        )}
      </form>
    </section>
  )
}
