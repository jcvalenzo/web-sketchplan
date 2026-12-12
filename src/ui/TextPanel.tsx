import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { MAX_TEXT_LENGTH } from '../domain/figures'

interface TextPanelProps {
  current: string
  onSave: (text: string) => void
}

export function TextPanel({ current, onSave }: TextPanelProps) {
  const id = useId()
  const [text, setText] = useState(current)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    onSave(text)
  }

  return (
    <form className="prop-form" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor={id}>Texto</label>
        <input
          id={id}
          type="text"
          className="text-input"
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          autoFocus
        />
      </div>
      <button type="submit" className="btn primary">
        Guardar
      </button>
    </form>
  )
}
