// Not editing: an "Edit" button. Editing: a bar pinned to the bottom of the screen with
// Cancel and Save, so they are reachable even halfway down a long list.
export default function EditBar({ editor }) {
  if (!editor.editing) {
    return (
      <button type="button" className="primary" onClick={editor.start}>
        Edit
      </button>
    )
  }
  return (
    <div className="edit-bar">
      {editor.problem && (
        <p className="edit-problem" role="alert">
          {editor.problem}
        </p>
      )}
      <button type="button" className="secondary" onClick={editor.cancel} disabled={editor.saving}>
        Cancel
      </button>
      <button type="button" className="primary" onClick={editor.submit} disabled={editor.saving}>
        {editor.saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  )
}
