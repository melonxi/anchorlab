import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { cleanup, render, fireEvent, screen } from '@testing-library/react'
import { choose } from '../../domain/forward'
import { todayKey, buildTimeline } from '../../domain/evidence'
import { db, resetLocalData, getEvidence } from '../../storage/db'
import { ExposureSection } from './ExposureSection'
import { Stories } from '../evidence/Stories'

const step = { id: 's', text: '到店里坐十分钟', targetSuds: 4, completedCount: 0 }
const ladder = { id: 'l', title: '出门', steps: [step], createdAt: 1 }
const click = (s: string) => fireEvent.click(screen.getByText(s))
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
const onHome = vi.fn()
function start() {
  fill('预测会发生什么', '会被问起')
  click('开始练习')
}
async function save() {
  click('结束并回顾')
  click('4')
  fill('实际发生了什么', '没有人问我')
  click('没有发生')
  click('保存')
  await screen.findByText('已保存练习')
  return getEvidence()
}
beforeEach(async () => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  )
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  onHome.mockReset()
  await resetLocalData()
  await db.exposureLadders.add(ladder)
  const daily = choose(todayKey(), { source: 'ladder', stepId: step.id, ladderId: ladder.id, text: step.text })
  await db.dailySteps.add(daily)
  render(
    <ExposureSection
      ladders={[ladder]}
      trials={[]}
      behaviors={[]}
      daily={daily}
      onPin={vi.fn()}
      onHome={onHome}
    />,
  )
  start()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it('credits a smaller attempt to today and keeps the original ladder untouched', async () => {
  click('暂停')
  click('缩小这一步')
  fill('换成更小的尝试', '走到门口')
  click('用这一步重新开始')
  start()
  const data = await save()
  const trial = data.exposureTrials[0]
  expect(trial.stepId).toBeUndefined()
  expect(trial.originalTask).toBe(step.text)
  expect(data.dailySteps[0]).toMatchObject({ state: 'done', text: '走到门口', resultId: trial.id })
  expect(data.exposureLadders[0].steps[0].completedCount).toBe(0)
  cleanup()
  render(<Stories rows={buildTimeline(data)} />)
  expect(screen.getByText(step.text)).toBeTruthy()
})
it('credits an unchanged trial to both the ladder and today', async () => {
  const data = await save()
  expect(data.dailySteps[0].state).toBe('done')
  expect(data.exposureLadders[0].steps[0].completedCount).toBe(1)
})
it('does not overwrite a newly chosen plan with the same date and step', async () => {
  await db.dailySteps.update(todayKey(), { createdAt: Date.now() + 1000 })
  const data = await save()
  expect(data.dailySteps[0].state).toBe('chosen')
  expect(data.exposureTrials[0].dayId).toBeUndefined()
})
it('keeps the review intact when leaving is cancelled', async () => {
  click('直接结束，不保存')
  expect(onHome).not.toHaveBeenCalled()
  click('结束并记录')
  fill('实际发生了什么', '我走到了门口')
  click('放弃')
  expect(onHome).not.toHaveBeenCalled()
  click('继续填写')
  expect(screen.getByDisplayValue('我走到了门口')).toBeTruthy()
  click('放弃')
  click('确认结束，不保存')
  expect(onHome).toHaveBeenCalledOnce()
  expect(await db.exposureTrials.count()).toBe(0)
})
