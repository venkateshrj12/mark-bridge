// An in-memory stand-in for the Google Sheet, with made-up students.
// Used by tests, and locally when USE_FAKE_SHEET=true so the app runs without Google.

const SESSIONS = Array.from({ length: 13 }, (_, i) => `Session ${i + 1}`)

function initialValues() {
  return [
    ['SL', 'Admin No', 'Student Name', 'Orientation', 'Sec', ...SESSIONS],
    [1, 'TST1001', 'AARAV MEHTA', 'KA Central Techno', 'E', 18, '', '', '', 9, 5, '', 10],
    [2, 'TST1002', 'BHAVANA RAO', 'KA Central Techno', 'E', '', '', '', 3, 5, 5, 5, 10, 13, '', 12],
    [3, 'TST1003', 'CHETAN KUMAR', 'KA Central CBatch', 'E', 22, 13, 5, 14, 12, 10, 14, 20, 11, '', 15],
    [4, 'TST1004', 'DIVYA S', 'KA Central IPL', 'A', 6.5, 19, '', 12, 12],
    [5, 'TST1005', 'ESHAN GOWDA', 'KA Central Techno', 'B'], // nothing marked yet: short row
    [6, 'TST1006', 'FARAH KHAN', 'KA Central MPL', 'C', 15, 15, 16, 15, 10, 11, 14],
    [7, 'TST1007', 'GAURAV N', 'KA Central CBatch', 'D', 7, 19, 8, 15, 25, 24.5, 21],
    [8, 'TST1001', 'AARAV MEHTA', 'KA Central Techno', 'G', 3], // same admission no, second section
    [9, 'TST1009', 'HARINI P', 'KA Central Techno', 'F', '', 4, '', '', '', 6],
  ]
}

export function createFakeSheet(tab = 'Fake 10E') {
  const values = initialValues()

  return {
    tab,
    async readValues() {
      return values.map((row) => [...row]) // copy, like a fresh API response
    },
    async writeCells(data) {
      for (const { range, values: [[value]] } of data) {
        const [, col, row] = range.match(/!([A-Z]+)(\d+)$/)
        const colIndex = [...col].reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1
        const cells = values[Number(row) - 1]
        while (cells.length <= colIndex) cells.push('')
        cells[colIndex] = value
      }
    },
  }
}
