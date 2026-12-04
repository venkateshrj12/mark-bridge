import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { createGoogleSheet, resetTokenCache } from './sheet.js'

// A throwaway RSA key made just for these tests, standing in for the real service-account key.
let privateKeyPem
let publicKey

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )
  publicKey = pair.publicKey
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  const b64 = btoa(String.fromCharCode(...der))
  privateKeyPem = `-----BEGIN PRIVATE KEY-----\n${b64.match(/.{1,64}/g).join('\n')}\n-----END PRIVATE KEY-----\n`
})

afterEach(() => {
  vi.unstubAllGlobals()
  resetTokenCache()
})

function env() {
  return {
    GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'robot@test.iam', private_key: privateKeyPem }),
    SHEET_ID: 'sheet123',
    SHEET_TAB: 'Copy of 10E',
  }
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } })

/** Stub fetch: the token endpoint returns a token, anything else goes to `sheetsReply`. */
function stubFetch(sheetsReply) {
  const calls = []
  vi.stubGlobal('fetch', async (url, init = {}) => {
    calls.push({ url: String(url), init })
    if (String(url) === 'https://oauth2.googleapis.com/token') return json({ access_token: 'tok-1', expires_in: 3600 })
    return sheetsReply(String(url), init)
  })
  return calls
}

function base64UrlToBytes(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

test('readValues signs a valid service-account JWT and reads the tab', async () => {
  const calls = stubFetch(() => json({ values: [['Admin No'], ['TST1001']] }))

  const values = await createGoogleSheet(env()).readValues()
  expect(values).toEqual([['Admin No'], ['TST1001']])

  // 1) Token request: a JWT signed with the key, asking for Sheets access.
  const tokenCall = calls[0]
  const form = new URLSearchParams(tokenCall.init.body)
  expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer')
  const [header, claims, signature] = form.get('assertion').split('.')
  const claimSet = JSON.parse(new TextDecoder().decode(base64UrlToBytes(claims)))
  expect(claimSet).toMatchObject({
    iss: 'robot@test.iam',
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
  })
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    base64UrlToBytes(signature),
    new TextEncoder().encode(`${header}.${claims}`),
  )
  expect(valid).toBe(true)

  // 2) Sheets request: quoted tab name, unformatted values, bearer token.
  const readCall = calls[1]
  expect(readCall.url).toBe(
    'https://sheets.googleapis.com/v4/spreadsheets/sheet123/values/' +
      encodeURIComponent("'Copy of 10E'!A1:ZZ") +
      '?valueRenderOption=UNFORMATTED_VALUE',
  )
  expect(readCall.init.headers.Authorization).toBe('Bearer tok-1')
})

test('an empty tab reads as no rows', async () => {
  stubFetch(() => json({ range: "'Copy of 10E'!A1:ZZ" }))
  expect(await createGoogleSheet(env()).readValues()).toEqual([])
})

test('writeCells sends one RAW batchUpdate', async () => {
  const calls = stubFetch(() => json({}))
  const data = [{ range: "'Copy of 10E'!F6", values: [[8]] }]

  await createGoogleSheet(env()).writeCells(data)

  const write = calls[1]
  expect(write.url).toBe('https://sheets.googleapis.com/v4/spreadsheets/sheet123/values:batchUpdate')
  expect(write.init.method).toBe('POST')
  expect(JSON.parse(write.init.body)).toEqual({ valueInputOption: 'RAW', data })
})

test('reuses the access token until it expires', async () => {
  const calls = stubFetch(() => json({ values: [] }))
  const sheet = createGoogleSheet(env())
  await sheet.readValues()
  await sheet.readValues()
  expect(calls.filter((c) => c.url === 'https://oauth2.googleapis.com/token')).toHaveLength(1)
})

test("passes on Google's error message", async () => {
  stubFetch(() => json({ error: { code: 403, message: 'The caller does not have permission' } }, 403))
  await expect(createGoogleSheet(env()).readValues()).rejects.toThrow('The caller does not have permission')
})
