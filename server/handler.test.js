import { describe, expect, test, vi } from 'vitest'
import { createHandler } from './handler.js'
import { createFakeSheet } from './fakeSheet.js'
import { createGoogleSheet } from './sheet.js'

// A minimal stand-in for Vercel's response object: records status and JSON body.
function fakeRes() {
  const res = { statusCode: 200, body: undefined }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (obj) => {
    res.body = obj
    return res
  }
  return res
}

async function call(handler, req) {
  const res = fakeRes()
  await handler(req, res)
  return res
}

describe('marks API handler', () => {
  test('GET returns sessions and students', async () => {
    const sheet = createFakeSheet()
    const res = await call(createHandler(() => sheet), { method: 'GET' })
    expect(res.statusCode).toBe(200)
    expect(res.body.sessions).toHaveLength(13)
    expect(res.body.students[0]).toMatchObject({ row: 2, adminNo: 'TST1001', name: 'AARAV MEHTA' })
  })

  test('POST writes edited cell and returns fresh data', async () => {
    const sheet = createFakeSheet()
    const handler = createHandler(() => sheet)
    const res = await call(handler, {
      method: 'POST',
      body: { updates: [{ row: 6, adminNo: 'TST1005', name: 'ESHAN GOWDA', session: 'Session 3', value: 11 }] },
    })
    expect(res.statusCode).toBe(200)
    const eshan = res.body.students.find((s) => s.row === 6)
    expect(eshan.marks['Session 3']).toBe(11)
  })

  test('POST returns 409 and writes nothing', async () => {
    const sheet = createFakeSheet()
    const writeCells = vi.spyOn(sheet, 'writeCells')
    const res = await call(createHandler(() => sheet), {
      method: 'POST',
      body: {
        updates: [
          { row: 2, adminNo: 'TST1001', name: 'AARAV MEHTA', session: 'Session 2', value: 4 }, // valid
          { row: 3, adminNo: 'TST1002', name: 'SOMEONE ELSE', session: 'Session 2', value: 4 }, // stale row
        ],
      },
    })
    expect(res.statusCode).toBe(409)
    expect(res.body.error).toContain('SOMEONE ELSE')
    expect(writeCells).not.toHaveBeenCalled()
  })

  test('POST with no updates is a 400', async () => {
    const res = await call(createHandler(() => createFakeSheet()), { method: 'POST', body: {} })
    expect(res.statusCode).toBe(400)
  })

  test('reports missing credentials', async () => {
    const res = await call(createHandler(() => createGoogleSheet({ SHEET_ID: 'abc' })), { method: 'GET' })
    expect(res.statusCode).toBe(500)
    expect(res.body.error).toContain('GOOGLE_SERVICE_ACCOUNT_JSON is not set')
  })

  test('reports invalid credentials JSON', async () => {
    const env = { SHEET_ID: 'abc', GOOGLE_SERVICE_ACCOUNT_JSON: '{not json' }
    const res = await call(createHandler(() => createGoogleSheet(env)), { method: 'GET' })
    expect(res.statusCode).toBe(500)
    expect(res.body.error).toContain('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON')
  })

  test('reports missing SHEET_ID', async () => {
    const env = { GOOGLE_SERVICE_ACCOUNT_JSON: '{"client_email":"a@b","private_key":"k"}' }
    const res = await call(createHandler(() => createGoogleSheet(env)), { method: 'GET' })
    expect(res.statusCode).toBe(500)
    expect(res.body.error).toContain('SHEET_ID is not set')
  })

  test('rejects PUT with 405', async () => {
    const res = await call(createHandler(() => createFakeSheet()), { method: 'PUT' })
    expect(res.statusCode).toBe(405)
  })
})
