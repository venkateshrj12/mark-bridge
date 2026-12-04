// Pure functions that understand the shape of the marks sheet.
// No Google calls here, so everything is easy to unit-test.
//
// Sheet layout (row 1 is the header):
//   A: SL | B: Admin No | C: Student Name | D: Orientation | E: Sec | F…: Session 1, Session 2, …

const COL = { sl: 0, adminNo: 1, name: 2, orientation: 3, sec: 4 }

/** 0 -> "A", 25 -> "Z", 26 -> "AA" (spreadsheet column letters). */
export function columnLetter(index) {
  let letters = ''
  let n = index + 1
  while (n > 0) {
    const rem = (n - 1) % 26
    letters = String.fromCharCode(65 + rem) + letters
    n = Math.floor((n - 1) / 26)
  }
  return letters
}

/** Index of the first session column: everything after the "Sec" header. */
function firstSessionIndex(header) {
  const sec = header.findIndex((h) => String(h).trim() === 'Sec')
  return sec === -1 ? COL.sec + 1 : sec + 1
}

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

// Numbers stay numbers. Blank (or just spaces) means "not marked" — never 0.
// Anything else (e.g. "AB" for absent) is kept as text so it is shown as-is.
function toMark(value) {
  if (typeof value === 'number') return value
  const t = text(value)
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : t
}

/**
 * Turn the raw grid from the Sheets API into the data the app uses.
 * The API drops trailing empty cells, so rows can be shorter than the header.
 */
export function parseRows(values) {
  if (!values || values.length === 0) return { sessions: [], students: [] }

  const header = values[0]
  const start = firstSessionIndex(header)
  const sessionColumns = []
  for (let i = start; i < header.length; i++) {
    if (text(header[i])) sessionColumns.push({ index: i, name: text(header[i]) })
  }

  const students = []
  values.slice(1).forEach((cells, i) => {
    if (!text(cells[COL.name])) return // blank row
    const marks = {}
    for (const { index, name } of sessionColumns) marks[name] = toMark(cells[index])
    students.push({
      row: i + 2, // +1 for the header, +1 because sheet rows start at 1
      sl: cells[COL.sl] === '' ? null : (cells[COL.sl] ?? null),
      adminNo: text(cells[COL.adminNo]),
      name: text(cells[COL.name]),
      orientation: text(cells[COL.orientation]),
      sec: text(cells[COL.sec]),
      marks,
    })
  })

  return { sessions: sessionColumns.map((c) => c.name), students }
}

function quoteTab(tab) {
  return `'${tab.replace(/'/g, "''")}'`
}

/**
 * Work out which cells to write, checking every update against the CURRENT sheet.
 * If the sheet was sorted or edited since the app loaded it, the student at `row`
 * may be someone else, so we refuse rather than write a mark into the wrong row.
 *
 * Returns { data: [{ range, values }], errors: [string] } — ready for values.batchUpdate.
 */
export function planUpdates(values, tab, updates) {
  const header = values[0] ?? []
  const start = firstSessionIndex(header)
  const data = []
  const errors = []

  for (const u of updates) {
    const who = `${u.name} (${u.adminNo}), ${u.session}`
    const column = header.findIndex((h, i) => i >= start && text(h) === u.session)
    if (column === -1) {
      errors.push(`${who}: no column named "${u.session}"`)
      continue
    }
    const cells = u.row >= 2 ? values[u.row - 1] : undefined
    // Admin No + Name + Section: the same student can appear twice, in two sections.
    const sameStudent =
      cells &&
      text(cells[COL.adminNo]) === text(u.adminNo) &&
      text(cells[COL.name]) === text(u.name) &&
      text(cells[COL.sec]) === text(u.sec)
    if (!sameStudent) {
      errors.push(`${who}: row ${u.row} no longer holds this student (was the sheet sorted or edited?)`)
      continue
    }
    const validValue = u.value === null || (typeof u.value === 'number' && Number.isFinite(u.value) && u.value >= 0)
    if (!validValue) {
      errors.push(`${who}: "${u.value}" is not a valid mark`)
      continue
    }
    data.push({
      range: `${quoteTab(tab)}!${columnLetter(column)}${u.row}`,
      values: [[u.value === null ? '' : u.value]],
    })
  }

  return { data, errors }
}
