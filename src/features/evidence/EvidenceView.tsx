import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, Coffee, Dumbbell, Moon } from 'lucide-react'
import {
  computeEvidenceSummary,
  formatNumber,
  generateTherapistReportMarkdown,
  todayKey,
} from '../../domain/evidence'
import type { AppSettings, DailyBodyCheckin, EvidenceData } from '../../domain/types'
import { db } from '../../storage/db'
import { useAppStore } from '../../store/useAppStore'
import { Button, Feedback, ModalSheet, downloadText, inputClass, useAction } from '../../ui/primitives'
import { ReviewMotif } from './ReviewMotif'
import { Stories } from './Stories'
import './review.css'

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
  const go = useAppStore(s => s.go)
  const action = useAction()
  const reportText = report ? generateTherapistReportMarkdown(data, s) : ''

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
    await action.run(() =>
      next.exercise || next.lowCaffeine || next.goodSleep
        ? db.dailyCheckins.put(next)
        : db.dailyCheckins.delete(todayId),
    )
  }

  async function saveLevel4Cue(e: React.FormEvent) {
    e.preventDefault()
    const ok = await action.run(() => db.settings.update('app', { level4Cue: cueDraft.trim() }))
    if (ok) setEditingCue(false)
  }

  const weeklyTotal = s.weeklyRelaxationCount + s.weeklyExposureCount + s.weeklyThoughtCount
  const totalEntries = s.courageMilestones.length
  const betterThanExpected = s.catastropheDidNotHappenCount + s.milderCount
  const totalResisted = data.safetyBehaviors.reduce((sum, item) => sum + item.resistedCount, 0)

  const heroSub =
    betterThanExpected > 0
      ? `在 ${s.totalPredictions} 次担忧预测里，有 ${betterThanExpected} 次没有发生或比预期更轻。`
      : totalResisted > 0
        ? `已经累计延迟了 ${totalResisted} 次反复确认的冲动。`
        : totalEntries > 0
          ? '不需要每天都完美，每一次停下来照看自己都在慢慢累积。'
          : '你在「此刻」的放松、在「向前」写下的念头与尝试，都会安安静静地留在这里。'

  return (
    <section className="review" aria-label="回望">
      <header className="r-head">
        <div>
          <h1>回望</h1>
          <p className="r-head-sub">记录仅保存在这台设备，可在设置中备份</p>
        </div>
        {totalEntries > 0 && (
          <button
            type="button"
            className="r-export-pill"
            onClick={() => {
              setReport(true)
              setCopyMessage('')
            }}
          >
            <span>导出复盘</span>
            <ArrowUpRight size={14} />
          </button>
        )}
      </header>

      <article className="r-hero">
        <div className="r-hero-top">
          <span className="r-eyebrow">
            {totalEntries === 0 ? '刚刚起步' : weeklyTotal > 0 ? '这一周' : '走过的痕迹'}
          </span>
          <h2 className="r-serif">
            {totalEntries === 0
              ? '每一段慢慢变稳的路，都是从一件很小的事开始的。'
              : weeklyTotal > 0
                ? `这一周，你陪自己练习了 ${weeklyTotal} 次。`
                : `至今，已经留存了 ${totalEntries} 段练习与觉察。`}
          </h2>
          <p>{heroSub}</p>
        </div>

        {weeklyTotal > 0 && (
          <div className="r-week-strip">
            <div className="r-week-item">
              <span>呼吸与放松</span>
              <strong className="tabular">
                {s.weeklyRelaxationCount}
                <small>次</small>
              </strong>
            </div>
            <div className="r-week-item">
              <span>阶梯与尝试</span>
              <strong className="tabular">
                {s.weeklyExposureCount}
                <small>次</small>
              </strong>
            </div>
            <div className="r-week-item">
              <span>念头与对话</span>
              <strong className="tabular">
                {s.weeklyThoughtCount}
                <small>次</small>
              </strong>
            </div>
          </div>
        )}

        <ReviewMotif empty={totalEntries === 0} />

        {totalEntries === 0 && (
          <div className="r-hero-cta">
            <Button variant="secondary" className="w-full" onClick={() => go('practice')}>
              去向前看看 <ArrowRight size={15} />
            </Button>
          </div>
        )}
      </article>

      {s.totalPredictions > 0 && (
        <section className="r-card" data-tone="mist" aria-label="预测与现实对比">
          <div className="r-card-head">
            <h2 className="r-serif">大脑的预测，和真正发生的事</h2>
            <small>共 {s.totalPredictions} 次</small>
          </div>

          {s.pairedCount > 0 && (
            <div className="r-compare-box">
              <div className="r-bar-row">
                <div className="r-bar-meta">
                  <span>平均预计会发生（{s.pairedCount} 次实验）</span>
                  <b className="tabular">
                    {s.pairedPredictedProbability === null ? '—' : `${formatNumber(s.pairedPredictedProbability, 0)}%`}
                  </b>
                </div>
                <div className="r-bar-track">
                  <div
                    className="r-bar-fill bg-mist"
                    style={{ width: `${s.pairedPredictedProbability ?? 0}%` }}
                  />
                </div>
              </div>

              <div className="r-bar-row">
                <div className="r-bar-meta">
                  <span>实际按预期发生</span>
                  <b className="tabular">
                    {s.pairedOccurrenceRate === null ? '—' : `${formatNumber(s.pairedOccurrenceRate, 0)}%`}
                  </b>
                </div>
                <div className="r-bar-track">
                  <div
                    className="r-bar-fill bg-sage"
                    style={{ width: `${s.pairedOccurrenceRate ?? 0}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="r-outcome-grid">
            <div className="r-outcome-cell">
              <span>未发生</span>
              <strong className="tabular">{s.catastropheDidNotHappenCount}</strong>
            </div>
            <div className="r-outcome-cell">
              <span>比预期轻</span>
              <strong className="tabular">{s.milderCount}</strong>
            </div>
            <div className="r-outcome-cell">
              <span>如预期发生</span>
              <strong className="tabular">{s.happenedCopedCount}</strong>
            </div>
            <div className="r-outcome-cell">
              <span>还不能判断</span>
              <strong className="tabular">{s.unclearCount}</strong>
            </div>
          </div>
        </section>
      )}

      <Stories rows={s.courageMilestones} hideWhenEmpty />

      {(s.topDistortions.length > 0 || s.topVoices.length > 0) && (
        <section className="r-card" data-tone="sand" aria-label="反复出现的声音与想法">
          <div className="r-card-head">
            <h2 className="r-serif">反复出现的声音与想法</h2>
          </div>

          {s.topVoices.length > 0 && (
            <div className="r-voices">
              {s.topVoices.map(v => (
                <span key={v.id} className="r-voice-chip">
                  {v.name} · {v.count} 次
                </span>
              ))}
            </div>
          )}

          {s.topDistortions.length > 0 && (
            <div className="r-distortions">
              {s.topDistortions.map(d => (
                <div key={d.id} className="r-bar-row">
                  <div className="r-bar-meta">
                    <span>{d.name}</span>
                    <b className="tabular">{d.count} 次</b>
                  </div>
                  <div className="r-bar-track">
                    <div
                      className="r-bar-fill bg-[#a66a35]"
                      style={{ width: `${(100 * d.count) / s.topDistortions[0].count}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="r-card" aria-label="自我观察簿">
        <div className="r-note-section">
          <div className="flex items-center justify-between gap-2">
            <h2 className="r-serif text-[17px] font-medium text-ink">我开始紧张时的早期信号</h2>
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
                aria-label="最早察觉的变化"
                placeholder="例如：肩膀发紧、心跳加快、开始想搜症状…"
                maxLength={200}
                value={cueDraft}
                onChange={e => setCueDraft(e.target.value)}
              />
              <div className="flex gap-2">
                <Button type="submit" className="min-h-9 px-3.5 text-xs" disabled={action.busy}>
                  保存
                </Button>
                <Button variant="ghost" className="min-h-9 px-3 text-xs" onClick={() => setEditingCue(false)}>
                  取消
                </Button>
              </div>
            </form>
          ) : (
            <p className="text-sm leading-6 text-muted">
              {settings.level4Cue ? settings.level4Cue : '留意一下，紧张刚冒头时，身体或念头最先出现哪些变化？'}
            </p>
          )}
        </div>

        <div className="r-note-divider" />

        <details>
          <summary className="text-sm font-medium text-ink">生活背景 · 运动、咖啡因与睡眠</summary>
          <p className="my-3 text-xs leading-5 text-muted">按需随手记一下今天的身体底子，不是打卡任务，方便日后对照波动。</p>
          <div className="r-checkin-grid">
            {(
              [
                ['exercise', '运动 20 分钟', Dumbbell],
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
                  className="r-checkin-btn"
                >
                  {active ? <Check size={16} /> : <Icon size={16} />}
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
          {data.dailyCheckins.length > 0 && (
            <div className="r-checkin-log">
              {data.dailyCheckins
                .slice()
                .sort((a, b) => b.createdAt - a.createdAt)
                .slice(0, 7)
                .map(d => (
                  <p key={d.id}>
                    {d.id} ·{' '}
                    {[d.exercise && '运动 20 分钟', d.lowCaffeine && '少咖啡因', d.goodSleep && '睡眠尚可']
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                ))}
            </div>
          )}
        </details>
      </section>

      {report && (
        <ModalSheet title="复盘报告" onClose={() => setReport(false)}>
          <div className="no-print mb-3 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => downloadText('澄锚-练习复盘.md', reportText)}>
              下载 Markdown
            </Button>
            <Button
              variant="secondary"
              onClick={() =>
                void Promise.resolve()
                  .then(() => navigator.clipboard.writeText(reportText))
                  .then(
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
    </section>
  )
}
