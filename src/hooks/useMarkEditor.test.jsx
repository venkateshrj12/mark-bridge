// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { useMarkEditor } from './useMarkEditor.js'

// Two cells: ANA's Session 1 (18) and Session 2 (empty).
const entries = [
  { key: 'Session 1', row: 2, adminNo: 'X1', name: 'ANA', session: 'Session 1', value: 18 },
  { key: 'Session 2', row: 2, adminNo: 'X1', name: 'ANA', session: 'Session 2', value: null },
]

function setup(save = vi.fn().mockResolvedValue(undefined)) {
  const hook = renderHook(() => useMarkEditor(entries, save))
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
  expect(save).toHaveBeenCalledWith([{ row: 2, adminNo: 'X1', name: 'ANA', session: 'Session 2', value: 7 }])
  expect(hook.result.current.editing).toBe(false)
})

test('clearing a mark sends null', async () => {
  const { hook, save } = setup()
  act(() => hook.result.current.setDraft('Session 1', ''))
  await act(() => hook.result.current.submit())
  expect(save).toHaveBeenCalledWith([{ row: 2, adminNo: 'X1', name: 'ANA', session: 'Session 1', value: null }])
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
