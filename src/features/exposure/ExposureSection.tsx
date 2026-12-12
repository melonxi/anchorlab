import { PocketNote } from '../anchor/CopingCards'
import type { AnxietyProfileId } from '../../domain/anxietyProfile'
import type { DailyStep, Direction } from '../../domain/forward'
import { todayKey } from '../../domain/evidence'
import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowUpRight, Feather, PauseCircle, Pencil, Plus, RotateCcw, Trash2, Wind } from 'lucide-react'
import { breathingCycle } from '../../domain/breathing'
import { EXPOSURE_TEMPLATES } from '../../domain/catalogs'
import { formatDate } from '../../domain/evidence'
import {
  normalizeAnxiety10,
  OUTCOME_LABEL,
  type CopingCard,
  type ExposureLadder,
  type ExposureStep,
  type ExposureTrial,
  type OutcomeResult,
  type SafetyBehaviorItem,
} from '../../domain/types'
import { db } from '../../storage/db'
import { useAppStore } from '../../store/useAppStore'
import {
  AnxietySlider,
  Button,
  Card,
  Feedback,
  Field,
  ModalSheet,
  OutcomePicker,
  ProbabilitySlider,
  TapScale,
  clock,
  inputClass,
  useAction,
  useElapsed,
} from '../../ui/primitives'

type Target = { ladder?: ExposureLadder; step?: ExposureStep }
const row = (text: string, targetSuds: number): ExposureStep => ({
  id: crypto.randomUUID(),
  text,
  targetSuds: normalizeAnxiety10(targetSuds),
  completedCount: 0,
})

async function editSteps(id: string, update: (steps: ExposureStep[]) => ExposureStep[]) {
  await db.transaction('rw', db.exposureLadders, async () => {
    const ladder = await db.exposureLadders.get(id)
    if (!ladder) throw new Error('阶梯已删除')
    await db.exposureLadders.update(id, { steps: update(ladder.steps) })
  })
}

async function removeTrial(trial: ExposureTrial) {
  await db.transaction('rw', db.exposureTrials, db.exposureLadders, db.dailySteps, async () => {
    if (!(await db.exposureTrials.get(trial.id))) return
    await db.exposureTrials.delete(trial.id)
    await db.dailySteps.filter(step => step.resultId === trial.id).delete()
    if (!trial.ladderId || !trial.stepId) return
    const ladder = await db.exposureLadders.get(trial.ladderId)
    if (ladder)
      await db.exposureLadders.update(ladder.id, {
        steps: ladder.steps.map(step =>
          step.id === trial.stepId ? { ...step, completedCount: Math.max(0, step.completedCount - 1) } : step,
        ),
      })
  })
}

export function ExposureSection({
  ladders,
  behaviors,
  trials,
  daily,
  direction,
  profiles,
  onHome,
}: {
  daily?: DailyStep
  direction?: Direction
  profiles?: AnxietyProfileId[]
  onPin?: (ladder: ExposureLadder, step: ExposureStep) => Promise<void>
  onHome: () => void
  ladders: ExposureLadder[]
  behaviors: SafetyBehaviorItem[]
  trials: ExposureTrial[]
}) {
  const [target, setTarget] = useState<Target | null>(() => {
    const ladder = ladders.find(l => l.id === daily?.ladderId && !l.guided)
    const step = ladder?.steps.find(s => s.id === daily?.stepId)
    return ladder && step ? { ladder, step } : null
  })
  const [title, setTitle] = useState('')
  const [custom, setCustom] = useState(false)
  const [showAllTemplates, setShowAllTemplates] = useState(false)
  const [deletingTrial, setDeletingTrial] = useState<string | null>(null)
  const action = useAction()
  const setImmersive = useAppStore(s => s.setImmersive)
  const copingCards = useLiveQuery(() => db.copingCards.orderBy('createdAt').reverse().toArray(), []) ?? []

  const matchedTemplates =
    profiles && profiles.length > 0
      ? EXPOSURE_TEMPLATES.filter(t => t.profiles.some(p => profiles.includes(p)))
      : EXPOSURE_TEMPLATES
  const visibleTemplates = showAllTemplates || !matchedTemplates.length ? EXPOSURE_TEMPLATES : matchedTemplates

  async function create(name: string, steps: ExposureStep[], guided = false) {
    if (
      await action.run(() =>
        db.exposureLadders.add({ id: crypto.randomUUID(), createdAt: Date.now(), title: name, steps, guided }),
      )
    ) {
      setTitle('')
      setCustom(false)
    }
  }

  if (target) {
    return (
      <TrialRunner
        key={target.step?.id ?? 'experiment'}
        target={target}
        direction={direction?.id === target.ladder?.directionId ? direction : undefined}
        daily={daily}
        behaviors={behaviors}
        copingCards={copingCards}
        onBack={() => {
          setImmersive(false)
          if (daily) onHome()
          else setTarget(null)
        }}
      />
    )
  }

  return (
    <section className="f-tool-stack" aria-label="勇气阶梯">
      <div className="f-tool-intro">
        <p>把害怕的场景拆成从易到难的台阶，从 2–4 级温和起步。若中途太吃力，允许先暂停稳住再回来。</p>
      </div>

      <div className="f-paper-panel space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button className="flex-1" onClick={() => setCustom(c => !c)}>
            <Plus size={16} />
            新建勇气阶梯
          </Button>
          <Button variant="secondary" onClick={() => setTarget({})}>
            单次验证预测
          </Button>
        </div>

        {custom && (
          <form
            className="space-y-3 pt-1"
            onSubmit={e => {
              e.preventDefault()
              if (title.trim()) void create(title.trim(), [])
            }}
          >
            <Field label="阶梯名称" placeholder="例如：小组发言、独自坐地铁" value={title} onChange={setTitle} maxLength={80} />
            <Button type="submit" disabled={!title.trim() || action.busy}>
              创建阶梯
            </Button>
          </form>
        )}

        <details className="pt-1" open={ladders.length === 0}>
          <summary className="text-xs font-semibold text-muted">
            {profiles?.length && !showAllTemplates ? '适合你的参考阶梯' : '从示例阶梯开始'}
          </summary>
          <div className="f-example-list mt-2.5">
            {visibleTemplates.map(t => {
              const exists = ladders.some(l => l.title === t.title)
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={action.busy || exists}
                  onClick={() =>
                    void create(
                      t.title,
                      t.steps.map(s => row(s.text, s.targetSuds)),
                      t.guided,
                    )
                  }
                >
                  <span>{t.title}</span>
                  <small className="inline-flex items-center gap-1">
                    {exists ? '已添加' : '使用'}
                    {!exists && <ArrowUpRight size={14} />}
                  </small>
                </button>
              )
            })}
          </div>
          {matchedTemplates.length > 0 && matchedTemplates.length < EXPOSURE_TEMPLATES.length && (
            <button
              type="button"
              className="mt-2 text-xs text-sage hover:underline"
              onClick={() => setShowAllTemplates(v => !v)}
            >
              {showAllTemplates ? '只看适合我的示例' : '查看全部示例阶梯'}
            </button>
          )}
        </details>
        <Feedback message={action.error} />
      </div>

      {[...ladders]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(l => (
          <LadderCard
            direction={direction}
            key={l.id}
            ladder={l}
            onTrial={step => setTarget({ ladder: l, step })}
          />
        ))}

      {trials.length > 0 && (
        <div className="f-paper-panel space-y-2.5">
          <h2 className="f-serif text-lg font-medium text-ink">最近练习回顾</h2>
          {[...trials]
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 6)
            .map(t => (
              <details key={t.id} className="space-y-1.5 rounded-2xl bg-white/75 p-3.5 text-sm">
                <summary className="break-words font-medium">
                  {t.task}
                  <span className="block text-xs text-muted">
                    {formatDate(t.createdAt)} · 焦虑 {t.startLevel}→{t.endLevel} · {OUTCOME_LABEL[t.outcomeResult]}
                    {t.retreatCount ? ` · 暂歇 ${t.retreatCount} 次` : ''}
                  </span>
                </summary>
                <p className="text-xs text-muted">
                  原预测：{t.prediction}（{t.predictedProbability}%）
                </p>
                <p className="text-xs text-ink">实际观察：{t.actualOutcome}</p>
                {t.copingNote && <p className="text-xs text-muted">我的应对：{t.copingNote}</p>}
                {t.takeaway && <p className="text-xs text-sage">收获：{t.takeaway}</p>}
                <div className="pt-1">
                  {deletingTrial === t.id ? (
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        className="min-h-8 px-2 text-xs text-[#8b572a]"
                        disabled={action.busy}
                        onClick={() =>
                          void action
                            .run(() => removeTrial(t))
                            .then(ok => {
                              if (ok) setDeletingTrial(null)
                            })
                        }
                      >
                        确认删除
                      </Button>
                      <Button
                        variant="ghost"
                        className="min-h-8 px-2 text-xs"
                        onClick={() => setDeletingTrial(null)}
                      >
                        保留
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeletingTrial(t.id)}
                      className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
                    >
                      <Trash2 size={13} />
                      删除记录
                    </button>
                  )}
                </div>
              </details>
            ))}
        </div>
      )}
    </section>
  )
}

function LadderCard({
  ladder,
  onTrial,
  direction,
}: {
  direction?: Direction
  ladder: ExposureLadder
  onTrial: (step: ExposureStep) => void
}) {
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [level, setLevel] = useState(4)
  const [deletingStep, setDeletingStep] = useState<string | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [newTitle, setNewTitle] = useState(ladder.title)
  const [confirmDeleteLadder, setConfirmDeleteLadder] = useState(false)
  const action = useAction()

  return (
    <article className="f-stationery-card" data-tone="sand">
      <div className="flex items-start justify-between gap-2">
        {renaming ? (
          <form
            className="flex flex-1 items-center gap-2"
            onSubmit={e => {
              e.preventDefault()
              if (newTitle.trim()) {
                void action
                  .run(() => db.exposureLadders.update(ladder.id, { title: newTitle.trim() }))
                  .then(ok => {
                    if (ok) setRenaming(false)
                  })
              }
            }}
          >
            <input
              autoFocus
              className={`${inputClass} py-2`}
              aria-label="修改阶梯名称"
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              maxLength={80}
            />
            <Button type="submit" className="min-h-9 px-3 text-xs" disabled={!newTitle.trim() || action.busy}>
              保存
            </Button>
            <Button variant="ghost" className="min-h-9 px-2 text-xs" onClick={() => setRenaming(false)}>
              取消
            </Button>
          </form>
        ) : (
          <>
            <h3 className="break-words text-base font-semibold">{ladder.title}</h3>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="重命名阶梯"
                onClick={() => {
                  setNewTitle(ladder.title)
                  setRenaming(true)
                  setConfirmDeleteLadder(false)
                }}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-sage-light hover:text-sage"
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                aria-label="删除阶梯"
                onClick={() => setConfirmDeleteLadder(v => !v)}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-earth-light hover:text-[#8b572a]"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </>
        )}
      </div>

      {direction && !ladder.guided && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            disabled={action.busy}
            checked={ladder.directionId === direction.id}
            onChange={() =>
              void action.run(() =>
                db.exposureLadders.update(ladder.id, {
                  directionId: ladder.directionId === direction.id ? undefined : direction.id,
                }),
              )
            }
          />
          关联方向 · {direction.title}
        </label>
      )}
      {confirmDeleteLadder && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-earth-light px-3 py-2 text-xs">
          <span>确认删除「{ladder.title}」？</span>
          <div className="flex gap-1.5">
            <Button
              variant="ghost"
              className="min-h-8 px-2 text-xs text-[#8b572a]"
              disabled={action.busy}
              onClick={() => void action.run(() => db.exposureLadders.delete(ladder.id))}
            >
              删除
            </Button>
            <Button variant="ghost" className="min-h-8 px-2 text-xs" onClick={() => setConfirmDeleteLadder(false)}>
              保留
            </Button>
          </div>
        </div>
      )}

      {ladder.guided && (
        <p className="text-xs leading-5 text-muted">
          此模板用于与专业人员沟通，请勿自行诱发躯体症状；新发不适请先就医。
        </p>
      )}

      {[...ladder.steps]
        .sort((a, b) => normalizeAnxiety10(a.targetSuds) - normalizeAnxiety10(b.targetSuds))
        .map((s, i) => {
          const level10 = normalizeAnxiety10(s.targetSuds)
          return (
            <div key={s.id} className="f-ladder-step">
              <div className="flex items-start gap-2.5">
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                    s.completedCount > 0 ? 'bg-sage text-white' : 'bg-sage-light text-sage'
                  }`}
                >
                  {s.completedCount > 0 ? '✓' : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium text-ink">{s.text}</p>
                  {!ladder.guided && (
                    <p className="mt-0.5 text-xs text-muted">
                      预期紧张 {level10} / 10{s.completedCount > 0 ? ` · 已尝试 ${s.completedCount} 次` : ''}
                    </p>
                  )}
                </div>
              </div>
              {!ladder.guided && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="secondary" className="min-h-9 px-3.5 text-xs" onClick={() => onTrial(s)}>
                    开始尝试
                  </Button>
                  <Button
                    variant="ghost"
                    className="min-h-9 px-2.5 text-xs"
                    disabled={action.busy}
                    onClick={() => {
                      if (deletingStep !== s.id) setDeletingStep(s.id)
                      else
                        void action
                          .run(() => editSteps(ladder.id, steps => steps.filter(x => x.id !== s.id)))
                          .then(ok => {
                            if (ok) setDeletingStep(null)
                          })
                    }}
                  >
                    {deletingStep === s.id ? '确认删除' : '删除'}
                  </Button>
                  {deletingStep === s.id && (
                    <Button variant="ghost" className="min-h-9 px-2.5 text-xs" onClick={() => setDeletingStep(null)}>
                      保留
                    </Button>
                  )}
                </div>
              )}
            </div>
          )
        })}

      {!ladder.guided &&
        (adding ? (
          <form
            className="space-y-3"
            onSubmit={e => {
              e.preventDefault()
              if (text.trim())
                void action
                  .run(() => editSteps(ladder.id, steps => [...steps, row(text.trim(), level)]))
                  .then(ok => {
                    if (ok) {
                      setAdding(false)
                      setText('')
                    }
                  })
            }}
          >
            <Field label="步骤内容" value={text} onChange={setText} maxLength={200} />
            <AnxietySlider label="预期焦虑刻度（0–10）" value={level} onChange={setLevel} />
            <div className="flex gap-2">
              <Button type="submit" disabled={!text.trim() || action.busy}>
                保存
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                取消
              </Button>
            </div>
          </form>
        ) : (
          <Button variant="ghost" onClick={() => setAdding(true)}>
            <Plus size={16} />
            添加步骤
          </Button>
        ))}
      <Feedback message={action.error} />
    </article>
  )
}

function MiniBreathBar() {
  const [origin] = useState(() => Date.now())
  const elapsed = useElapsed(origin)
  const b = breathingCycle(elapsed, 'exhale-46')
  const labels = { inhale: '慢吸', hold: '轻停', exhale: '长呼', rest: '休息', inhale2: '再吸' }
  return (
    <div className="flex items-center justify-between rounded-xl bg-mist-light px-3.5 py-2.5 text-xs text-mist">
      <span className="font-semibold">呼吸引导：{labels[b.phase]}</span>
      <span className="tabular font-semibold">{Math.max(1, Math.ceil(b.remainingInPhaseSec))}s</span>
    </div>
  )
}

function TrialRunner({
  target,
  direction,
  daily,
  behaviors,
  copingCards,
  onBack,
}: {
  target: Target
  direction?: Direction
  daily?: DailyStep
  behaviors: SafetyBehaviorItem[]
  copingCards: CopingCard[]
  onBack: () => void
}) {
  const [stage, setStage] = useState<'pre' | 'during' | 'retreat' | 'post' | 'saved'>('pre')
  const [task, setTask] = useState(target.step?.text ?? '')
  const [smaller, shrink] = useState(false)
  const [revision, revise] = useState('')
  const [prediction, setPrediction] = useState('')
  const [probability, setProbability] = useState(50)
  const [drop, setDrop] = useState('')
  const [initial, setInitial] = useState(target.step ? normalizeAnxiety10(target.step.targetSuds) : 4)
  const [peak, setPeak] = useState(initial)
  // Honest ending score: starts undefined so we never copy peak silently!
  const [end, setEnd] = useState<number | undefined>(undefined)
  const [start, setStart] = useState<number | null>(null)
  const [duration, setDuration] = useState(0)
  const [retreatCount, setRetreatCount] = useState(0)
  const [showCoping, setShowCoping] = useState(false)
  const [copingIdx, setCopingIdx] = useState(0)
  const [showBreath, setShowBreath] = useState(false)
  const [actual, setActual] = useState('')
  const [copingNote, setCopingNote] = useState('')
  const [outcome, setOutcome] = useState<OutcomeResult>()
  const [takeaway, setTakeaway] = useState('')
  const action = useAction()
  const [segmentStart, setSegmentStart] = useState<number | null>(null)
  const [previousSeconds, setPreviousSeconds] = useState(0)
  const elapsed = previousSeconds + useElapsed(segmentStart)
  const setImmersive = useAppStore(s => s.setImmersive)

  useEffect(() => {
    return () => setImmersive(false)
  }, [setImmersive])

  const [exiting, setExiting] = useState(false)

  function review() {
    setExiting(false)
    setDuration(Math.round(elapsed))
    setSegmentStart(null)
    setStage('post')
  }

  async function save() {
    if (start === null || !outcome || end === undefined) return
    const trial: ExposureTrial = {
      id: crypto.randomUUID(),
      createdAt: start,
      kind: target.step ? 'exposure' : 'behavioral_experiment',
      direction: direction?.title,
      directionId: direction?.id,
      ladderId: target.ladder?.id,
      stepId: target.step?.text === task.trim() ? target.step.id : undefined,
      originalTask: target.step && target.step.text !== task.trim() ? target.step.text : undefined,
      task: task.trim(),
      prediction: prediction.trim(),
      predictedProbability: probability,
      safetyBehavior: drop.trim() || undefined,
      durationSec: duration,
      startLevel: initial,
      peakLevel: Math.max(initial, peak, end),
      endLevel: end,
      retreatCount: retreatCount || undefined,
      actualOutcome: actual.trim(),
      copingNote: copingNote.trim() || undefined,
      outcomeResult: outcome,
      takeaway: takeaway.trim(),
    }
    if (
      await action.run(() =>
        db.transaction('rw', [db.exposureTrials, db.exposureLadders, db.dailySteps], async () => {
          const day = await db.dailySteps.get(daily?.id ?? todayKey())
          if (
            day?.state === 'chosen' &&
            day.source === 'ladder' &&
            day.ladderId === trial.ladderId &&
            !!day.stepId &&
            (daily
              ? day.createdAt === daily.createdAt && day.stepId === target.step?.id
              : day.createdAt <= start && day.stepId === trial.stepId)
          ) {
            trial.dayId = day.id
            await db.dailySteps.update(day.id, { state: 'done', text: trial.task, resultId: trial.id })
          }
          await db.exposureTrials.add(trial)
          if (trial.ladderId && trial.stepId) {
            const ladder = await db.exposureLadders.get(trial.ladderId)
            if (ladder) {
              await db.exposureLadders.update(ladder.id, {
                steps: ladder.steps.map(s =>
                  s.id === trial.stepId ? { ...s, completedCount: s.completedCount + 1 } : s,
                ),
              })
            }
          }
        }),
      )
    ) {
      setImmersive(false)
      setStage('saved')
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="break-words text-lg font-semibold">
        {target.step ? task : stage === 'pre' ? '验证一个预测' : task}
      </h2>

      {stage === 'pre' && (
        <>
          {!target.step && <Field label="准备尝试的小行动" value={task} onChange={setTask} maxLength={200} />}
          <Field
            label="预测会发生什么"
            placeholder="例如：对方会明显嘲笑我"
            value={prediction}
            onChange={setPrediction}
            maxLength={500}
          />
          <ProbabilitySlider label="我估计发生的概率" value={probability} onChange={setProbability} />
          <Field label="这次想减少的反复确认或回避（选填）" value={drop} onChange={setDrop} maxLength={250} />
          {behaviors.length > 0 && (
            <select
              className={inputClass}
              aria-label="从重复行为清单选择"
              value=""
              onChange={e => setDrop(e.target.value)}
            >
              <option value="">从重复行为清单选择（选填）</option>
              {behaviors.map(b => (
                <option key={b.id} value={b.text}>
                  {b.text}
                </option>
              ))}
            </select>
          )}
          <AnxietySlider label="出发前焦虑刻度（0–10）" value={initial} onChange={setInitial} />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={!task.trim() || !prediction.trim()}
              onClick={() => {
                const now = Date.now()
                setStart(now)
                setSegmentStart(now)
                setPeak(initial)
                setEnd(undefined)
                setRetreatCount(0)
                setStage('during')
                setImmersive(true)
              }}
            >
              开始练习
            </Button>
            <Button variant="ghost" onClick={onBack}>
              返回
            </Button>
          </div>
        </>
      )}

      {stage === 'during' && (
        <>
          <div className="rounded-2xl bg-sage-light p-5 text-center">
            <span className="tabular text-3xl font-semibold text-sage" aria-label="已用时间">
              {clock(elapsed)}
            </span>
            {retreatCount > 0 && <p className="mt-1 text-xs text-sage">已暂停 {retreatCount} 次</p>}
          </div>

          {/* Bourne Ch. 7 live in-exposure support tools */}
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant={showCoping ? 'primary' : 'secondary'}
              className="px-2 text-xs whitespace-nowrap"
              disabled={!copingCards.length}
              aria-expanded={showCoping}
              onClick={() => setShowCoping(v => !v)}
            >
              <Feather size={14} />
              支持卡
            </Button>
            <Button
              variant={showBreath ? 'primary' : 'secondary'}
              className="px-2 text-xs whitespace-nowrap"
              onClick={() => setShowBreath(v => !v)}
            >
              <Wind size={14} />
              呼吸
            </Button>
            <Button
              variant="secondary"
              className="px-2 text-xs whitespace-nowrap"
              onClick={() => {
                setPreviousSeconds(elapsed)
                setSegmentStart(null)
                setRetreatCount(c => c + 1)
                setStage('retreat')
              }}
            >
              <PauseCircle size={14} />
              暂停
            </Button>
          </div>

          {showBreath && <MiniBreathBar />}

          {showCoping && copingCards.length > 0 && (
            <PocketNote
              cards={copingCards}
              index={copingIdx}
              next={() => setCopingIdx(i => (i + 1) % copingCards.length)}
            />
          )}

          <TapScale label="记录最高焦虑刻度（选填）" value={peak} onChange={n => setPeak(p => Math.max(p, n))} />

          <Button className="w-full" onClick={review}>
            结束并回顾
          </Button>
          <Button variant="ghost" onClick={() => setExiting(true)}>
            直接结束，不保存
          </Button>
        </>
      )}

      {/* Bourne Ch. 7: Step Back & Return (撤退不等于逃避) */}
      {stage === 'retreat' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-earth-light p-4 text-center">
            <p className="text-sm font-semibold text-[#7b5230]">已暂停</p>
            <p className="mt-1 text-xs leading-5 text-[#7b5230]/85">准备好后可以继续，或直接记录这次观察。</p>
          </div>

          <MiniBreathBar />

          {copingCards.length > 0 && (
            <PocketNote
              cards={copingCards}
              index={copingIdx}
              next={() => setCopingIdx(i => (i + 1) % copingCards.length)}
            />
          )}

          <div className="flex flex-col gap-2">
            {smaller ? (
              <div className="space-y-2">
                <Field label="换成更小的尝试" value={revision} onChange={revise} />
                <p className="text-xs text-muted">保留原来的阶梯，重新写下这次的预测和起点。</p>
                <Button
                  disabled={!revision.trim() || revision.trim() === task}
                  onClick={() => {
                    setTask(revision.trim())
                    setPrediction('')
                    setPreviousSeconds(0)
                    setPeak(initial)
                    setStart(null)
                    setStage('pre')
                    setImmersive(false)
                    shrink(false)
                  }}
                >
                  用这一步重新开始
                </Button>
                <Button variant="ghost" onClick={() => shrink(false)}>
                  取消
                </Button>
              </div>
            ) : (
              <Button
                variant="secondary"
                onClick={() => {
                  revise(task)
                  shrink(true)
                }}
              >
                缩小这一步
              </Button>
            )}
            <Button
              className="w-full"
              onClick={() => {
                setSegmentStart(Date.now())
                setStage('during')
              }}
            >
              <RotateCcw size={15} />
              继续练习
            </Button>
            <Button variant="ghost" className="w-full text-muted" onClick={review}>
              结束并复盘
            </Button>
            <Button variant="ghost" onClick={() => setExiting(true)}>
              直接结束，不保存
            </Button>
          </div>
        </div>
      )}

      {stage === 'post' && (
        <>
          <blockquote className="rounded-xl bg-sage-light p-3 text-sm">
            原先的预测 · {prediction}（{probability}%）
          </blockquote>
          <TapScale label="结束时的焦虑刻度（0–10）" value={end} onChange={setEnd} />
          <Field
            label="实际发生了什么"
            placeholder="例如，对方点了点头，接着问了一个问题。"
            value={actual}
            onChange={setActual}
            multiline
          />
          <OutcomePicker value={outcome} onChange={setOutcome} />
          <Field
            label="你是怎么应对的？（选填）"
            placeholder="例如，我看了一眼笔记，接着说完了。"
            value={copingNote}
            onChange={setCopingNote}
            multiline
          />
          <Field label="这次学到了什么（选填）" value={takeaway} onChange={setTakeaway} />
          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={end === undefined || !actual.trim() || !outcome || action.busy}
              onClick={() => void save()}
            >
              保存
            </Button>
            <Button variant="ghost" disabled={action.busy} onClick={() => setExiting(true)}>
              放弃
            </Button>
          </div>
        </>
      )}

      {exiting && (
        <ModalSheet
          title={stage === 'post' ? '放弃这次记录吗？' : '要结束这次尝试吗？'}
          onClose={() => setExiting(false)}
        >
          <div className="space-y-3">
            <p className="text-sm text-muted">直接结束后，这次填写的内容不会保存。</p>
            {stage !== 'post' && (
              <Button className="w-full" onClick={review}>
                结束并记录
              </Button>
            )}
            <Button
              className="w-full"
              variant={stage === 'post' ? 'primary' : 'secondary'}
              onClick={() => setExiting(false)}
            >
              {stage === 'post' ? '继续填写' : stage === 'retreat' ? '回到暂停页' : '继续练习'}
            </Button>
            <Button className="w-full" variant="ghost" onClick={onBack}>
              确认结束，不保存
            </Button>
          </div>
        </ModalSheet>
      )}
      {stage === 'saved' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-sage-light p-4">
            <p className="text-sm font-semibold text-sage">已保存练习</p>
            <p className="mt-1 text-sm text-ink">
              {prediction} → {actual}
            </p>
          </div>
          <Button variant="secondary" className="w-full" onClick={onBack}>
            {daily ? '回到向前' : '返回阶梯列表'}
          </Button>
        </div>
      )}
      <Feedback message={action.error} />
    </Card>
  )
}
