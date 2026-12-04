import { describe, expect, test } from 'vitest'
import { columnLetter, parseRows, planUpdates } from './marks.js'

// A tiny hand-written sheet with made-up students. Row 1 is the header.
const HEADER = ['SL', 'Admin No', 'Student Name', 'Orientation', 'Sec', 'Session 1', 'Session 2']
const sheet = () => [
  HEADER,
  [1, 'X1', 'ANA', 'Techno', 'E', 18, 6.5], // sheet row 2
  [2, 'X2', 'BEN', 'Techno', 'G'], //         sheet row 3 (trailing cells missing)
]

describe('columnLetter', () => {
  test.each([
    [0, 'A'],
    [5, 'F'],
    [17, 'R'],
    [25, 'Z'],
    [26, 'AA'],
  ])('%i -> %s', (index, letter) => {
    expect(columnLetter(index)).toBe(letter)
  })
})

describe('parseRows', () => {
  test('parses header into sessions and rows into students', () => {
    const { sessions, students } = parseRows(sheet())
    expect(sessions).toEqual(['Session 1', 'Session 2'])
    expect(students[0]).toEqual({
      row: 2,
      sl: 1,
      adminNo: 'X1',
      name: 'ANA',
      orientation: 'Techno',
      sec: 'E',
      marks: { 'Session 1': 18, 'Session 2': 6.5 },
    })
  })

  test('pads short rows and skips blank rows', () => {
    const values = [
      HEADER,
      [1, 'X1', 'ANA', 'Techno', 'E', 18],
      ['', '', ''], // sheet row 3: blank, skipped
      [3, 'X3', 'CARA', 'IPL', 'A'], // sheet row 4
    ]
    const { students } = parseRows(values)
    expect(students.map((s) => s.row)).toEqual([2, 4])
    expect(students[0].marks).toEqual({ 'Session 1': 18, 'Session 2': null })
    expect(students[1].marks).toEqual({ 'Session 1': null, 'Session 2': null })
  })

  test('reads odd cell contents honestly', () => {
    const { students } = parseRows([HEADER, [1, 'X1', 'ANA', 'Techno', 'E', ' ', ' 7 '], [2, 'X2', 'BEN', 'Techno', 'E', 'AB', -1]])
    expect(students[0].marks).toEqual({ 'Session 1': null, 'Session 2': 7 }) // a stray space is not 0
    expect(students[1].marks).toEqual({ 'Session 1': 'AB', 'Session 2': -1 }) // text is kept as text
  })

  test('treats an empty-string mark as not marked', () => {
    const { students } = parseRows([HEADER, [1, 'X1', 'ANA', 'Techno', 'E', '', 4]])
    expect(students[0].marks).toEqual({ 'Session 1': null, 'Session 2': 4 })
  })

  test('returns nothing for an empty sheet', () => {
    expect(parseRows([])).toEqual({ sessions: [], students: [] })
  })
})

describe('planUpdates', () => {
  const ana = { row: 2, adminNo: 'X1', name: 'ANA', sec: 'E' }

  test('plans a cell write by session header', () => {
    const plan = planUpdates(sheet(), '10E', [{ ...ana, session: 'Session 2', value: 7 }])
    expect(plan).toEqual({ data: [{ range: "'10E'!G2", values: [[7]] }], errors: [] })
  })

  test('null value clears the cell', () => {
    const plan = planUpdates(sheet(), '10E', [{ ...ana, session: 'Session 1', value: null }])
    expect(plan.data).toEqual([{ range: "'10E'!F2", values: [['']] }])
  })

  test('quotes tab names with spaces and apostrophes', () => {
    const plan = planUpdates(sheet(), "Anu's Copy", [{ ...ana, session: 'Session 1', value: 1 }])
    expect(plan.data[0].range).toBe("'Anu''s Copy'!F2")
  })

  test('refuses update when row identity changed', () => {
    const plan = planUpdates(sheet(), '10E', [
      { row: 2, adminNo: 'X2', name: 'BEN', sec: 'G', session: 'Session 1', value: 5 }, // row 2 is ANA now
    ])
    expect(plan.data).toEqual([])
    expect(plan.errors).toHaveLength(1)
    expect(plan.errors[0]).toContain('BEN')
  })

  test('refuses when only the name differs (duplicate admission numbers exist)', () => {
    const plan = planUpdates(sheet(), '10E', [{ row: 2, adminNo: 'X1', name: 'ANNA', sec: 'E', session: 'Session 1', value: 5 }])
    expect(plan.data).toEqual([])
    expect(plan.errors).toHaveLength(1)
  })

  test('refuses the twin row of a duplicated student (section differs)', () => {
    const twins = [HEADER, [1, 'X1', 'ANA', 'Techno', 'E'], [2, 'X1', 'ANA', 'Techno', 'G']]
    // The app loaded the Sec G twin at row 3, but a row was deleted above: row 2 is now Sec G and row 3 is gone,
    // or the twins swapped. Either way, row 2 holds Sec E, so a Sec G update for row 2 must be refused.
    const plan = planUpdates(twins, '10E', [{ row: 2, adminNo: 'X1', name: 'ANA', sec: 'G', session: 'Session 1', value: 5 }])
    expect(plan.data).toEqual([])
    expect(plan.errors).toHaveLength(1)
  })

  test('refuses unknown session and out-of-range row', () => {
    const plan = planUpdates(sheet(), '10E', [
      { ...ana, session: 'Session 99', value: 5 },
      { row: 50, adminNo: 'X9', name: 'ZED', sec: 'A', session: 'Session 1', value: 5 },
      { row: 1, adminNo: 'Admin No', name: 'Student Name', sec: 'Sec', session: 'Session 1', value: 5 }, // header row
    ])
    expect(plan.data).toEqual([])
    expect(plan.errors).toHaveLength(3)
    expect(plan.errors[0]).toContain('Session 99')
  })

  test('refuses negative or non-numeric values', () => {
    const plan = planUpdates(sheet(), '10E', [
      { ...ana, session: 'Session 1', value: -1 },
      { ...ana, session: 'Session 1', value: '7' },
    ])
    expect(plan.data).toEqual([])
    expect(plan.errors).toHaveLength(2)
  })

  test('keeps valid updates and reports invalid ones in the same batch', () => {
    const plan = planUpdates(sheet(), '10E', [
      { ...ana, session: 'Session 1', value: 9 },
      { ...ana, session: 'Nope', value: 9 },
    ])
    expect(plan.data).toEqual([{ range: "'10E'!F2", values: [[9]] }])
    expect(plan.errors).toHaveLength(1)
  })
})
