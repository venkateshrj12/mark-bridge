// Talks to the real Google Sheet using a service account (a "robot" Google user).
// The sheet must be shared with the service account's email as an Editor.
import { auth, sheets } from '@googleapis/sheets'

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets']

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

  const client = new auth.JWT({ email: credentials.client_email, key: credentials.private_key, scopes: SCOPES })
  const api = sheets({ version: 'v4', auth: client })
  const quotedTab = `'${tab.replace(/'/g, "''")}'`

  return {
    tab,
    async readValues() {
      const res = await api.spreadsheets.values.get({
        spreadsheetId,
        range: `${quotedTab}!A1:ZZ`,
        valueRenderOption: 'UNFORMATTED_VALUE', // numbers come back as numbers, not "6.5" strings
      })
      return res.data.values ?? []
    },
    async writeCells(data) {
      await api.spreadsheets.values.batchUpdate({
        spreadsheetId,
        requestBody: { valueInputOption: 'RAW', data }, // RAW: store exactly what we send, no formulas
      })
    },
  }
}
