import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { db } from '../../storage/db'
import * as audio from '../../audio/pmrGuide'
import { GroundingGuide } from './GroundingGuide'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function setup() {
  let now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  const props = { active: true, hasBreath: false, soundEnabled: true, onSwitchBreath: vi.fn(), onDone: vi.fn() }
  const view = render(<GroundingGuide {...props} />)
  const click = (label: string, delay = 600) => {
    now += delay
    fireEvent.click(screen.getByRole('button', { name: label }))
  }
  return { click, props, ...view }
}

it('allows five confirmations, optional saving and a fresh round', async () => {
  const add = vi.spyOn(db.baselineSessions, 'add').mockResolvedValue('test')
  const { click } = setup()
  for (let i = 0; i < 5; i++) click('我留意过了')
  expect(screen.getByText('回到此刻')).toBeTruthy()
  expect(add).not.toHaveBeenCalled()
  click('保存本轮 · 留意了 5 种感官')
  await waitFor(() => expect(screen.getByText(/已保存/)).toBeTruthy())
  expect(add).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'grounding', sensesNoticed: 5, durationSec: 3 }),
  )
  click('再来一轮')
  expect(screen.getByText('视觉')).toBeTruthy()
  expect(screen.queryByText('撤销')).toBeNull()
})

it('blocks a double click at a step boundary and restores counted progress on undo', () => {
  const { click } = setup()
  click('帮我计数')
  for (let n = 0; n < 5; n++) click('看到了 · ' + n + ' / 5', 90)
  click('我留意过了', 90)
  expect(screen.getByText('触觉')).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByText('我留意过了'))
  click('撤销')
  expect(screen.getByText('看到了 · 4 / 5')).toBeTruthy()
  click('撤销')
  expect(screen.getByText('看到了 · 3 / 5')).toBeTruthy()
})

it('skips without creating a record or showing a save action', () => {
  const add = vi.spyOn(db.baselineSessions, 'add')
  const { click } = setup()
  for (let i = 0; i < 5; i++) click('跳过')
  expect(screen.queryByText(/保存本轮/)).toBeNull()
  expect(add).not.toHaveBeenCalled()
  click('撤销上一步')
  click('我留意过了')
  expect(screen.getByText('保存本轮 · 留意了 1 种感官')).toBeTruthy()
})

it('speaks the hearing instruction once, stays quiet while counting and stops when switched away', () => {
  const stop = vi.fn()
  const speak = vi.spyOn(audio, 'guideCue').mockReturnValue(stop)
  const { click, props, rerender } = setup()
  click('跳过')
  click('跳过')
  click('语音引导')
  click('帮我计数')
  click('听到了 · 0 / 3')
  expect(speak).toHaveBeenCalledTimes(1)
  expect(speak.mock.calls[0][1]).toContain('近处')
  rerender(<GroundingGuide {...props} active={false} />)
  expect(stop).toHaveBeenCalledOnce()
  rerender(<GroundingGuide {...props} soundEnabled={false} />)
  expect(screen.getByText('听到了 · 1 / 3')).toBeTruthy()
  expect(screen.queryByRole('button', { name: '语音引导' })).toBeNull()
})
