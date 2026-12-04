// Picks the data source from environment variables and builds the request handler.
import { createHandler } from './handler.js'
import { createFakeSheet } from './fakeSheet.js'
import { createGoogleSheet } from './sheet.js'

// One fake sheet per server process, so saves are visible on the next read.
let fakeSheet

function getSheet() {
  if (process.env.USE_FAKE_SHEET === 'true') {
    fakeSheet ??= createFakeSheet()
    return fakeSheet
  }
  return createGoogleSheet(process.env)
}

/** handleMarks({ method, body }) → Promise<{ status, body }> */
export const handleMarks = createHandler(getSheet)
