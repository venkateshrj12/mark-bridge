import StatusBanner from './StatusBanner.jsx'

// Messages about the last save: failure (edits are kept) or success.
export default function EditStatus({ editor }) {
  if (editor.saveError) {
    return <StatusBanner kind="error">Not saved: {editor.saveError} Your changes are still here; try Save again.</StatusBanner>
  }
  if (editor.saved) return <StatusBanner kind="info">Saved to the sheet.</StatusBanner>
  return null
}
