// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { useMarkEditor } from './useMarkEditor.js'

// Two cells: ANA's Session 1 (18) and Session 2 (empty).
const ANA = { row: 2, adminNo: 'X1', name: 'ANA', sec: 'E' }
const entries = [
  { key: 'Session 1', label: 'Session 1', ...ANA, session: 'Session 1', value: 18 },
  { key: 'Session 2', label: 'Session 2', ...ANA, session: 'Session 2', value: null },
]

function setup(save = vi.fn().mockResolvedValue(undefined), initialEntries = entries) {
  const hook = renderHook(({ list }) => useMarkEditor(list, save), { initialProps: { list: initialEntries } })
  act(() => hook.result.current.start())
  return { hook, save }
}

test('start fills drafts from current values', () => {
  const { hook } = setup()
  expect(hook.result.current.editing).toBe(true)
  expect(hook.result.current.drafts).toEqual({ 'Session 1': '18', 'Session 2': '' })
})

test('sends only changed cells', async () => {
  const { hook, save } = setup()
  act(() => hook.result.current.setDraft('Session 2', '7'))
  await act(() => hook.result.current.submit())
  expect(save).toHaveBeenCalledWith([{ ...ANA, session: 'Session 2', value: 7 }])
  expect(hook.result.current.editing).toBe(false)
})

test('clearing a mark sends null', async () => {
  const { hook, save } = setup()
  act(() => hook.result.current.setDraft('Session 1', ''))
  await act(() => hook.result.current.submit())
  expect(save).toHaveBeenCalledWith([{ ...ANA, session: 'Session 1', value: null }])
})

test('blocks save on invalid input', async () => {
  const { hook, save } = setup()
  act(() => hook.result.current.setDraft('Session 2', 'abc'))
  await act(() => hook.result.current.submit())
  expect(save).not.toHaveBeenCalled()
  expect(hook.result.current.errors['Session 2']).toBeTruthy()
  expect(hook.result.current.editing).toBe(true)
})

test('no changes leaves edit mode without saving', async () => {
  const { hook, save } = setup()
  act(() => hook.result.current.setDraft('Session 1', ' 18 '))
  await act(() => hook.result.current.submit())
  expect(save).not.toHaveBeenCalled()
  expect(hook.result.current.editing).toBe(false)
})

test('cancel discards drafts', () => {
  const { hook } = setup()
  act(() => hook.result.current.setDraft('Session 1', '99'))
  act(() => hook.result.current.cancel())
  expect(hook.result.current.editing).toBe(false)
  act(() => hook.result.current.start())
  expect(hook.result.current.drafts['Session 1']).toBe('18')
})

test('keeps drafts and exposes error when save fails', async () => {
  const { hook } = setup(vi.fn().mockRejectedValue(new Error('boom')))
  act(() => hook.result.current.setDraft('Session 2', '7'))
  await act(() => hook.result.current.submit())
  expect(hook.result.current.editing).toBe(true)
  expect(hook.result.current.drafts['Session 2']).toBe('7')
  expect(hook.result.current.saveError).toBe('boom')
  expect(hook.result.current.saving).toBe(false)
})

test('flags saved after a successful save, and clears it on the next edit', async () => {
  const { hook } = setup()
  act(() => hook.result.current.setDraft('Session 2', '7'))
  await act(() => hook.result.current.submit())
  expect(hook.result.current.saved).toBe(true)
  act(() => hook.result.current.start())
  expect(hook.result.current.saved).toBe(false)
})

test('saves against the rows it started from, even if the data is refreshed mid-edit', async () => {
  const { hook, save } = setup()
  // A refresh while editing: the sheet was sorted, row 2 is now BEN with different marks.
  const BEN = { row: 2, adminNo: 'X2', name: 'BEN', sec: 'G' }
  hook.rerender({
    list: [
      { key: 'Session 1', label: 'Session 1', ...BEN, session: 'Session 1', value: 3 },
      { key: 'Session 2', label: 'Session 2', ...BEN, session: 'Session 2', value: 4 },
    ],
  })
  act(() => hook.result.current.setDraft('Session 2', '7'))
  await act(() => hook.result.current.submit())
  // Only the edited cell, and still addressed to ANA, so the server's row check refuses it.
  expect(save).toHaveBeenCalledWith([{ ...ANA, session: 'Session 2', value: 7 }])
})

test('ignores odd values the user did not touch', async () => {
  const odd = [
    { key: 'Session 1', label: 'Session 1', ...ANA, session: 'Session 1', value: 'AB' },
    { key: 'Session 2', label: 'Session 2', ...ANA, session: 'Session 2', value: -1 },
    { key: 'Session 3', label: 'Session 3', ...ANA, session: 'Session 3', value: null },
  ]
  const { hook, save } = setup(undefined, odd)
  act(() => hook.result.current.setDraft('Session 3', '9'))
  await act(() => hook.result.current.submit())
  expect(hook.result.current.errors).toEqual({})
  expect(save).toHaveBeenCalledWith([{ ...ANA, session: 'Session 3', value: 9 }])
})

test('explains which marks block saving', async () => {
  const { hook } = setup()
  act(() => hook.result.current.setDraft('Session 2', 'abc'))
  await act(() => hook.result.current.submit())
  expect(hook.result.current.problem).toBe('Fix 1 mark before saving: Session 2')
})

test('a 409 tells the user to cancel and refresh', async () => {
  const conflict = Object.assign(new Error('Nothing was saved. row 2 no longer holds this student'), { status: 409 })
  const { hook } = setup(vi.fn().mockRejectedValue(conflict))
  act(() => hook.result.current.setDraft('Session 2', '7'))
  await act(() => hook.result.current.submit())
  expect(hook.result.current.saveError).toContain('Cancel, then Refresh')
})
