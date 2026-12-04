// A custom hook: reusable state + logic for "Edit → change marks → Save / Cancel".
// Both detail screens use it; they only differ in which cells (entries) they pass in.
//
// entries: [{ key, label, row, adminNo, name, sec, session, value }]
//   key   — unique id of the cell on this screen (session name, or sheet row)
//   label — how to name the cell in messages ("Session 3", "ANA K, Sec E")
//   value — the mark as loaded (number, null, or text such as "AB")
import { useState } from 'react'
import { parseMarkInput } from '../lib/markInput.js'

function asText(value) {
  return value === null || value === undefined ? '' : String(value)
}

export function useMarkEditor(entries, save) {
  const [editing, setEditing] = useState(false)
  // A copy of the entries taken when editing starts. Saving always uses this copy, so if the
  // data is refreshed mid-edit (say the sheet was sorted), edits still point at the student
  // they were typed for, and the server refuses them if that row now holds someone else.
  const [snapshot, setSnapshot] = useState([])
  const [drafts, setDrafts] = useState({}) // what the user has typed, as text, by key
  const [errors, setErrors] = useState({}) // validation messages, by key
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saved, setSaved] = useState(false) // true right after a successful save

  function start() {
    const initial = {}
    for (const e of entries) initial[e.key] = asText(e.value)
    setSnapshot(entries)
    setDrafts(initial)
    setErrors({})
    setSaveError(null)
    setSaved(false)
    setEditing(true)
  }

  function cancel() {
    setEditing(false)
    setDrafts({})
    setErrors({})
    setSaveError(null)
  }

  function setDraft(key, text) {
    // Functional update: build the new object from the previous one (never mutate state).
    setDrafts((prev) => ({ ...prev, [key]: text }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  async function submit() {
    const newErrors = {}
    const updates = []
    for (const e of snapshot) {
      const draft = drafts[e.key] ?? ''
      if (draft === asText(e.value)) continue // untouched: never re-check or re-send it
      const parsed = parseMarkInput(draft)
      if (!parsed.ok) {
        newErrors[e.key] = parsed.error
      } else if (parsed.value !== e.value) {
        updates.push({ row: e.row, adminNo: e.adminNo, name: e.name, sec: e.sec, session: e.session, value: parsed.value })
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }
    if (updates.length === 0) {
      cancel() // nothing changed, nothing to send
      return
    }

    setSaving(true)
    setSaveError(null)
    try {
      await save(updates)
      setSaved(true)
      setEditing(false)
      setDrafts({})
    } catch (err) {
      // Keep the drafts so nothing typed is lost.
      setSaveError(
        err.status === 409
          ? `${err.message} The sheet changed after you opened this page: note your changes, tap Cancel, then Refresh.`
          : err.message,
      )
    } finally {
      setSaving(false)
    }
  }

  // A short message for the Save bar when some typed marks are invalid (they may be
  // scrolled away or hidden by the search, so the inline messages alone are not enough).
  const invalid = snapshot.filter((e) => errors[e.key])
  const names = invalid.slice(0, 3).map((e) => e.label ?? e.key)
  const more = invalid.length > 3 ? ` and ${invalid.length - 3} more` : ''
  const problem = invalid.length
    ? `Fix ${invalid.length} mark${invalid.length > 1 ? 's' : ''} before saving: ${names.join(', ')}${more}`
    : null

  return { editing, drafts, errors, problem, saving, saveError, saved, start, cancel, setDraft, submit }
}
