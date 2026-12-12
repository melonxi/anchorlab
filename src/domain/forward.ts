import type { EvidenceData, InnerVoiceId } from './types'

export interface Direction {
  id: string
  createdAt: number
  value: string
  title: string
  goal: string
  firstStep: string
  hidden: boolean
}

export interface Choice {
  source: 'custom' | 'goal' | 'worry' | 'ladder' | 'idea'
  text: string
  worryId?: string
  ladderId?: string
  stepId?: string
  direction?: string
  directionId?: string
}

export interface DailyStep extends Choice {
  id: string
  createdAt: number
  state: 'chosen' | 'rest' | 'done'
  skipped: string[]
  resultId?: string
}

export const cycleLabels = [
  '发生了什么',
  '脑海中的想法',
  '身体和情绪的反应',
  '我做了什么',
  '当时的影响',
  '长远的影响',
] as const
export const kinds = {
  action: '我的一小步',
  quick: '内心对话',
  notice: '我注意到',
  cloud: '念头如云',
  body: '感受身体',
  cycle: '我的焦虑循环',
}
export interface Reflection {
  id: string
  createdAt: number
  kind: keyof typeof kinds
  text: string
  response: string
  worryId?: string
  direction?: string
  directionId?: string
  innerVoice?: InnerVoiceId
  cycle?: string[]
}

const ideas = [
  '留意今天一件让自己感到自在的小事',
  '给正在努力的自己写一句话',
  '静听身边的声音一分钟',
  '想一想，今天有什么事情可以允许自己做得不完美',
  '为喜欢的事留出五分钟',
  '留意一下此刻双脚接触地面的感觉',
  '写下一件最近愿意再试一次的事',
]
export function choiceKey(c: Choice) {
  return [c.source, c.stepId ?? c.worryId ?? c.directionId ?? ideas.indexOf(c.text)].join('/')
}

export function suggestions(data: EvidenceData, day: string): Choice[] {
  const dir = data.directions[0]
  const choices: Choice[] = []
  const history = data.dailySteps.filter(d => d.id < day).sort((a, b) => b.id.localeCompare(a.id))
  const recent = history.find(d => d.source === 'ladder')
  if (recent?.state === 'chosen') {
    const ladder = data.exposureLadders.find(l => l.id === recent.ladderId && !l.guided)
    const step = ladder?.steps.find(s => s.id === recent.stepId)
    if (
      ladder &&
      step &&
      !(dir?.hidden && ladder.directionId === dir.id) &&
      !data.exposureTrials.some(t => t.stepId === step.id && t.createdAt >= recent.createdAt)
    ) {
      const related = dir && ladder.directionId === dir.id ? dir : undefined
      choices.push({
        source: 'ladder',
        text: step.text,
        ladderId: ladder.id,
        stepId: step.id,
        directionId: related?.id,
        direction: related?.title,
      })
    }
  }
  for (const item of data.worries
    .filter(w => w.status === 'actionable' && w.nextStep)
    .sort((a, b) => b.createdAt - a.createdAt)) {
    choices.push({ source: 'worry', text: item.nextStep!, worryId: item.id })
  }
  if (
    dir &&
    !dir.hidden &&
    dir.firstStep &&
    !data.reflections.some(r => r.kind === 'action' && r.directionId === dir.id && r.text === dir.firstStep)
  ) {
    choices.push({ source: 'goal', text: dir.firstStep, direction: dir.title, directionId: dir.id })
  }
  const index = Math.floor(Date.parse(day) / 86400000) % ideas.length
  for (let i = 0; i < ideas.length; i++) choices.push({ source: 'idea', text: ideas[(index + i) % ideas.length] })
  return choices
}

export function choose(day: string, c: Choice, skipped: string[] = []): DailyStep {
  return { ...c, id: day, createdAt: Date.now(), skipped, state: 'chosen' }
}

export function available(step: Choice, data: EvidenceData) {
  if (data.directions.some(d => d.hidden && d.id === step.directionId)) return false
  if (step.source === 'ladder')
    return data.exposureLadders.some(
      l => l.id === step.ladderId && !l.guided && l.steps.some(s => s.id === step.stepId),
    )
  if (step.source === 'worry') return data.worries.some(w => w.id === step.worryId && w.status === 'actionable')
  if (step.source === 'goal')
    return data.directions.some(d => !d.hidden && d.id === step.directionId && d.firstStep === step.text)
  return true
}
