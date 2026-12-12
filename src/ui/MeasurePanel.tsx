import { useState } from 'react'
import type { FormEvent } from 'react'
import { parseMeasure } from '../domain/units'
import type { Unit } from '../domain/units'

interface MeasurePanelProps {
  /** Medida actual en mm, si tiene. */
  current?: number
  onSave: (mm: number | undefined) => void
}

export function MeasurePanel({ current, onSave }: MeasurePanelProps) {
  const [text, setText] = useState(current === undefined ? '' : String(current / 1000).replace('.', ','))
  const [unit, setUnit] = useState<Unit>('m')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const result = parseMeasure(text, unit)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setError(null)
    onSave(result.mm)
  }

  return (
    <form className="measure" onSubmit={handleSubmit}>
      <label>
        Medida{' '}
        <input
          type="text"
          inputMode="decimal"
          maxLength={12}
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-invalid={error !== null}
        />
      </label>
      <select value={unit} onChange={(e) => setUnit(e.target.value === 'cm' ? 'cm' : 'm')} aria-label="Unidad">
        <option value="m">m</option>
        <option value="cm">cm</option>
      </select>
      <button type="submit">Guardar</button>
      {current !== undefined && (
        <button type="button" onClick={() => onSave(undefined)}>
          Quitar medida
        </button>
      )}
      {error && <span className="error">{error}</span>}
    </form>
  )
}
