// Talks to the real Google Sheet using a service account (a "robot" Google user).
// The sheet must be shared with the service account's email as an Editor.
//
// Why no Google client library? This code runs on Cloudflare, which is not Node.js, and the
// official library needs Node. Everything here (fetch, crypto.subtle, btoa) is a web standard,
// so the same file runs on Cloudflare, in local Node dev, and in the tests.

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SHEETS_URL = 'https://sheets.googleapis.com/v4/spreadsheets'

/** Read the key JSON from the environment, with error messages a person can act on. */
export function getCredentials(env) {
  const raw = env.GOOGLE_SERVICE_ACCOUNT_JSON
  if (!raw || !raw.trim()) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set')
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON (it must be on one line)')
  }
}

/** Build { tab, readValues, writeCells } backed by the Sheets API. */
export function createGoogleSheet(env) {
  const credentials = getCredentials(env)
  const spreadsheetId = env.SHEET_ID
  if (!spreadsheetId) throw new Error('SHEET_ID is not set')
  const tab = env.SHEET_TAB || '10E'
  const quotedTab = `'${tab.replace(/'/g, "''")}'`

  return {
    tab,
    async readValues() {
      const range = encodeURIComponent(`${quotedTab}!A1:ZZ`)
      // UNFORMATTED_VALUE: numbers come back as numbers, not "6.5" strings.
      const data = await callSheets(credentials, `${spreadsheetId}/values/${range}?valueRenderOption=UNFORMATTED_VALUE`)
      return data.values ?? [] // Google leaves out `values` when the range is empty
    },
    async writeCells(data) {
      // RAW: store exactly what we send, never interpret it as a formula.
      await callSheets(credentials, `${spreadsheetId}/values:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({ valueInputOption: 'RAW', data }),
      })
    },
  }
}

async function callSheets(credentials, path, init = {}) {
  const token = await getAccessToken(credentials)
  const res = await fetch(`${SHEETS_URL}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  })
  return readGoogleJson(res)
}

async function readGoogleJson(res) {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    // Google errors look like { error: { message } } (Sheets) or { error_description } (login).
    const message = data.error?.message || data.error_description || `HTTP ${res.status}`
    throw new Error(`Google: ${message}`)
  }
  return data
}

// --- Service-account login -------------------------------------------------------------
// Google's "JWT bearer" flow: sign a short claim with the private key, trade it for an
// access token that works for about an hour. We keep the token between requests
// (while the server instance stays warm) so most requests skip this round trip.

let cachedToken // { email, token, expiresAt }

/** For tests: forget the saved token. */
export function resetTokenCache() {
  cachedToken = undefined
}

async function getAccessToken({ client_email, private_key }) {
  const now = Math.floor(Date.now() / 1000)
  if (cachedToken?.email === client_email && cachedToken.expiresAt - 60 > now) return cachedToken.token

  const header = { alg: 'RS256', typ: 'JWT' }
  const claims = { iss: client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 }
  const unsigned = `${base64Url(JSON.stringify(header))}.${base64Url(JSON.stringify(claims))}`
  const key = await importPrivateKey(private_key)
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64Url(signature)}`,
    }).toString(),
  })
  const data = await readGoogleJson(res)
  cachedToken = { email: client_email, token: data.access_token, expiresAt: now + data.expires_in }
  return data.access_token
}

/** Turn the "-----BEGIN PRIVATE KEY-----" text from the key file into a signing key. */
async function importPrivateKey(pem) {
  if (typeof pem !== 'string' || !pem.includes('PRIVATE KEY')) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON has no private_key')
  }
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const der = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  return crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
}

/** base64url (base64 with URL-safe characters, no padding), as JWTs require. */
function base64Url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input)
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
