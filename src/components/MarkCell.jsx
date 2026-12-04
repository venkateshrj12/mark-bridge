// Shows a mark, or an input box for it while editing.
import { formatMark } from '../lib/markInput.js'

// Pressing Enter (or "Next" on a phone keyboard) jumps to the next mark box: fast entry.
function focusNextInput(current) {
  const inputs = [...document.querySelectorAll('input.mark-input')]
  inputs[inputs.indexOf(current) + 1]?.focus()
}

export default function MarkCell({ editor, entryKey, value, label }) {
  if (!editor.editing) return <span className="mark">{formatMark(value)}</span>

  const error = editor.errors[entryKey]
  return (
    <span className="mark-edit">
      <input
        className={`mark-input${error ? ' invalid' : ''}`}
        type="text"
        inputMode="decimal" // number keyboard with a decimal point on phones
        enterKeyHint="next"
        aria-label={`Mark for ${label}`}
        aria-invalid={Boolean(error)}
        value={editor.drafts[entryKey] ?? ''}
        onChange={(e) => editor.setDraft(entryKey, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            focusNextInput(e.currentTarget)
          }
        }}
      />
      {error && <span className="mark-error">{error}</span>}
    </span>
  )
}
