// Cloudflare Pages turns each file in /functions into a route, so this file answers /api/marks.
// (Every file in /functions becomes a route, which is why the test for it lives in server/.)
// It receives a standard web Request and returns a Response.
//   GET  /api/marks                → { sessions, students }
//   POST /api/marks { updates }    → saves the edited cells, returns fresh { sessions, students }
//
// `env` holds the settings from the Cloudflare dashboard (GOOGLE_SERVICE_ACCOUNT_JSON, SHEET_ID,
// SHEET_TAB). Cloudflare hands them to us here instead of putting them in process.env.
import { handleMarks } from '../../server/api.js'

export async function onRequest({ request, env }) {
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
}
