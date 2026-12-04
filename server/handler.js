// The API logic, independent of the hosting platform.
// Input { method, body, env } → output { status, body }. Cloudflare (and the local dev server)
// wrap this in a few lines; see functions/api/marks.js and vite.config.js.
// `getSheet(env)` returns { tab, readValues, writeCells } — the real Google sheet or the fake one.
import { parseRows, planUpdates } from './marks.js'

export function createHandler(getSheet) {
  return async function handle({ method, body, env }) {
    try {
      if (method === 'GET') {
        const sheet = getSheet(env)
        return { status: 200, body: parseRows(await sheet.readValues()) }
      }

      if (method === 'POST') {
        const updates = body?.updates
        if (!Array.isArray(updates) || updates.length === 0) {
          return { status: 400, body: { error: 'Nothing to save' } }
        }
        const sheet = getSheet(env)
        // Re-read right before writing, so the row check sees the sheet as it is now.
        const { data, errors } = planUpdates(await sheet.readValues(), sheet.tab, updates)
        if (errors.length > 0) {
          // All or nothing: never half-save a batch.
          return { status: 409, body: { error: `Nothing was saved. ${errors.join('; ')}` } }
        }
        await sheet.writeCells(data)
        try {
          return { status: 200, body: parseRows(await sheet.readValues()) }
        } catch (err) {
          // The write worked; only reloading failed. Say so, rather than "not saved".
          console.error('[api/marks] reload after save failed', err)
          return { status: 200, body: { saved: true, reloadFailed: true } }
        }
      }

      return { status: 405, body: { error: `Method ${method} not allowed` } }
    } catch (err) {
      console.error('[api/marks]', err)
      return { status: 500, body: { error: err.message || 'Something went wrong' } }
    }
  }
}
