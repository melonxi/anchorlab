import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { computeEvidenceSummary, EMPTY_EVIDENCE } from '../../domain/evidence'
import type { EvidenceData } from '../../domain/types'
import { db, DEFAULT_SETTINGS, resetLocalData } from '../../storage/db'
import { EvidenceView } from './EvidenceView'

beforeEach(async () => {
  await resetLocalData()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('shows a calm single empty narrative card and hides export when no entries exist', () => {
  const summary = computeEvidenceSummary(EMPTY_EVIDENCE)
  render(<EvidenceView data={EMPTY_EVIDENCE} summary={summary} settings={DEFAULT_SETTINGS} />)
  expect(screen.getByText(/每一段慢慢变稳的路/)).toBeTruthy()
  expect(screen.getByText('去向前看看')).toBeTruthy()
  expect(screen.queryByText('导出复盘')).toBeNull()
})

it('surfaces prediction vs reality evidence, non-empty filters, and early cue editing when data exists', async () => {
  const now = Date.now()
  const data: EvidenceData = {
    ...EMPTY_EVIDENCE,
    exposureTrials: [
      {
        id: 't1',
        createdAt: now,
        kind: 'exposure',
        task: '在小组里发言',
        prediction: '大家会笑话我',
        predictedProbability: 80,
        durationSec: 120,
        startLevel: 6,
        peakLevel: 6,
        endLevel: 3,
        actualOutcome: '大家认真听完了',
        outcomeResult: 'did_not_happen',
        takeaway: '比预想平稳',
      },
    ],
    reflections: [
      {
        id: 'r1',
        createdAt: now - 1000,
        kind: 'quick',
        text: '肯定会说错',
        response: '慢一点说也可以',
        innerVoice: 'worrier',
      },
    ],
  }
  const summary = computeEvidenceSummary(data, now)
  render(<EvidenceView data={data} summary={summary} settings={DEFAULT_SETTINGS} />)

  expect(screen.getByText(/这一周，你陪自己练习了 2 次/)).toBeTruthy()
  expect(screen.getByText(/1 次没有发生或比预期更轻/)).toBeTruthy()
  expect(screen.getByText('大脑的预测，和真正发生的事')).toBeTruthy()
  expect(screen.getByText('80%')).toBeTruthy()
  expect(screen.getByText('0%')).toBeTruthy()
  // Only existing groups (行动, 想法) appear in filter pills; empty groups like 循环 are omitted
  expect(screen.getByText('行动', { selector: 'button' })).toBeTruthy()
  expect(screen.getByText('想法', { selector: 'button' })).toBeTruthy()
  expect(screen.queryByText('循环', { selector: 'button' })).toBeNull()

  fireEvent.click(screen.getByText('写下信号'))
  fireEvent.change(screen.getByLabelText('最早察觉的变化'), { target: { value: '肩膀开始发紧' } })
  fireEvent.click(screen.getByText('保存'))
  await waitFor(async () => expect((await db.settings.get('app'))?.level4Cue).toBe('肩膀开始发紧'))
})
