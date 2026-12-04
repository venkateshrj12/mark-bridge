// The only place the browser talks to our server. Both calls return { sessions, students }.

async function request(options) {
  const res = await fetch('/api/marks', options)
  const body = await res.json().catch(() => ({})) // a crashed server may not send JSON
  if (!res.ok) throw Object.assign(new Error(body.error || `Request failed (${res.status})`), { status: res.status })
  return body
}

export function fetchMarks() {
  return request({ method: 'GET' })
}

/**
 * updates: [{ row, adminNo, name, sec, session, value }] — value is a number or null (clear).
 * Returns fresh { sessions, students }, or { saved: true, reloadFailed: true } if the save
 * worked but reloading did not.
 */
export function saveMarks(updates) {
  return request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ updates }),
  })
}
