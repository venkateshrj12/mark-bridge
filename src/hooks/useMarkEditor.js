// A custom hook: reusable state + logic for "Edit → change marks → Save / Cancel".
// Both detail screens use it; they only differ in which cells (entries) they pass in.
//
// entries: [{ key, row, adminNo, name, session, value }]
//   key   — unique id of the cell on this screen (session name, or sheet row)
//   value — the mark as loaded (number or null)
import { useState } from 'react'
import { parseMarkInput } from '../lib/markInput.js'

export function useMarkEditor(entries, save) {
  const [editing, setEditing] = useState(false)
  const [drafts, setDrafts] = useState({}) // what the user has typed, as text, by key
  const [errors, setErrors] = useState({}) // validation messages, by key
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saved, setSaved] = useState(false) // true right after a successful save

  function start() {
    const initial = {}
    for (const e of entries) initial[e.key] = e.value === null ? '' : String(e.value)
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
    for (const e of entries) {
      const parsed = parseMarkInput(drafts[e.key] ?? '')
      if (!parsed.ok) {
        newErrors[e.key] = parsed.error
      } else if (parsed.value !== e.value) {
        updates.push({ row: e.row, adminNo: e.adminNo, name: e.name, session: e.session, value: parsed.value })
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
      setSaveError(err.message) // keep the drafts so nothing typed is lost
    } finally {
      setSaving(false)
    }
  }

  return { editing, drafts, errors, saving, saveError, saved, start, cancel, setDraft, submit }
}
