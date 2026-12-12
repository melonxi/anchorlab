import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { cleanup, render, fireEvent, screen, waitFor } from '@testing-library/react'
import {
  buildTimeline,
  computeEvidenceSummary,
  EMPTY_EVIDENCE,
  generateTherapistReportMarkdown,
  todayKey,
} from '../../domain/evidence'
import { buildRecoveryPlan, type AnxietyProfileId } from '../../domain/anxietyProfile'
import { choose, suggestions, available } from '../../domain/forward'
import { db, DEFAULT_SETTINGS, resetLocalData, getEvidence } from '../../storage/db'
import { exportAllData, importAllData } from '../../storage/backup'
import { Explore } from './Explore'
import { ForwardHome } from './ForwardHome'
import { PanicReframe } from './PanicReframe'
import { Stories } from '../evidence/Stories'
import { SafetyBehaviorSection } from '../exposure/SafetyBehaviorSection'
import { WorryBox } from '../worry-lab/WorryBox'
import { ExposureSection } from '../exposure/ExposureSection'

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

async function renderForwardHome(anxietyProfiles?: AnxietyProfileId[], open = vi.fn(), goRelax = vi.fn()) {
  if (anxietyProfiles) await db.settings.update('app', { anxietyProfiles })
  const settings = { ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) }
  render(<ForwardHome data={await getEvidence()} settings={settings} open={open} goRelax={goRelax} />)
  return { open, goRelax }
}

it('starts with anxiety type identification and persists the chosen tailored plan', async () => {
  await renderForwardHome()
  expect(screen.getByText(/先确认你最近正在面对哪一种困扰/)).toBeTruthy()
  click('在人前怕出丑、说错话或被评价')
  click('进入我的练习路线')
  await waitFor(async () => expect((await db.settings.get('app'))?.anxietyProfiles).toEqual(['social']))

  cleanup()
  const { open } = await renderForwardHome(['social'])
  expect(screen.getByText('搭一座勇气阶梯')).toBeTruthy()
  expect(screen.getByText('松动脑海里的预想')).toBeTruthy()
  expect(screen.queryByText('解除身体警报')).toBeNull()
  click('搭一座勇气阶梯')
  expect(open).toHaveBeenCalledWith('exposure')
})

it('shows different focused steps for panic, worry, and ocd profiles and caps merged co-occurring plans at 3 steps', () => {
  expect(buildRecoveryPlan(['panic']).steps.map(s => s.action)).toEqual(['panic', 'relax', 'thought'])
  expect(buildRecoveryPlan(['worry']).steps.map(s => s.action)).toEqual(['worry', 'thought', 'safety'])
  expect(buildRecoveryPlan(['ocd']).steps.map(s => s.action)).toEqual(['safety', 'accept'])
  const combined = buildRecoveryPlan(['social', 'worry'])
  expect(combined.steps).toHaveLength(3)
  expect(combined.steps.map(s => s.action)).toEqual(['exposure', 'worry', 'thought'])
})

it('lets users pick general stress in one click and switch profiles later', async () => {
  await renderForwardHome()
  click('说不清，只是日常比较紧绷')
  await waitFor(async () => expect((await db.settings.get('app'))?.anxietyProfiles).toEqual(['general']))

  cleanup()
  await renderForwardHome(['general'])
  expect(screen.getByText('看见自己的紧张循环')).toBeTruthy()
  click('更换')
  expect(screen.getByText(/先确认你最近正在面对哪一种困扰/)).toBeTruthy()
})

it('surfaces waiting worries inside worry plan without duplicating entries', async () => {
  await db.worries.add(worry)
  await renderForwardHome(['worry'])
  expect(screen.getByText('有 1 条寄存担忧')).toBeTruthy()
  expect(screen.queryByText(/有 1 条寄存的担忧 · 去看看/)).toBeNull()
})

it('saves a Chapter 6 panic reframe coping line as a support card', async () => {
  render(<PanicReframe />)
  click('胸闷气短')
  expect(screen.getByText('胸口发紧、感觉吸不进足够的气')).toBeTruthy()
  click('把这句安抚存为支持卡')
  await screen.findByText('已存入我的支持卡')
  const cards = await db.copingCards.toArray()
  expect(cards.some(c => c.sourceId === 'panic-breath')).toBe(true)
})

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
  click('我注意到……')
  click('再退一步')
  click('再退一步')
  expect((await db.worries.get(worry.id))?.status).toBe('parked')
  click('保存并暂时搁置担忧')
  await screen.findByText('回到向前')
  expect((await getEvidence()).reflections[0].kind).toBe('notice')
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

it('restores profiles, actions and direction from backup, rejects invalid records and removes linked daily text on deletion', async () => {
  await db.settings.update('app', { anxietyProfiles: ['panic', 'social'] })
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
  expect((await db.settings.get('app'))?.anxietyProfiles).toEqual(['panic', 'social'])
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

it('lets users move seamlessly from unified thought entry into defusion and cloud modes', async () => {
  render(<Explore mode="thought" data={EMPTY_EVIDENCE} seed="我会出丑" close={vi.fn()} />)
  click('拉开距离')
  expect(screen.getByText('再退一步')).toBeTruthy()
  click('念头如云')
  click('保存到回望')
  await screen.findByText('回到向前')
  expect((await getEvidence()).reflections[0]).toMatchObject({ kind: 'cloud', text: '我会出丑' })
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
  fireEvent.click(screen.getByRole('button', { name: '放松' }))
  expect(container.querySelectorAll('details')).toHaveLength(5)
  expect(screen.queryByText(worry.text)).toBeNull()
})

it('tailors ERP safety examples, Exposure templates, Worry triage, and Explore Socratic prompts by anxiety profile', async () => {
  // 1. OCD safety behavior examples & urge-surfing delay
  render(<SafetyBehaviorSection items={[]} profiles={['ocd']} />)
  expect(screen.getByText(/反复回头检查门锁/)).toBeTruthy()
  click('出门前反复回头检查门锁、电源或燃气')
  await waitFor(async () => expect(await db.safetyBehaviors.count()).toBe(1))
  cleanup()

  // 2. Social exposure templates prioritize social ladders and hide somatic planning by default
  render(<ExposureSection ladders={[]} behaviors={[]} trials={[]} profiles={['social']} onHome={vi.fn()} />)
  expect(screen.getByText('会议与当众发言阶梯')).toBeTruthy()
  expect(screen.queryByText('躯体感觉 · 专业陪同规划')).toBeNull()
  cleanup()

  // 3. WorryBox leads directly with waiting worry triage and removes dead daily-pin action
  await db.worries.add(worry)
  const explore = vi.fn()
  render(<WorryBox items={[worry]} settings={DEFAULT_SETTINGS} explore={explore} />)
  expect(screen.getByText(`「${worry.text}」`)).toBeTruthy()
  click('可以采取行动')
  fill('列三点提纲')
  click('记下这一步')
  await waitFor(async () => expect((await db.worries.get(worry.id))?.status).toBe('actionable'))
  expect(screen.queryByText('留给今天')).toBeNull()
  cleanup()

  // 4. Explore renders profile-specific Socratic prompts for social anxiety & non-debating note for OCD
  render(<Explore mode="thought" profiles={['social']} data={EMPTY_EVIDENCE} seed="大家都会觉得我很蠢" close={vi.fn()} />)
  click('换个角度看看')
  expect(screen.getByText(/别人真的在紧盯着我的每一个细节/)).toBeTruthy()
  cleanup()

  render(<Explore mode="accept" profiles={['ocd']} data={EMPTY_EVIDENCE} seed="门没锁好" close={vi.fn()} />)
  expect(screen.getByText(/大脑的随机杂音/)).toBeTruthy()
})
