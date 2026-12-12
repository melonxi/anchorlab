import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { cleanup, render, fireEvent, screen, waitFor } from '@testing-library/react'
import {
  buildTimeline,
  computeEvidenceSummary,
  EMPTY_EVIDENCE,
  generateTherapistReportMarkdown,
  todayKey,
} from '../../domain/evidence'
import { choose, suggestions, available } from '../../domain/forward'
import { db, resetLocalData, getEvidence } from '../../storage/db'
import { exportAllData, importAllData } from '../../storage/backup'
import { Explore } from './Explore'
import { ForwardHome } from './ForwardHome'
import { Stories } from '../evidence/Stories'

beforeEach(async () => {
  await resetLocalData()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
const click = (s: string) => fireEvent.click(screen.getByText(s))
const fill = (value: string) => fireEvent.change(screen.getByRole('textbox'), { target: { value } })
const worry = { id: 'w1', createdAt: 100, text: '会忘词', status: 'parked' as const }
const direction = {
  id: 'd1',
  createdAt: 200,
  title: '联系朋友',
  value: '友谊',
  goal: '见面',
  firstStep: '发问候',
  hidden: false,
}
async function home() {
  render(<ForwardHome data={await getEvidence()} open={vi.fn()} start={vi.fn()} worryTime="20:00" />)
}

it('saves a response, a linked card and the parked worry together', async () => {
  await db.worries.add(worry)
  render(<Explore mode="thought" data={EMPTY_EVIDENCE} worry={worry} close={vi.fn()} />)
  click('换个角度看看')
  fill('可以看笔记')
  click('同时存为支持卡')
  click('保存并暂时搁置担忧')
  await screen.findByText('回到向前')
  const data = await getEvidence()
  expect(data.worries[0].status).toBe('defused')
  expect(data.reflections[0]).toMatchObject({ text: worry.text, response: '可以看笔记', worryId: worry.id })
  expect((await db.copingCards.toArray()).find(c => c.sourceId === data.reflections[0].id)?.text).toBe(
    '可以看笔记',
  )
  expect(computeEvidenceSummary(data).weeklyThoughtCount).toBe(1)
  expect(computeEvidenceSummary(data).courageMilestones).toHaveLength(1)
  expect(generateTherapistReportMarkdown(data)).toContain('可以看笔记')
})
it('does not process a worry until a notice exercise is saved', async () => {
  await db.worries.add(worry)
  render(<Explore mode="accept" data={EMPTY_EVIDENCE} worry={worry} close={vi.fn()} />)
  click('我注意到…… · 和念头拉开距离')
  click('再退一步')
  click('再退一步')
  expect((await db.worries.get(worry.id))?.status).toBe('parked')
  click('保存并暂时搁置担忧')
  await screen.findByText('回到向前')
  expect((await getEvidence()).reflections[0].kind).toBe('notice')
})
it('remembers a skipped suggestion and rest across remounts without recording a practice', async () => {
  await db.directions.add(direction)
  await home()
  click('换一个')
  await waitFor(async () => expect((await db.dailySteps.get(todayKey()))?.skipped.length).toBe(1))
  cleanup()
  await home()
  expect(screen.queryByText(direction.firstStep)).toBeNull()
  click('今天休息')
  await waitFor(async () => expect((await db.dailySteps.get(todayKey()))?.state).toBe('rest'))
  cleanup()
  await home()
  expect(screen.getByText('重新选择')).toBeTruthy()
  expect(await db.reflections.count()).toBe(0)
})
it('carries the chosen step ahead of actions and goals, excluding hidden or guided ladders', () => {
  const ladder = {
    id: 'l',
    title: '练习',
    createdAt: 1,
    directionId: 'd1',
    steps: [{ id: 's', text: '问好', targetSuds: 3, completedCount: 0 }],
  }
  const step = choose('2026-01-01', {
    source: 'ladder',
    directionId: 'd1',
    text: '问好',
    stepId: 's',
    ladderId: 'l',
  })
  const data = {
    ...EMPTY_EVIDENCE,
    dailySteps: [step],
    exposureLadders: [ladder],
    directions: [direction],
    worries: [{ ...worry, status: 'actionable' as const, nextStep: '找笔记' }],
  }
  const list = () => suggestions(data, '2026-01-02').map(c => c.source)
  expect(list().slice(0, 3)).toEqual(['ladder', 'worry', 'goal'])
  data.directions = [{ ...direction, hidden: true }]
  expect(available(step, data)).toBe(false)
  expect(list().slice(0, 2)).toEqual(['worry', 'idea'])
  expect(available(step, { ...data, directions: [], exposureLadders: [{ ...ladder, guided: true }] })).toBe(false)
})
it('restores an action and direction from backup, rejects invalid records and removes linked daily text on deletion', async () => {
  await db.directions.add(direction)
  await db.reflections.add({ id: 'r', kind: 'action', createdAt: Date.now(), text: '问好', response: '' })
  await db.dailySteps.put({
    ...choose(todayKey(), { text: '问好', source: 'custom' }),
    resultId: 'r',
    state: 'done',
  })
  const backup = await exportAllData()
  await resetLocalData()
  await importAllData(backup)
  expect((await getEvidence()).directions).toEqual([direction])
  const invalid = JSON.parse(backup)
  invalid.data.reflections[0].kind = 'bad'
  await expect(importAllData(invalid)).rejects.toThrow()
  render(<Stories rows={buildTimeline(await getEvidence())} />)
  click('删除记录')
  click('确认删除这条记录')
  await waitFor(async () => expect(await db.dailySteps.count()).toBe(0))
  expect(await db.reflections.count()).toBe(0)
})

it('leaves skipped scales out of a detailed record and the exported report', async () => {
  render(<Explore mode="thought" data={EMPTY_EVIDENCE} seed="会忘词" close={vi.fn()} />)
  click('深入梳理 · 完整思维记录')
  fill('明天发言')
  click('下一步')
  click('下一步')
  click('继续')
  click('继续')
  fill('我准备了笔记')
  click('保存')
  await screen.findByText('已保存思维记录')
  const data = await getEvidence()
  expect(data.thoughtRecords[0].beliefBefore).toBeUndefined()
  expect(data.thoughtRecords[0].anxietyAfter).toBeUndefined()
  expect(generateTherapistReportMarkdown(data)).not.toContain('undefined')
  await importAllData(await exportAllData())
})

it('does not turn a prefilled thought into a draft on entry, and keeps edits when switching paths', () => {
  render(<Explore mode="thought" data={EMPTY_EVIDENCE} worry={worry} close={vi.fn()} />)
  click('深入梳理 · 完整思维记录')
  expect(localStorage.length).toBe(0)
  fill('工作会议')
  click('下一步')
  fill('会紧张')
  click('换个方式')
  expect(screen.getByDisplayValue('会紧张')).toBeTruthy()
  click('深入梳理 · 完整思维记录')
  click('继续上次')
  expect(screen.getByDisplayValue('会紧张')).toBeTruthy()
})
it('keeps general, worry and cycle drafts separate when saving another thought', async () => {
  function open(item?: typeof worry, cycleId?: string) {
    render(
      <Explore
        mode="thought"
        data={EMPTY_EVIDENCE}
        worry={item}
        seed={cycleId ? '我会失败' : ''}
        cycleId={cycleId}
        close={vi.fn()}
      />,
    )
    click('深入梳理 · 完整思维记录')
  }
  open()
  fill('普通草稿')
  cleanup()
  open(undefined, 'c1')
  fill('循环草稿')
  cleanup()
  open(worry)
  fill('担忧草稿')
  cleanup()
  open({ ...worry, id: 'second' })
  expect(screen.queryByText('继续上次')).toBeNull()
  fill('另一个担忧')
  click('下一步')
  click('下一步')
  click('继续')
  click('继续')
  fill('可以先试试')
  click('保存')
  await screen.findByText('已保存思维记录')
  expect((await getEvidence()).thoughtRecords[0].worryId).toBe('second')
  cleanup()
  open(worry)
  click('继续上次')
  expect(screen.getByDisplayValue('担忧草稿')).toBeTruthy()
  cleanup()
  open(undefined, 'c1')
  click('继续上次')
  expect(screen.getByDisplayValue('循环草稿')).toBeTruthy()
  cleanup()
  open()
  click('继续上次')
  expect(screen.getByDisplayValue('普通草稿')).toBeTruthy()
})
it('shows just one worry entry point when worries are waiting', async () => {
  await db.worries.add(worry)
  await home()
  expect(screen.getByText(/1 条寄存的担忧/)).toBeTruthy()
  expect(screen.queryByText('担忧时间与历史')).toBeNull()
})
it('combines linked worries and reflections and applies the five item limit after filtering', () => {
  const data = {
    ...EMPTY_EVIDENCE,
    worries: [worry],
    reflections: [
      {
        id: 'note',
        kind: 'quick' as const,
        createdAt: 120,
        text: worry.text,
        response: '我会准备',
        worryId: worry.id,
      },
    ],
    waveSessions: Array.from({ length: 21 }, (_, i) => ({
      id: String(i),
      durationSec: i + 1,
      samples: [],
      createdAt: i,
    })),
  }
  const { container } = render(<Stories rows={buildTimeline(data)} />)
  expect(container.querySelectorAll('details')).toHaveLength(5)
  expect(screen.getAllByText(worry.text)).toHaveLength(1)
  expect(screen.getByText('担忧时间')).toBeTruthy()
  click('查看全部记录（22）')
  expect(container.querySelectorAll('details')).toHaveLength(22)
  click('放松')
  expect(container.querySelectorAll('details')).toHaveLength(5)
  expect(screen.queryByText(worry.text)).toBeNull()
})
