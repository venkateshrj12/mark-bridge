// Vercel turns every file in /api into a serverless function: this one answers /api/marks.
//   GET  /api/marks                → { sessions, students }
//   POST /api/marks { updates }    → saves the edited cells, returns fresh { sessions, students }
import { createHandler } from '../server/handler.js'
import { createFakeSheet } from '../server/fakeSheet.js'
import { createGoogleSheet } from '../server/sheet.js'

// One fake sheet per server process, so saves are visible on the next read.
let fakeSheet

function getSheet() {
  if (process.env.USE_FAKE_SHEET === 'true') {
    fakeSheet ??= createFakeSheet()
    return fakeSheet
  }
  return createGoogleSheet(process.env)
}

export default createHandler(getSheet)
