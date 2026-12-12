import { useEffect, useState } from 'react'
import { Feather, Trash2 } from 'lucide-react'
import { COGNITIVE_DISTORTIONS, INNER_VOICES } from '../../domain/catalogs'
import { formatDate } from '../../domain/evidence'
import type { InnerVoiceId, ThoughtRecord } from '../../domain/types'
import { db } from '../../storage/db'
import {
  clearThoughtDraft,
  loadThoughtDraft,
  saveThoughtDraft,
  type DraftScope,
  type StoredThoughtDraft,
  type ThoughtDraftFields,
} from '../../storage/drafts'
import { AnxietySlider, Button, Card, Feedback, Field, ProbabilitySlider, useAction } from '../../ui/primitives'

const empty: ThoughtDraftFields = {
  situation: '',
  thought: '',
  distortionIds: [] as string[],
  innerVoice: undefined as InnerVoiceId | undefined,
  evidenceFor: '',
  evidenceAgainst: '',
  worstCase: '',
  realisticProbability: undefined as number | undefined,
  copingPlan: '',
  balancedThought: '',
}

const TITLES = ['发生了什么？', '冒出了什么想法？', '内在声音与思维模式', '已知事实（选填）', '更平衡的看法']

export function ThoughtRecordFlow({
  records,
  initialThought = '',
  initialVoice,
  worryId,
  cycleId,
  onSwitch,
  onAnother,
}: {
  records: ThoughtRecord[]
  initialThought?: string
  initialVoice?: InnerVoiceId
  worryId?: string
  cycleId?: string
  onSwitch: (thought: string, voice?: InnerVoiceId) => void
  onAnother: () => void
}) {
  const scope: DraftScope = worryId ? `worry:${worryId}` : cycleId ? `cycle:${cycleId}` : 'general'
  const [initial] = useState<ThoughtDraftFields>(() => ({
    ...empty,
    thought: initialThought,
    innerVoice: initialVoice,
    worryId,
  }))
  const [recordId, setRecordId] = useState('')
  const [pendingDraft, setPendingDraft] = useState<StoredThoughtDraft | null>(() => loadThoughtDraft(scope))
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<ThoughtDraftFields>(initial)
  const [saved, setSaved] = useState(false)
  const [savedAsCard, setSavedAsCard] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const action = useAction()

  useEffect(() => {
    if (pendingDraft || saved || draft === initial) return
    saveThoughtDraft(step, draft, scope)
  }, [step, draft, pendingDraft, saved, scope, initial])

  function change<K extends keyof ThoughtDraftFields>(k: K, v: ThoughtDraftFields[K]) {
    setDraft(d => ({ ...d, [k]: v }))
  }

  function resumeDraft() {
    if (!pendingDraft) return
    setStep(pendingDraft.step)
    setDraft({ ...empty, ...pendingDraft.draft })
    setPendingDraft(null)
  }

  function discardDraft() {
    clearThoughtDraft(scope)
    setPendingDraft(null)
    setStep(0)
    setDraft(initial)
  }

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, saved])

  const canAdvance =
    step === 0
      ? !!draft.situation.trim()
      : step === 1
        ? !!draft.thought.trim()
        : step === 4
          ? !!draft.balancedThought.trim()
          : true

  async function save() {
    const id = crypto.randomUUID()
    if (
      await action.run(() =>
        db.transaction('rw', db.thoughtRecords, db.worries, async () => {
          await db.thoughtRecords.add({ ...draft, id, createdAt: Date.now() })
          if (draft.worryId) await db.worries.update(draft.worryId, { status: 'defused', processedAt: Date.now() })
        }),
      )
    ) {
      setRecordId(id)
      clearThoughtDraft(scope)
      setSaved(true)
      setSavedAsCard(false)
    }
  }

  async function saveToCopingCard() {
    if (!draft.balancedThought.trim() || savedAsCard) return
    const ok = await action.run(() =>
      db.copingCards.add({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        sourceId: recordId,
        text: draft.balancedThought.trim(),
      }),
    )
    if (ok) setSavedAsCard(true)
  }

  return (
    <>
      <Card className="space-y-4">
        {!saved && (
          <Button variant="ghost" disabled={action.busy} onClick={() => onSwitch(draft.thought, draft.innerVoice)}>
            换个方式
          </Button>
        )}
        {pendingDraft ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold">上次写到一半（第 {pendingDraft.step + 1} / 5 步）</h2>
              <p className="line-clamp-2 break-words text-xs leading-5 text-muted">
                {pendingDraft.draft.thought.trim() ||
                  pendingDraft.draft.situation.trim() ||
                  '已保留你上次输入的内容'}
              </p>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={resumeDraft}>
                继续上次
              </Button>
              <Button variant="ghost" onClick={discardDraft}>
                丢弃
              </Button>
            </div>
          </div>
        ) : saved ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">已保存思维记录</h2>
            {draft.beliefBefore != null && (
              <p>
                起初相信程度 {draft.beliefBefore}% · 焦虑刻度 {draft.anxietyBefore}
              </p>
            )}
            {draft.beliefAfter != null && (
              <p>
                现在相信程度 {draft.beliefAfter}% · 焦虑刻度 {draft.anxietyAfter}
              </p>
            )}
            <div className="rounded-2xl bg-canvas p-3.5 text-sm leading-6 text-ink">
              「{draft.balancedThought}」
            </div>
            <div className="flex flex-col gap-2">
              <Button
                variant={savedAsCard ? 'secondary' : 'primary'}
                disabled={savedAsCard || action.busy}
                onClick={() => void saveToCopingCard()}
              >
                <Feather size={15} />
                {savedAsCard ? '已存入我的支持卡' : '把这条平衡看法存为支持卡'}
              </Button>
              <Button variant="ghost" onClick={onAnother}>
                写下一条
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-5 gap-1.5" aria-label={`第 ${step + 1} 步，共 5 步`}>
              {TITLES.map((t, i) => (
                <span key={t} className={`h-1.5 rounded-full ${i <= step ? 'bg-sage' : 'bg-line'}`} />
              ))}
            </div>
            <h2 className="text-lg font-semibold">{TITLES[step]}</h2>

            {step >= 2 && (
              <blockquote className="rounded-xl bg-sage-light p-4 text-sm">「{draft.thought}」</blockquote>
            )}
            {step === 4 &&
              [draft.evidenceFor, draft.evidenceAgainst].map(
                (fact, i) =>
                  fact.trim() && (
                    <p key={i} className="text-sm text-muted">
                      {i ? '不支持' : '支持'} · {fact}
                    </p>
                  ),
              )}
            {step === 0 && (
              <Field
                label="客观事件"
                value={draft.situation}
                onChange={v => change('situation', v)}
                placeholder="例如：群里有人问我怎么看。"
                multiline
              />
            )}

            {step === 1 && (
              <>
                <Field
                  label="当时脑海里闪过的话"
                  value={draft.thought}
                  onChange={v => change('thought', v)}
                  multiline
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.beliefBefore != null}
                    onChange={e => {
                      const enabled = e.target.checked
                      setDraft(d => ({
                        ...d,
                        beliefBefore: enabled ? 50 : undefined,
                        anxietyBefore: enabled ? 5 : undefined,
                      }))
                    }}
                  />
                  记录此刻的相信程度和焦虑刻度（选填）
                </label>
                {draft.beliefBefore != null && draft.anxietyBefore != null && (
                  <>
                    <ProbabilitySlider
                      label="相信程度"
                      value={draft.beliefBefore}
                      onChange={v => change('beliefBefore', v)}
                    />
                    <AnxietySlider
                      label="焦虑刻度（0–10）"
                      value={draft.anxietyBefore}
                      onChange={v => change('anxietyBefore', v)}
                    />
                  </>
                )}
              </>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted">哪句话最像你的想法？（可选）</p>
                  <div className="grid grid-cols-2 gap-2">
                    {INNER_VOICES.map(v => {
                      const active = draft.innerVoice === v.id
                      return (
                        <button
                          key={v.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => change('innerVoice', active ? undefined : v.id)}
                          className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                            active
                              ? 'border-sage bg-sage-light text-sage'
                              : 'border-line bg-canvas text-ink hover:bg-sage-light/60'
                          }`}
                        >
                          <span className="block text-sm font-semibold">{v.name}</span>
                          <span className="block text-[11px] text-muted">{v.signature}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted">有没有熟悉的思维模式？（可多选）</p>
                  <div className="flex flex-wrap gap-2">
                    {COGNITIVE_DISTORTIONS.map(d => {
                      const active = draft.distortionIds.includes(d.id)
                      return (
                        <button
                          key={d.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            change(
                              'distortionIds',
                              active
                                ? draft.distortionIds.filter(x => x !== d.id)
                                : [...draft.distortionIds, d.id],
                            )
                          }
                          className={`min-h-10 rounded-xl border px-3 text-sm font-medium transition-colors ${
                            active
                              ? 'border-sage bg-sage text-white'
                              : 'border-line bg-canvas text-ink hover:bg-sage-light'
                          }`}
                        >
                          {d.name}
                        </button>
                      )
                    })}
                  </div>
                  <details className="pt-1 text-xs text-muted">
                    <summary className="w-fit font-medium">查看各模式说明</summary>
                    <ul className="mt-2 space-y-1.5">
                      {COGNITIVE_DISTORTIONS.map(d => (
                        <li key={d.id}>
                          <span className="font-semibold text-ink">{d.name}：</span>
                          {d.summary}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              </div>
            )}

            {step === 3 && (
              <>
                <Field
                  label="支持它的事实"
                  value={draft.evidenceFor}
                  onChange={v => change('evidenceFor', v)}
                  multiline
                />
                <Field
                  label="不支持它的事实"
                  value={draft.evidenceAgainst}
                  onChange={v => change('evidenceAgainst', v)}
                  multiline
                />
                <details className="rounded-xl border border-line p-3">
                  <summary className="text-sm font-medium">最坏情况推演（选填）</summary>
                  <div className="mt-3 space-y-3">
                    <Field label="担心的最坏结果" value={draft.worstCase} onChange={v => change('worstCase', v)} />
                    <label className="block space-y-1.5">
                      <span className="block text-sm font-medium">重新估计的概率（%）</span>
                      <input
                        aria-label="重新估计的概率"
                        className="w-full rounded-xl border border-line p-3 text-sm"
                        type="number"
                        min={0}
                        max={100}
                        value={draft.realisticProbability ?? ''}
                        onChange={e =>
                          change(
                            'realisticProbability',
                            e.target.value === ''
                              ? undefined
                              : Math.min(100, Math.max(0, e.target.valueAsNumber || 0)),
                          )
                        }
                      />
                    </label>
                    <Field
                      label="真发生怎么应对"
                      value={draft.copingPlan}
                      onChange={v => change('copingPlan', v)}
                      multiline
                    />
                  </div>
                </details>
              </>
            )}

            {step === 4 && (
              <>
                <Field
                  label="结合这些事实，你还可以怎么看？"
                  placeholder="例如，我能先说出确定的部分，其他细节稍后再补。"
                  value={draft.balancedThought}
                  onChange={v => change('balancedThought', v)}
                  multiline
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.beliefAfter != null}
                    onChange={e => {
                      const enabled = e.target.checked
                      setDraft(d => ({
                        ...d,
                        beliefAfter: enabled ? 50 : undefined,
                        anxietyAfter: enabled ? 5 : undefined,
                      }))
                    }}
                  />
                  记录现在的相信程度和焦虑刻度（选填）
                </label>
                {draft.beliefAfter != null && draft.anxietyAfter != null && (
                  <>
                    <ProbabilitySlider
                      label="现在相信原想法"
                      value={draft.beliefAfter}
                      onChange={v => change('beliefAfter', v)}
                    />
                    <AnxietySlider
                      label="现在焦虑刻度（0–10）"
                      value={draft.anxietyAfter}
                      onChange={v => change('anxietyAfter', v)}
                    />
                  </>
                )}
              </>
            )}

            <div className="flex items-center gap-2 pt-1">
              {step > 0 && (
                <Button variant="secondary" disabled={action.busy} onClick={() => setStep(s => s - 1)}>
                  上一步
                </Button>
              )}
              <Button
                className="flex-1"
                disabled={!canAdvance || action.busy}
                onClick={() => {
                  if (step === 4) void save()
                  else {
                    setStep(s => s + 1)
                  }
                }}
              >
                {step === 4 ? '保存' : step === 2 || step === 3 ? '继续' : '下一步'}
              </Button>
            </div>
            <Feedback message={action.error} />
          </>
        )}
      </Card>

      {records.length > 0 && (
        <Card className="space-y-2.5">
          <h2 className="text-base font-semibold">最近思维记录</h2>
          {[...records]
            .sort((a, b) => b.createdAt - a.createdAt)
            .slice(0, 8)
            .map(x => {
              const voice = INNER_VOICES.find(v => v.id === x.innerVoice)
              return (
                <details key={x.id} className="space-y-1.5 rounded-xl border border-line p-3 text-sm">
                  <summary className="break-words font-medium">
                    {x.situation}
                    <span className="block text-xs text-muted">
                      {formatDate(x.createdAt)}
                      {x.beliefBefore != null &&
                        x.beliefAfter != null &&
                        ` · ${x.beliefBefore}% → ${x.beliefAfter}%`}
                      {voice ? ` · ${voice.name}` : ''}
                    </span>
                  </summary>
                  <p className="break-words text-xs leading-5 text-muted">原想法：{x.thought}</p>
                  <p className="break-words text-xs leading-5 text-ink">平衡看法：{x.balancedThought}</p>
                  <div className="pt-1">
                    {deletingId === x.id ? (
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          className="min-h-8 px-2 text-xs text-[#8b572a]"
                          disabled={action.busy}
                          onClick={() =>
                            void action
                              .run(() => db.thoughtRecords.delete(x.id))
                              .then(ok => {
                                if (ok) setDeletingId(null)
                              })
                          }
                        >
                          确认删除
                        </Button>
                        <Button
                          variant="ghost"
                          className="min-h-8 px-2 text-xs"
                          onClick={() => setDeletingId(null)}
                        >
                          保留
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingId(x.id)}
                        className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink"
                      >
                        <Trash2 size={13} />
                        删除记录
                      </button>
                    )}
                  </div>
                </details>
              )
            })}
        </Card>
      )}
    </>
  )
}
