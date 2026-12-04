// The Cloudflare Worker. wrangler.jsonc sends /api/* here; every other URL is served
// straight from the built React app (dist/) without running this code.
//   GET  /api/marks                → { sessions, students }
//   POST /api/marks { updates }    → saves the edited cells, returns fresh { sessions, students }
//
// `env` holds the settings from the Cloudflare dashboard (GOOGLE_SERVICE_ACCOUNT_JSON, SHEET_ID,
// SHEET_TAB). Cloudflare hands them to us here instead of putting them in process.env.
import { handleMarks } from '../server/api.js'

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname !== '/api/marks') {
      return Response.json({ error: 'Not found' }, { status: 404 })
    }

    let body
    if (request.method === 'POST') {
      try {
        body = await request.json()
      } catch {
        return Response.json({ error: 'Request body must be JSON' }, { status: 400 })
      }
    }
    const result = await handleMarks({ method: request.method, body, env })
    return Response.json(result.body, { status: result.status })
  },
}
