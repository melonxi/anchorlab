import { useState } from 'react'
import { ArrowUpRight, Check, Coffee, Dumbbell, Moon } from 'lucide-react'
import {
  computeEvidenceSummary,
  formatDate,
  formatNumber,
  generateTherapistReportMarkdown,
  todayKey,
} from '../../domain/evidence'
import type { AppSettings, DailyBodyCheckin, EvidenceData } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Card, Feedback, ModalSheet, SectionHeader, downloadText, inputClass, useAction } from '../../ui/primitives'

export function EvidenceView({
  data,
  summary: s,
  settings,
}: {
  data: EvidenceData
  summary: ReturnType<typeof computeEvidenceSummary>
  settings: AppSettings
}) {
  const [report, setReport] = useState(false)
  const [copyMessage, setCopyMessage] = useState('')
  const [editingCue, setEditingCue] = useState(false)
  const [cueDraft, setCueDraft] = useState(settings.level4Cue ?? '')
  const action = useAction()
  const reportText = generateTherapistReportMarkdown(data, s)

  const todayId = todayKey()
  const todayCheckin: DailyBodyCheckin = data.dailyCheckins.find(c => c.id === todayId) ?? {
    id: todayId,
    createdAt: Date.now(),
    exercise: false,
    lowCaffeine: false,
    goodSleep: false,
  }

  async function toggleCheckin(field: 'exercise' | 'lowCaffeine' | 'goodSleep') {
    const next: DailyBodyCheckin = {
      ...todayCheckin,
      [field]: !todayCheckin[field],
    }
    await action.run(() => db.dailyCheckins.put(next))
  }

  async function saveLevel4Cue(e: React.FormEvent) {
    e.preventDefault()
    const ok = await action.run(() => db.settings.put({ ...settings, level4Cue: cueDraft.trim() }))
    if (ok) setEditingCue(false)
  }

  const stat = (label: string, n: number | null, unit = '') => (
    <div className="min-w-0 rounded-xl bg-canvas p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular mt-1 text-lg font-semibold">
        {formatNumber(n)}
        <span className="ml-0.5 text-xs text-muted">{n !== null && unit}</span>
      </p>
    </div>
  )

  const bar = (label: string, n: number | null, color: string) => (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-muted">{label}</span>
        <span className="tabular font-semibold">{n === null ? '—' : `${formatNumber(n, 0)}%`}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-canvas">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${n ?? 0}%` }} />
      </div>
    </div>
  )

  const weekRow = (label: string, count: number, note: string, target?: number) => (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular font-semibold text-sage">本周 {count} 次</span>
      </div>
      <p className="text-[11px] text-muted">{note}</p>
      {target !== undefined && (
        <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
          <div
            className="h-full rounded-full bg-sage transition-all"
            style={{ width: `${Math.min(100, Math.round((count / target) * 100))}%` }}
          />
        </div>
      )}
    </div>
  )

  return (
    <>
      <SectionHeader
        title="记录与证据"
        info="这里汇总你在练习中亲自观察到的结果。所有记录仅保存在当前浏览器；比例和次数仅作个人回看，不代表医疗评估。"
      />

      {/* Calibrated Bourne Ch. 4 & Ch. 7 practice cadence (no blanket quota) */}
      <Card className="space-y-3.5">
        <h2 className="text-base font-semibold">本周练习节奏</h2>
        <div className="space-y-3">
          {weekRow('放松练习（呼吸 / 渐进放松）', s.weeklyRelaxationCount, '原书第 4 章：建议每日规律练习', 7)}
          {weekRow('暴露练习', s.weeklyExposureCount, '原书第 7 章：现实情境脱敏建议每周 3–5 次', 4)}
          {weekRow('思维记录', s.weeklyThoughtCount, '遇到反复内耗的想法时按需使用，不设次数要求')}
        </div>
      </Card>

      {/* Bourne Ch. 5 / 15 / 16: Daily physiological baseline check-in */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">今日身体底盘</h2>
          <span className="text-xs text-muted">运动 · 咖啡因 · 睡眠</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['exercise', '运动 20 分', Dumbbell],
              ['lowCaffeine', '少咖啡因', Coffee],
              ['goodSleep', '睡眠尚可', Moon],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = todayCheckin[key]
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                disabled={action.busy}
                onClick={() => void toggleCheckin(key)}
                className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-sage bg-sage-light text-sage'
                    : 'border-line bg-canvas text-muted hover:bg-sage-light/50'
                }`}
              >
                {active ? <Check size={16} /> : <Icon size={16} />}
                {label}
              </button>
            )
          })}
        </div>
      </Card>

      {/* Bourne Ch. 6: Personal Level 4 Anxiety Scale threshold */}
      <Card className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">我的第 4 级信号</h2>
          {!editingCue && (
            <button
              type="button"
              onClick={() => {
                setCueDraft(settings.level4Cue ?? '')
                setEditingCue(true)
              }}
              className="text-xs font-medium text-sage hover:underline"
            >
              {settings.level4Cue ? '修改' : '写下信号'}
            </button>
          )}
        </div>
        {editingCue ? (
          <form className="space-y-2.5" onSubmit={e => void saveLevel4Cue(e)}>
            <input
              autoFocus
              className={inputClass}
              aria-label="我的第 4 级早期信号"
              placeholder="例如：肩膀发紧、心跳加快、开始想搜症状…"
              maxLength={200}
              value={cueDraft}
              onChange={e => setCueDraft(e.target.value)}
            />
            <div className="flex gap-2">
              <Button type="submit" className="min-h-9 px-3 text-xs" disabled={action.busy}>
                保存
              </Button>
              <Button variant="ghost" className="min-h-9 px-3 text-xs" onClick={() => setEditingCue(false)}>
                取消
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-xs leading-5 text-muted">
            {settings.level4Cue
              ? settings.level4Cue
              : '焦虑刻度 0–10 中，第 4 级是早期介入点。写下你刚进入第 4 级时的身体或念头信号，方便提早用呼吸稳住。'}
          </p>
        )}
      </Card>

      <Card className="space-y-4">
        <h2 className="text-base font-semibold">预测 vs 现实</h2>
        <div className="grid grid-cols-2 gap-2">
          {stat('预测记录', s.totalPredictions, '条')}
          {stat('放松练习', s.relaxationCount, '次')}
          {stat('未发生', s.catastropheDidNotHappenCount, '条')}
          {stat('比预期轻', s.milderCount, '条')}
        </div>

        {s.pairedCount > 0 && (
          <div className="space-y-2.5 rounded-xl border border-line p-3">
            <p className="text-xs text-muted">暴露实验对比（{s.pairedCount} 次）</p>
            {bar('平均预测概率', s.pairedPredictedProbability, 'bg-mist')}
            {bar('实际按预期发生', s.pairedOccurrenceRate, 'bg-sage')}
          </div>
        )}
      </Card>

      {(s.topDistortions.length > 0 || s.topVoices.length > 0) && (
        <Card className="space-y-3">
          <h2 className="text-base font-semibold">思维模式与内在声音</h2>
          {s.topVoices.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {s.topVoices.map(v => (
                <span key={v.id} className="rounded-full bg-earth-light px-2.5 py-1 text-xs font-medium text-[#7b5230]">
                  {v.name} · {v.count} 次
                </span>
              ))}
            </div>
          )}
          {s.topDistortions.length > 0 && (
            <div className="space-y-2">
              {s.topDistortions.map(d => (
                <div key={d.id}>
                  <p className="flex justify-between gap-2 text-xs text-muted">
                    <span>{d.name}</span>
                    <span>{d.count} 次</span>
                  </p>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-mist"
                      style={{ width: `${(100 * d.count) / s.topDistortions[0].count}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Card className="space-y-3">
        <h2 className="text-base font-semibold">走过的一小步</h2>
        {s.courageMilestones.length ? (
          <ol className="space-y-2">
            {s.courageMilestones.map(m => (
              <li key={m.id} className="flex items-start gap-2.5 rounded-xl bg-canvas p-3">
                <span className="shrink-0 rounded-md bg-sage-light px-2 py-0.5 text-xs font-semibold text-sage">
                  {m.type}
                </span>
                <div className="min-w-0">
                  <p className="break-words text-sm">{m.text}</p>
                  <p className="mt-0.5 text-xs text-muted">{formatDate(m.date)}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">还没有记录。</p>
        )}
      </Card>

      <Button
        variant="secondary"
        className="w-full"
        onClick={() => {
          setReport(true)
          setCopyMessage('')
        }}
      >
        导出复盘报告
        <ArrowUpRight size={16} />
      </Button>

      {report && (
        <ModalSheet title="复盘报告" onClose={() => setReport(false)}>
          <div className="no-print mb-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => downloadText('澄锚-练习复盘.md', reportText)}>
              下载 Markdown
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                void navigator.clipboard.writeText(reportText).then(
                  () => setCopyMessage('已复制'),
                  () => setCopyMessage('复制失败，请使用下载'),
                )
              }
            >
              复制
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              打印 / PDF
            </Button>
            <Feedback message={copyMessage} />
          </div>
          <pre className="print-report whitespace-pre-wrap break-words rounded-xl bg-canvas p-4 font-sans text-sm leading-6 text-ink">
            {reportText}
          </pre>
        </ModalSheet>
      )}
    </>
  )
}
