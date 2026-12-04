import { existsSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// In production, Vercel runs `api/marks.js` as a serverless function.
// Locally, `vite` only serves the React app, so this small plugin mounts the
// same handler at /api/marks. That way `npm run dev` is the only command you need.
function apiDevServer() {
  return {
    name: 'mark-bridge-api-dev-server',
    configureServer(server) {
      server.middlewares.use('/api/marks', async (req, res) => {
        if (!existsSync('api/marks.js')) {
          res.statusCode = 404
          res.end('api/marks.js not created yet')
          return
        }
        // ssrLoadModule reloads the file on every request, so edits show up without restarting.
        const { default: handler } = await server.ssrLoadModule('/api/marks.js')
        req.body = await readJsonBody(req)
        await handler(req, withVercelHelpers(res))
      })
    },
  }
}

// Vercel gives handlers a parsed `req.body`; plain Node does not, so we parse it here.
async function readJsonBody(req) {
  if (req.method !== 'POST') return undefined
  let text = ''
  for await (const chunk of req) text += chunk
  return text ? JSON.parse(text) : undefined
}

// Vercel adds `res.status(code).json(obj)`; we add the same two helpers to Node's response.
function withVercelHelpers(res) {
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (obj) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(obj))
  }
  return res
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
