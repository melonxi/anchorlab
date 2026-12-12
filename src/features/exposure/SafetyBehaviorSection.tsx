import { useState } from 'react'
import { Check, Clock, Plus, Trash2 } from 'lucide-react'
import type { AnxietyProfileId } from '../../domain/anxietyProfile'
import { COMMON_SAFETY_BEHAVIORS, SAFETY_BEHAVIORS_BY_PROFILE } from '../../domain/catalogs'
import type { SafetyBehaviorItem } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Feedback, Field, clock, useAction, useElapsed } from '../../ui/primitives'

const DELAY_PRESETS = [3, 5, 10, 15, 30] as const

function examplesFor(profiles?: AnxietyProfileId[]) {
  if (profiles?.includes('ocd')) return SAFETY_BEHAVIORS_BY_PROFILE.ocd
  if (profiles?.includes('worry')) return SAFETY_BEHAVIORS_BY_PROFILE.worry
  return COMMON_SAFETY_BEHAVIORS
}

export function SafetyBehaviorSection({
  items,
  profiles,
}: {
  items: SafetyBehaviorItem[]
  profiles?: AnxietyProfileId[]
}) {
  const [adding, setAdding] = useState(items.length === 0)
  const [text, setText] = useState('')
  const [delay, setDelay] = useState(5)
  const action = useAction()
  const examples = examplesFor(profiles)

  async function add(label: string) {
    if (!label.trim() || delay < 1 || delay > 60) return
    if (
      await action.run(() =>
        db.safetyBehaviors.add({
          id: crypto.randomUUID(),
          createdAt: Date.now(),
          text: label.trim(),
          delayMin: delay,
          resistedCount: 0,
        }),
      )
    ) {
      setText('')
      setAdding(false)
    }
  }

  return (
    <section className="f-tool-stack" aria-label="延迟反复确认">
      <div className="f-tool-intro">
        <p>
          不去立刻确认时，不安通常会先升起，停留片刻后自然回落。挑一件已经确认过的小事，先练习等几分钟。
        </p>
        <small>保留真正必要的安全检查与医疗照护。</small>
      </div>

      {items.map(item => (
        <SafetyCard key={item.id} item={item} />
      ))}

      {adding ? (
        <div className="f-paper-panel space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="f-serif text-lg font-medium text-ink">添加想延迟的确认行为</h2>
            {items.length > 0 && (
              <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => setAdding(false)}>
                收起
              </button>
            )}
          </div>

          <form
            className="space-y-4"
            onSubmit={e => {
              e.preventDefault()
              void add(text)
            }}
          >
            <Field
              label="忍不住想反复做的小事"
              placeholder={examples[0]}
              value={text}
              onChange={setText}
              maxLength={250}
            />

            <div className="space-y-2">
              <span className="block text-sm font-medium text-ink">先尝试延迟多久？</span>
              <div className="f-voice-row" role="group" aria-label="延迟时长">
                {DELAY_PRESETS.map(min => (
                  <button
                    key={min}
                    type="button"
                    className="f-voice-pill"
                    aria-pressed={delay === min}
                    onClick={() => setDelay(min)}
                  >
                    {min} 分钟
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={!text.trim() || action.busy}>
              加入练习清单
            </Button>
          </form>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-muted">常见例子（点击直接加入）</p>
            <div className="f-example-list">
              {examples.map(x => {
                const exists = items.some(i => i.text === x)
                return (
                  <button
                    key={x}
                    type="button"
                    disabled={action.busy || exists}
                    onClick={() => void add(x)}
                  >
                    <span>{x}</span>
                    <small>{exists ? '已在清单' : '+ 加入'}</small>
                  </button>
                )
              })}
            </div>
          </div>
          <Feedback message={action.error} />
        </div>
      ) : (
        <Button variant="secondary" className="w-full" onClick={() => setAdding(true)}>
          <Plus size={16} />
          添加想延迟的确认行为
        </Button>
      )}
    </section>
  )
}

function urgeCue(elapsed: number, totalSec: number) {
  if (elapsed >= totalSec) return '延迟时间到了。你刚刚让大脑亲身体验到：不立刻确认，也能安全度过。'
  const ratio = elapsed / Math.max(1, totalSec)
  if (ratio < 0.35) return '冲动正在上升，这是完全正常的。先不急着去确认，陪这阵不安待一会儿。'
  if (ratio < 0.8) return '你正在练习带着一点点不确定停留。不安不需要被立刻消除，它自己会慢慢变化。'
  return '快到时间了，轻轻留意一下：那股「必须马上去确认」的紧迫感有没有松动一点？'
}

function SafetyCard({ item }: { item: SafetyBehaviorItem }) {
  const [start, setStart] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const elapsed = useElapsed(start)
  const totalSec = item.delayMin * 60
  const left = Math.max(0, totalSec - Math.floor(elapsed))
  const action = useAction()

  async function record() {
    if (
      await action.run(() =>
        db.transaction('rw', db.safetyBehaviors, async () => {
          const current = await db.safetyBehaviors.get(item.id)
          if (current) {
            await db.safetyBehaviors.update(item.id, {
              resistedCount: current.resistedCount + 1,
              lastResistedAt: Date.now(),
            })
          }
        }),
      )
    ) {
      setStart(null)
      setMessage('已记下这次成功延迟')
    }
  }

  return (
    <article className="f-stationery-card" data-tone={start === null ? 'sand' : 'sage'}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="f-serif break-words text-[17px] font-medium leading-relaxed text-ink">{item.text}</h3>
          <p className="mt-1 text-xs text-muted">
            每次先延迟 {item.delayMin} 分钟 · 已做到 {item.resistedCount} 次
          </p>
        </div>
        <button
          type="button"
          aria-label="删除安全行为"
          onClick={() => setConfirmDelete(v => !v)}
          className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-[#8b572a]"
        >
          <Trash2 size={14} />
        </button>
      </div>

      {confirmDelete && (
        <div className="flex items-center justify-between rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs">
          <span>确认删除这条记录？</span>
          <div className="flex gap-1.5">
            <Button
              variant="ghost"
              className="min-h-8 px-2 text-xs text-[#8b572a]"
              disabled={action.busy}
              onClick={() => void action.run(() => db.safetyBehaviors.delete(item.id))}
            >
              删除
            </Button>
            <Button variant="ghost" className="min-h-8 px-2 text-xs" onClick={() => setConfirmDelete(false)}>
              保留
            </Button>
          </div>
        </div>
      )}

      {start === null ? (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            className="flex-1"
            onClick={() => {
              setStart(Date.now())
              setMessage('')
            }}
          >
            <Clock size={15} />
            开始延迟 {item.delayMin} 分钟
          </Button>
          <Button variant="secondary" disabled={action.busy} onClick={() => void record()}>
            <Check size={15} />
            刚忍住 +1
          </Button>
        </div>
      ) : (
        <div className="f-urge-stage">
          <div className="f-urge-timer">
            <span className="f-body-ring" aria-hidden="true" />
            <p className="tabular text-3xl font-semibold tracking-tight text-sage">
              {left ? clock(left) : '时间到了'}
            </p>
          </div>
          <p className="text-center text-sm leading-6 text-ink/85">{urgeCue(elapsed, totalSec)}</p>
          <div className="flex gap-2">
            <Button className="flex-1" disabled={action.busy} onClick={() => void record()}>
              <Check size={15} />
              {left === 0 ? '记下这次延迟' : '冲动松动了，记下这次'}
            </Button>
            <Button variant="ghost" onClick={() => setStart(null)}>
              先停下
            </Button>
          </div>
        </div>
      )}

      <Feedback message={action.error || message} />
    </article>
  )
}
