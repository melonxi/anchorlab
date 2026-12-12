import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { COMMON_SAFETY_BEHAVIORS } from '../../domain/catalogs'
import type { SafetyBehaviorItem } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Card, Feedback, Field, clock, inputClass, useAction, useElapsed } from '../../ui/primitives'

export function SafetyBehaviorSection({ items }: { items: SafetyBehaviorItem[] }) {
  const [text, setText] = useState('')
  const [delay, setDelay] = useState(15)
  const action = useAction()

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
    }
  }

  return (
    <>
      <Card className="space-y-3">
        <p className="text-sm text-muted">选择已经确认过、仍想反复检查的日常小事。保留必要的安全检查和医疗照护。</p>
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault()
            void add(text)
          }}
        >
          <Field label="想减少的重复行为" value={text} onChange={setText} maxLength={250} />
          <label className="flex items-center gap-3 text-sm">
            延后（分钟）
            <input
              className={`${inputClass} ml-auto max-w-24`}
              type="number"
              min={1}
              max={60}
              step={1}
              value={delay}
              onChange={e => setDelay(e.target.valueAsNumber || 0)}
            />
          </label>
          <Button type="submit" className="w-full" disabled={!text.trim() || delay < 1 || delay > 60 || action.busy}>
            添加到清单
          </Button>
        </form>

        <details className="pt-1">
          <summary className="text-xs font-semibold text-muted">查看例子</summary>
          <div className="mt-2 grid gap-1.5">
            {COMMON_SAFETY_BEHAVIORS.map(x => (
              <Button
                key={x}
                variant="secondary"
                disabled={action.busy || items.some(i => i.text === x) || delay < 1 || delay > 60}
                onClick={() => void add(x)}
              >
                {x}
              </Button>
            ))}
          </div>
        </details>
        <Feedback message={action.error} />
      </Card>

      {items.map(item => (
        <SafetyCard key={item.id} item={item} />
      ))}
    </>
  )
}

function SafetyCard({ item }: { item: SafetyBehaviorItem }) {
  const [start, setStart] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const elapsed = useElapsed(start)
  const left = Math.max(0, item.delayMin * 60 - Math.floor(elapsed))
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
      setMessage('已记录 +1')
    }
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="break-words text-sm font-semibold">{item.text}</h3>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded-lg bg-sage-light px-2 py-0.5 text-xs font-semibold text-sage">
            {item.resistedCount} 次
          </span>
          <button
            type="button"
            aria-label="删除安全行为"
            onClick={() => setConfirmDelete(v => !v)}
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-earth-light hover:text-[#8b572a]"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {confirmDelete && (
        <div className="flex items-center justify-between rounded-xl bg-earth-light px-3 py-2 text-xs">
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
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setStart(Date.now())
              setMessage('')
            }}
          >
            延后 {item.delayMin} 分钟
          </Button>
          <Button variant="ghost" disabled={action.busy} onClick={() => void record()}>
            刚忍住 +1
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="tabular text-xl font-semibold text-sage">{left ? clock(left) : '时间到了'}</p>
          <div className="flex gap-2">
            <Button disabled={action.busy} onClick={() => void record()}>
              记下这次
            </Button>
            <Button variant="ghost" onClick={() => setStart(null)}>
              停止
            </Button>
          </div>
        </div>
      )}
      <Feedback message={action.error || message} />
    </Card>
  )
}
