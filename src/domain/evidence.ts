import { cycleLabels, kinds } from './forward'
import { COGNITIVE_DISTORTIONS, INNER_VOICES, PMR_SEQUENCE } from './catalogs'
import { OUTCOME_LABEL, type BaselineSession, type EvidenceData } from './types'

function countsAsPractice(x: BaselineSession) {
  return x.pmr?.status !== 'attempt'
}

function baselineLabel(x: BaselineSession) {
  if (x.type === 'grounding') return '感官着陆 · 留意了 ' + x.sensesNoticed + ' 种感官'
  if (x.type !== 'pmr') return '完成一次日常放松'
  const p = x.pmr
  const parts = [p ? (p.mode === 'active' ? '主动收放' : '被动放松') : '渐进式肌肉放松']
  if (p) {
    if (p.region) parts.push('单练' + PMR_SEQUENCE.find(r => r.id === p.region)?.region)
    if (p.status === 'attempt') parts.push('尝试记录')
    else
      parts.push('完成 ' + p.completed.length + (p.region ? ' 组' : p.mode === 'active' ? ' / 16 组' : ' / 12 组'))
  }
  parts.push(Math.floor(x.durationSec / 60) + ' 分 ' + (x.durationSec % 60) + ' 秒')
  if (x.preTension !== undefined && x.postTension !== undefined)
    parts.push('紧绷度 ' + x.preTension + ' → ' + x.postTension)
  return parts.join(' · ')
}

export const EMPTY_EVIDENCE: EvidenceData = {
  directions: [],
  dailySteps: [],
  reflections: [],
  waveSessions: [],
  worries: [],
  thoughtRecords: [],
  exposureLadders: [],
  exposureTrials: [],
  safetyBehaviors: [],
  baselineSessions: [],
  dailyCheckins: [],
}

export const average = (values: readonly number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null

export const formatNumber = (n: number | null, digits = 1) =>
  n === null ? '—' : Number(n.toFixed(digits)).toString()

export const formatDate = (n: number) => new Date(n).toLocaleDateString('zh-CN')

export function todayKey(now = new Date()) {
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function startOfWeekMs(now = Date.now()) {
  const d = new Date(now)
  const day = d.getDay() // 0 = Sun
  const diffToMonday = day === 0 ? 6 : day - 1
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - diffToMonday)
  return d.getTime()
}

export interface Milestone {
  id: string
  date: number
  text: string
  type: string
  group: string
  fields: (string | undefined)[][]
  direction?: string
  reflection?: boolean
  cycleId?: string
}

export function buildTimeline(data: EvidenceData): Milestone[] {
  const worries = new Map(data.worries.map(w => [w.id, w.text]))
  function source(id: string | undefined, text: string) {
    const original = id ? worries.get(id) : undefined
    if (!original) return []
    return original === text ? [['来源', '担忧时间']] : [['原来的担忧', original]]
  }

  const linkedWorries = new Set([...data.reflections, ...data.thoughtRecords].map(r => r.worryId))
  return [
    ...data.waveSessions.map(x => ({
      id: `wave-${x.id}`,
      date: x.createdAt,
      text: '呼吸练习',
      type: '放松',
      group: '放松',
      fields: [
        ['练习时长', `${Math.floor(x.durationSec / 60)} 分 ${x.durationSec % 60} 秒`],
        ['当时的预测', x.prediction],
        ['观察结果', x.outcomeResult ? OUTCOME_LABEL[x.outcomeResult] : undefined],
      ],
    })),
    ...data.baselineSessions.map(x => ({
      id: `base-${x.id}`,
      date: x.createdAt,
      text:
        x.type === 'pmr'
          ? '肌肉放松'
          : x.type === 'grounding'
            ? '感官着陆'
            : x.type === 'breathing'
              ? '呼吸练习'
              : '正念练习',
      fields: [['练习记录', baselineLabel(x)]],
      type: '放松',
      group: '放松',
    })),
    ...data.safetyBehaviors
      .filter(x => x.resistedCount > 0)
      .map(x => ({
        id: `safety-${x.id}`,
        date: x.lastResistedAt ?? x.createdAt,
        text: `延后安全行为：${x.text}`,
        type: '觉察',
        group: '行动',
        fields: [['累计延后', x.resistedCount + ' 次']],
      })),
    ...data.worries
      .filter(w => !linkedWorries.has(w.id))
      .map(x => ({
        id: `worry-${x.id}`,
        date: x.processedAt ?? x.createdAt,
        text: {
          parked: '记下一条担忧',
          defused: '暂时搁置一条担忧',
          actionable: '为担忧写下行动计划',
          resolved: '完成一项行动',
        }[x.status],
        type: '担忧',
        group: '担忧',
        fields: [
          ['当时的担忧', x.text],
          ['下一步', x.nextStep],
        ],
      })),
    ...data.reflections.map(r => ({
      id: r.id,
      date: r.createdAt,
      group: r.kind === 'cycle' ? '循环' : r.kind === 'quick' ? '想法' : r.kind === 'action' ? '行动' : '接纳',
      text: kinds[r.kind],
      type: kinds[r.kind],
      direction: r.direction,
      reflection: true,
      cycleId: r.kind === 'cycle' && r.cycle?.[1]?.trim() ? r.id : undefined,
      fields: r.cycle
        ? cycleLabels.map((label, i) => [label, r.cycle?.[i]])
        : [
            ...source(r.worryId, r.text),
            [r.kind === 'action' ? '我尝试了' : r.kind === 'body' ? '我留意到' : '当时的想法', r.text],
            [r.kind === 'action' ? '我的发现' : '给自己的话', r.response],
          ],
    })),
    ...data.exposureTrials.map(t => ({
      id: t.id,
      date: t.createdAt,
      group: '行动',
      text: t.task,
      type: '行动',
      direction: t.direction,
      fields: [
        ['原计划', t.originalTask],
        ['当时的预测', t.prediction],
        ['实际发生的', t.actualOutcome],
        ['我是怎么应对的', t.copingNote],
        ['我学到的', t.takeaway],
      ],
    })),
    ...data.thoughtRecords.map(t => ({
      id: t.id,
      date: t.createdAt,
      group: '想法',
      text: '深入梳理',
      type: '思维',
      fields: [...source(t.worryId, t.thought), ['当时的想法', t.thought], ['新的看法', t.balancedThought]],
    })),
  ].sort((a, b) => b.date - a.date)
}

export function computeEvidenceSummary(data: EvidenceData, now = Date.now()) {
  const outcomes = [...data.waveSessions.filter(w => w.prediction && w.outcomeResult), ...data.exposureTrials].map(
    x => x.outcomeResult,
  )
  const catastropheDidNotHappenCount = outcomes.filter(x => x === 'did_not_happen').length
  const milderCount = outcomes.filter(x => x === 'milder').length
  const happenedCopedCount = outcomes.filter(x => x === 'happened_coped').length
  const known = catastropheDidNotHappenCount + milderCount + happenedCopedCount
  const paired = data.exposureTrials.filter(x => x.outcomeResult !== 'unclear')

  // Only compute wave drop from sessions that actually recorded real start/peak AND end levels (never fabricated)
  const ratedWaveDrops = data.waveSessions
    .filter(x => typeof x.peakLevel === 'number' && typeof x.endLevel === 'number')
    .map(x => (x.peakLevel as number) - (x.endLevel as number))

  const topDistortions = COGNITIVE_DISTORTIONS.map(d => ({
    ...d,
    count: data.thoughtRecords.filter(r => r.distortionIds.includes(d.id)).length,
  }))
    .filter(d => d.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)

  const topVoices = INNER_VOICES.map(v => ({
    ...v,
    count: [...data.thoughtRecords, ...data.reflections].filter(r => r.innerVoice === v.id).length,
  }))
    .filter(v => v.count > 0)
    .sort((a, b) => b.count - a.count)

  const weekStart = startOfWeekMs(now)
  const weeklyRelaxationCount =
    data.waveSessions.filter(x => x.createdAt >= weekStart).length +
    data.baselineSessions.filter(x => countsAsPractice(x) && x.createdAt >= weekStart).length
  const weeklyExposureCount = data.exposureTrials.filter(x => x.createdAt >= weekStart).length
  const weeklyThoughtCount = [...data.thoughtRecords, ...data.reflections.filter(r => r.kind === 'quick')].filter(
    x => x.createdAt >= weekStart,
  ).length

  return {
    totalPredictions: outcomes.length,
    catastropheDidNotHappenCount,
    milderCount,
    happenedCopedCount,
    unclearCount: outcomes.length - known,
    avgPredictedProbability: average(data.exposureTrials.map(x => x.predictedProbability)),
    actualCatastropheRate: known ? (100 * happenedCopedCount) / known : null,
    pairedPredictedProbability: average(paired.map(x => x.predictedProbability)),
    pairedOccurrenceRate: paired.length
      ? (100 * paired.filter(x => x.outcomeResult === 'happened_coped').length) / paired.length
      : null,
    pairedCount: paired.length,
    wavesRiddenCount: data.waveSessions.length,
    relaxationCount: data.waveSessions.length + data.baselineSessions.filter(countsAsPractice).length,
    avgWaveDurationMin: average(data.waveSessions.map(x => x.durationSec / 60)),
    avgWaveDrop: average(ratedWaveDrops),
    topDistortions,
    topVoices,
    weeklyRelaxationCount,
    weeklyExposureCount,
    weeklyThoughtCount,
    courageMilestones: buildTimeline(data),
  }
}

export function generateTherapistReportMarkdown(data: EvidenceData, s = computeEvidenceSummary(data)) {
  const dates = [
    data.waveSessions,
    data.worries,
    data.reflections,
    data.thoughtRecords,
    data.exposureLadders,
    data.exposureTrials,
    data.safetyBehaviors,
    data.baselineSessions,
    data.dailyCheckins,
  ]
    .flatMap(entries => entries.map(x => x.createdAt))
    .sort((a, b) => a - b)
  const range = dates.length ? `${formatDate(dates[0])} — ${formatDate(dates[dates.length - 1])}` : '暂无记录'
  const recent = [...data.thoughtRecords].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)
  return (
    [
      '# 澄锚 · CBT 自助练习复盘',
      `记录范围：${range}`,
      '记录来源：个人填写',
      '## 本周练习节奏',
      `- 放松练习（呼吸 / 渐进放松 / 感官着陆）${s.weeklyRelaxationCount} 次 · 暴露练习 ${s.weeklyExposureCount} 次 · 内心对话 ${s.weeklyThoughtCount} 次。`,
      '## 预测与观察结果',
      `- 共记录 ${s.totalPredictions} 条预测：未发生 ${s.catastropheDidNotHappenCount}，比预期轻 ${s.milderCount}，确实发生 ${s.happenedCopedCount}，还不能判断 ${s.unclearCount}。`,
      `- 同一组有明确结果的暴露实验（${s.pairedCount} 次）：平均预测概率 ${formatNumber(s.pairedPredictedProbability)}%；按预期程度发生比例 ${formatNumber(s.pairedOccurrenceRate)}%。`,
      '## 呼吸与放松',
      `- 呼吸练习 ${s.wavesRiddenCount} 次（平均时长 ${formatNumber(s.avgWaveDurationMin)} 分钟）；渐进式肌肉放松 ${data.baselineSessions.filter(x => x.type === 'pmr' && countsAsPractice(x)).length} 次；感官着陆 ${data.baselineSessions.filter(x => x.type === 'grounding').length} 次。练习时长不是症状消退时间。`,
      ...data.baselineSessions
        .filter(x => x.type === 'pmr' || x.type === 'grounding')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5)
        .map(x => '- ' + formatDate(x.createdAt) + ' · ' + baselineLabel(x)),
      '## 暴露阶梯与小步验证',
      ...data.exposureLadders.map(
        x => `- ${x.title}：${x.steps.filter(y => y.completedCount > 0).length}/${x.steps.length} 个步骤曾尝试。`,
      ),
      ...[...data.exposureTrials]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5)
        .map(
          x =>
            `- ${formatDate(x.createdAt)}，${x.task}：原预测「${x.prediction}」（${x.predictedProbability}%）；观察「${x.actualOutcome}」（${OUTCOME_LABEL[x.outcomeResult]}）${x.copingNote ? `；应对「${x.copingNote}」` : ''}${x.retreatCount ? `；中途暂歇 ${x.retreatCount} 次` : ''}；小结「${x.takeaway || '未填写'}」。`,
        ),
      ...(data.reflections.length
        ? [
            '## 最近的行动和想法',
            ...[...data.reflections]
              .sort((a, b) => b.createdAt - a.createdAt)
              .slice(0, 5)
              .map(r => [formatDate(r.createdAt), kinds[r.kind], r.text, r.response].filter(Boolean).join(' · ')),
          ]
        : []),
      '## 思维模式与内在声音',
      `- 常见思维模式：${s.topDistortions.map(x => `${x.name} ${x.count} 次`).join('、') || '暂无'}。`,
      `- 内在声音：${s.topVoices.map(x => `${x.name} ${x.count} 次`).join('、') || '暂无'}。`,
      ...recent.map(
        x =>
          `- ${formatDate(x.createdAt)}：${x.situation}。起初「${x.thought}」${x.beliefBefore == null ? '' : '（相信程度 ' + x.beliefBefore + '%）'}，新的看法「${x.balancedThought}」。${x.beliefAfter == null ? '' : '对原想法的相信程度变为 ' + x.beliefAfter + '%。'}`,
      ),
      '## 安全行为与日常状态',
      ...data.safetyBehaviors.map(x => `- ${x.text}：已主动记录延后 ${x.resistedCount} 次。`),
      `- 日常状态记录 ${data.dailyCheckins.length} 天。`,
    ].join('\n\n') + '\n'
  )
}
