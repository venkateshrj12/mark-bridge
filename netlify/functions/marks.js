// Netlify turns each file in netlify/functions into a serverless function.
// netlify.toml sends /api/marks here. It receives a standard web Request and returns a Response.
//   GET  /api/marks                → { sessions, students }
//   POST /api/marks { updates }    → saves the edited cells, returns fresh { sessions, students }
import { handleMarks } from '../../server/api.js'

export default async function marks(request) {
  let body
  if (request.method === 'POST') {
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'Request body must be JSON' }, { status: 400 })
    }
  }
  const result = await handleMarks({ method: request.method, body })
  return Response.json(result.body, { status: result.status })
}
