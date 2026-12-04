import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In production, the Cloudflare Worker (worker/index.js) answers /api/marks.
// Locally, `vite` only serves the React app, so this small plugin answers /api/marks
// with the same handler. That way `npm run dev` is the only command you need.
function apiDevServer() {
  return {
    name: 'mark-bridge-api-dev-server',
    configureServer(server) {
      server.middlewares.use('/api/marks', async (req, res) => {
        // ssrLoadModule picks up edits to server code without restarting.
        const { handleMarks } = await server.ssrLoadModule('/server/api.js')
        let body
        try {
          body = await readJsonBody(req)
        } catch {
          return sendJson(res, 400, { error: 'Request body must be JSON' })
        }
        const result = await handleMarks({ method: req.method, body, env: process.env })
        sendJson(res, result.status, result.body)
      })
    },
  }
}

async function readJsonBody(req) {
  if (req.method !== 'POST') return undefined
  let text = ''
  for await (const chunk of req) text += chunk
  return text ? JSON.parse(text) : undefined
}

function sendJson(res, status, obj) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(obj))
}

export default defineConfig(({ mode }) => {
  // Load every variable from .env (not only VITE_ ones) into process.env for the
  // server-side code. None of these are sent to the browser bundle.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))

  return {
    plugins: [react(), apiDevServer()],
    test: {
      environment: 'node',
    },
  }
})
