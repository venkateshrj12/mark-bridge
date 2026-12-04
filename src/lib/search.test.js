import { expect, test } from 'vitest'
import { matchesSession, matchesStudent } from './search.js'

const ana = { name: 'ANA K', adminNo: 'X1' }

test('matches student name case-insensitively anywhere in the name', () => {
  expect(matchesStudent(ana, 'ana')).toBe(true)
  expect(matchesStudent(ana, ' k')).toBe(true)
  expect(matchesStudent(ana, 'ben')).toBe(false)
})

test('matches admission number', () => {
  expect(matchesStudent(ana, 'x1')).toBe(true)
})

test('empty or whitespace query matches every student', () => {
  expect(matchesStudent(ana, '')).toBe(true)
  expect(matchesStudent(ana, '   ')).toBe(true)
})

test('session search matches the number inside the name', () => {
  expect(matchesSession('Session 3', '3')).toBe(true)
  expect(matchesSession('Session 13', '3')).toBe(true)
  expect(matchesSession('Session 2', '3')).toBe(false)
  expect(matchesSession('Session 2', 'session')).toBe(true)
  expect(matchesSession('Session 2', '')).toBe(true)
})
