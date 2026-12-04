import { expect, test } from 'vitest'
import { formatMark, parseMarkInput } from './markInput.js'

test.each([
  ['', null],
  ['   ', null],
  [' 7 ', 7],
  ['6.5', 6.5],
  ['0', 0],
])('parseMarkInput(%j) -> %j', (text, value) => {
  expect(parseMarkInput(text)).toEqual({ ok: true, value })
})

test.each(['abc', '-1', '7a', '1e3x', '.'])('parseMarkInput(%j) is rejected', (text) => {
  const result = parseMarkInput(text)
  expect(result.ok).toBe(false)
  expect(result.error).toBeTruthy()
})

test('formatMark shows a dash for blanks and the number otherwise', () => {
  expect(formatMark(null)).toBe('–')
  expect(formatMark(6.5)).toBe('6.5')
  expect(formatMark(0)).toBe('0')
})
