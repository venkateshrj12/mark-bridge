import { expect, test } from 'vitest'
import { onRequest } from '../functions/api/marks.js'

// Cloudflare calls the function with { request, env }; env holds the dashboard settings.
const env = { USE_FAKE_SHEET: 'true' }
const marks = (request) => onRequest({ request, env })

test('Cloudflare function answers GET with JSON from the fake sheet', async () => {
  const res = await marks(new Request('http://localhost/api/marks'))
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toContain('application/json')
  const body = await res.json()
  expect(body.sessions).toHaveLength(13)
})

test('Cloudflare function passes the POST body to the handler', async () => {
  const res = await marks(
    new Request('http://localhost/api/marks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates: [{ row: 6, adminNo: 'TST1005', name: 'ESHAN GOWDA', sec: 'B', session: 'Session 4', value: 8 }] }),
    }),
  )
  expect(res.status).toBe(200)
  const body = await res.json()
  expect(body.students.find((s) => s.row === 6).marks['Session 4']).toBe(8)
})

test('Cloudflare function rejects a POST body that is not JSON with 400', async () => {
  const res = await marks(new Request('http://localhost/api/marks', { method: 'POST', body: 'not json' }))
  expect(res.status).toBe(400)
})
