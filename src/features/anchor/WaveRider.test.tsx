import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS } from '../../storage/db'
import { WaveRider } from './WaveRider'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('counts only practice time and stops at the selected duration', () => {
  let now = 0
  let tick: FrameRequestCallback
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    tick = fn
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  render(<WaveRider settings={DEFAULT_SETTINGS} minutes={1} onDone={vi.fn()} onSwitchGrounding={vi.fn()} />)
  act(() => tick((now = 10_000)))
  expect(screen.getByText('剩余 00:50')).toBeTruthy()
  fireEvent.click(screen.getByText('暂停'))
  now = 40_000
  fireEvent.click(screen.getByText('继续'))
  act(() => tick((now = 89_000)))
  expect(screen.getByText('剩余 00:01')).toBeTruthy()
  act(() => tick((now = 90_500)))
  expect(screen.getByText('练习时长 01:00')).toBeTruthy()
  expect(screen.getByRole('button', { name: '保存记录' })).toBeTruthy()
})
