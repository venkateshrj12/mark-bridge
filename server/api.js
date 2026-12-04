// Picks the data source from the settings (`env`) and builds the request handler.
// `env` comes from the host: Cloudflare passes it to the function, the local dev server
// passes process.env (filled from .env).
import { createHandler } from './handler.js'
import { createFakeSheet } from './fakeSheet.js'
import { createGoogleSheet } from './sheet.js'

// One fake sheet per server instance, so saves are visible on the next read.
let fakeSheet

function getSheet(env = {}) {
  if (env.USE_FAKE_SHEET === 'true') {
    fakeSheet ??= createFakeSheet()
    return fakeSheet
  }
  return createGoogleSheet(env)
}

/** handleMarks({ method, body, env }) → Promise<{ status, body }> */
export const handleMarks = createHandler(getSheet)
