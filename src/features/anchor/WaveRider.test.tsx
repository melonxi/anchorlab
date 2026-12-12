import { breathingCycle, type BreathPattern } from '../../domain/breathing'
import { airVolume } from './BreathAir'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { DEFAULT_SETTINGS } from '../../storage/db'
import * as audio from '../../audio/synth'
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

it('syncs airflow with the remaining breath and stops on pause, mute and exit', () => {
  let now = 0
  let tick: FrameRequestCallback
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    tick = fn
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', vi.fn())
  const stop = vi.fn()
  const play = vi.spyOn(audio, 'playAirflow').mockReturnValue(stop)
  const { unmount } = render(
    <WaveRider settings={DEFAULT_SETTINGS} minutes={1} onDone={vi.fn()} onSwitchGrounding={vi.fn()} />,
  )
  act(() => tick((now = 2000)))
  expect(play).not.toHaveBeenCalled()
  fireEvent.click(screen.getByLabelText('开启呼吸声'))
  expect(play).toHaveBeenLastCalledWith('inhale', 4, 0.5)
  act(() => tick((now = 3000)))
  expect(play).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByText('暂停'))
  expect(stop).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByText('继续'))
  expect(play).toHaveBeenLastCalledWith('inhale', 4, 0.75)
  act(() => tick((now = 4000)))
  expect(play).toHaveBeenLastCalledWith('exhale', 6, 0)
  fireEvent.click(screen.getByLabelText('关闭呼吸声'))
  expect(stop).toHaveBeenCalledTimes(3)
  fireEvent.click(screen.getByLabelText('开启呼吸声'))
  unmount()
  expect(stop).toHaveBeenCalledTimes(4)
})

it('fills the orb continuously through both inhales, holds, and empties on release', () => {
  const at = (seconds: number, pattern: BreathPattern) => {
    const phase = breathingCycle(seconds, pattern)
    return airVolume(phase.phase, phase.phaseProgress, pattern === 'sigh')
  }
  expect(at(0, 'exhale-46')).toBe(0)
  expect(at(2, 'exhale-46')).toBeCloseTo(0.5)
  expect(at(4, 'exhale-46')).toBe(1)
  expect(at(7, 'exhale-46')).toBeCloseTo(0.5)
  expect(at(6, 'calm-4364')).toBe(1)
  expect(at(14, 'calm-4364')).toBe(0)
  expect(at(2.5, 'sigh')).toBe(0.75)
  expect(at(3, 'sigh')).toBeCloseTo(0.875)
  expect(at(3.5, 'sigh')).toBe(1)
  expect(at(10, 'sigh')).toBe(0)
})
