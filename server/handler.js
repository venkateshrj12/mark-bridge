// The HTTP part of the API, independent of where the data comes from.
// `getSheet` returns { tab, readValues, writeCells } — the real Google sheet or the fake one.
import { parseRows, planUpdates } from './marks.js'

export function createHandler(getSheet) {
  return async function handler(req, res) {
    try {
      if (req.method === 'GET') {
        const sheet = getSheet()
        return res.status(200).json(parseRows(await sheet.readValues()))
      }

      if (req.method === 'POST') {
        const updates = req.body?.updates
        if (!Array.isArray(updates) || updates.length === 0) {
          return res.status(400).json({ error: 'Nothing to save' })
        }
        const sheet = getSheet()
        // Re-read right before writing, so the row check sees the sheet as it is now.
        const { data, errors } = planUpdates(await sheet.readValues(), sheet.tab, updates)
        if (errors.length > 0) {
          // All or nothing: never half-save a batch.
          return res.status(409).json({ error: `Nothing was saved. ${errors.join('; ')}` })
        }
        await sheet.writeCells(data)
        return res.status(200).json(parseRows(await sheet.readValues()))
      }

      return res.status(405).json({ error: `Method ${req.method} not allowed` })
    } catch (err) {
      console.error('[api/marks]', err)
      return res.status(500).json({ error: err.message || 'Something went wrong' })
    }
  }
}
