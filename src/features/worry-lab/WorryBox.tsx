import { useState } from 'react'
import { Check, Clock, Cloud, Plus, Trash2 } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import type { AppSettings, WorryItem } from '../../domain/types'
import { db } from '../../storage/db'
import { clearThoughtDraft } from '../../storage/drafts'
import { Button, Feedback, Field, clock, inputClass, useAction, useElapsed } from '../../ui/primitives'

export function WorryBox({
  items,
  settings,
  explore,
}: {
  explore: (mode: 'thought' | 'accept', w: WorryItem) => void
  items: WorryItem[]
  settings: AppSettings
}) {
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const [branch, setBranch] = useState<'action' | 'defuse' | null>(null)
  const [step, setStep] = useState('')
  const [timer, setTimer] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const action = useAction()

  const elapsed = useElapsed(timer)
  const remaining = Math.max(0, settings.worryDurationMin * 60 - Math.floor(elapsed))
  const parked = items.filter(x => x.status === 'parked').sort((a, b) => a.createdAt - b.createdAt)
  const current = parked[0]
  const actions = items.filter(x => x.status === 'actionable')

  async function park() {
    if (!text.trim()) return
    const ok = await action.run(() =>
      db.worries.add({ id: crypto.randomUUID(), createdAt: Date.now(), text: text.trim(), status: 'parked' }),
    )
    if (ok) {
      setText('')
      setAdding(false)
      setMessage(`已存入担忧箱 · 约定 ${settings.worryTime}`)
    }
  }

  async function process(dest: 'actionable' | 'defused') {
    if (!current) return
    setDeletingId(null)
    const ok = await action.run(() =>
      db.worries.update(current.id, {
        status: dest,
        nextStep: dest === 'actionable' ? step.trim() : undefined,
        processedAt: Date.now(),
      }),
    )
    if (ok) {
      setBranch(null)
      setStep('')
      setMessage(dest === 'actionable' ? '已记下下一步行动' : '已暂时搁置这条担忧')
    }
  }

  async function removeWorry(id: string) {
    const ok = await action.run(() =>
      db.transaction('rw', db.worries, db.dailySteps, async () => {
        await db.worries.delete(id)
        await db.dailySteps.filter(d => d.worryId === id && d.state !== 'done').delete()
      }),
    )
    if (ok) {
      clearThoughtDraft(`worry:${id}`)
      setDeletingId(null)
      setBranch(null)
      setStep('')
    }
  }

  const showAddForm = !current || adding

  return (
    <section className="f-tool-stack" aria-label="担忧时间">
      <div className="f-tool-intro">
        <p>把零散担忧集中到固定时段处理：能采取行动的拆成一小步，目前不可控的练习放手。</p>
        <small>约定担忧时间：{settings.worryTime}（可在设置中调整）</small>
      </div>

      {current && (
        <article className="f-stationery-card" data-tone="mist">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wider text-mist">
              待处理担忧 · 剩余 {parked.length} 条
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-medium text-ink transition-colors hover:bg-white"
              onClick={() => setTimer(timer === null ? Date.now() : null)}
            >
              <Clock size={13} />
              {timer === null ? `${settings.worryDurationMin} 分钟计时` : remaining ? clock(remaining) : '时间到'}
            </button>
          </div>

          <div className="rounded-2xl bg-white/72 p-4">
            <div className="flex items-start justify-between gap-2">
              <blockquote className="f-serif break-words text-[18px] leading-relaxed text-ink">
                「{current.text}」
              </blockquote>
              {deletingId === current.id ? (
                <div className="flex shrink-0 gap-1">
                  <Button
                    disabled={action.busy}
                    variant="ghost"
                    className="min-h-8 px-2 text-xs text-[#8b572a]"
                    onClick={() => void removeWorry(current.id)}
                  >
                    删除
                  </Button>
                  <Button variant="ghost" className="min-h-8 px-2 text-xs" onClick={() => setDeletingId(null)}>
                    取消
                  </Button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="删除这条担忧"
                  onClick={() => setDeletingId(current.id)}
                  className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-[#8b572a]"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {!branch ? (
            <div className="space-y-2.5">
              <p className="text-xs font-medium text-muted">这件事现在能通过实际行动推进吗？</p>
              <div className="f-branch-grid">
                <button type="button" className="f-branch" onClick={() => setBranch('action')}>
                  <div>
                    <strong>可以采取行动</strong>
                    <small>写下一个 24 小时内能做的小步</small>
                  </div>
                </button>
                <button type="button" className="f-branch" data-tone="mist" onClick={() => setBranch('defuse')}>
                  <div>
                    <strong>目前不可控</strong>
                    <small>只是「万一」，先练习放手</small>
                  </div>
                </button>
              </div>
              <div className="f-quiet-links">
                <button type="button" onClick={() => explore('thought', current)}>
                  带去理一理念头 · 核对事实与概率
                </button>
              </div>
            </div>
          ) : branch === 'action' ? (
            <div className="space-y-3">
              <Field
                label="24 小时内最小的一步"
                value={step}
                onChange={setStep}
                placeholder="例如：今天下午列 3 条提纲，或发一条确认消息"
              />
              <div className="flex gap-2">
                <Button className="flex-1" disabled={!step.trim() || action.busy} onClick={() => void process('actionable')}>
                  记下这一步
                </Button>
                <Button variant="ghost" onClick={() => setBranch(null)}>
                  返回
                </Button>
              </div>
            </div>
          ) : (
            <MotionConfig reducedMotion="user">
              <motion.div initial={{ opacity: 0.6, y: 4 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-2xl bg-white/75 p-3.5 text-sm leading-6 text-ink">
                  <Cloud size={18} className="mt-1 shrink-0 text-mist" />
                  <p>既然现在无法通过行动解决，继续推演只会加重疲惫。你可以把它轻轻放下，或做一次接纳练习。</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button className="flex-1" disabled={action.busy} onClick={() => void process('defused')}>
                    暂时搁置
                  </Button>
                  <Button variant="secondary" onClick={() => explore('accept', current)}>
                    做接纳练习
                  </Button>
                  <Button variant="ghost" onClick={() => setBranch(null)}>
                    返回
                  </Button>
                </div>
              </motion.div>
            </MotionConfig>
          )}

          <Feedback message={action.error || message} />
        </article>
      )}

      {showAddForm ? (
        <div className="f-paper-panel space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="f-serif text-lg font-medium text-ink">
              {current ? '再寄存一条担忧' : '哪件事正让你挂心？'}
            </h2>
            {current && (
              <button type="button" className="text-xs text-muted hover:text-ink" onClick={() => setAdding(false)}>
                收起
              </button>
            )}
          </div>
          <form
            className="space-y-3"
            onSubmit={e => {
              e.preventDefault()
              void park()
            }}
          >
            <textarea
              rows={3}
              aria-label="写一句担忧"
              className={inputClass}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="我在担心……先写在这里，不必现在把所有事想完"
              maxLength={600}
            />
            <Button type="submit" className="w-full" disabled={action.busy || !text.trim()}>
              存入担忧箱
            </Button>
          </form>
          {!current && <Feedback message={action.error || message} />}
        </div>
      ) : (
        <Button variant="secondary" className="w-full" onClick={() => setAdding(true)}>
          <Plus size={16} />
          再寄存一条担忧
        </Button>
      )}

      {actions.length > 0 && (
        <div className="f-paper-panel space-y-3">
          <h2 className="f-serif text-lg font-medium text-ink">待做的小行动</h2>
          {actions.map(item => (
            <div key={item.id} className="flex items-start justify-between gap-2 rounded-2xl bg-white/75 p-3.5">
              <div className="min-w-0 break-words">
                <p className="text-sm font-medium text-ink">{item.nextStep}</p>
                <p className="mt-0.5 text-xs text-muted">{item.text}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  className="min-h-9 px-2.5 text-xs"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(() =>
                      db.worries.update(item.id, { status: 'resolved', processedAt: Date.now() }),
                    )
                  }
                >
                  <Check size={15} />
                  完成
                </Button>
                {deletingId === item.id ? (
                  <Button
                    variant="ghost"
                    className="min-h-9 px-2 text-xs text-[#8b572a]"
                    disabled={action.busy}
                    onClick={() => void removeWorry(item.id)}
                  >
                    确认
                  </Button>
                ) : (
                  <button
                    type="button"
                    aria-label="删除行动"
                    onClick={() => setDeletingId(item.id)}
                    className="grid size-8 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-[#8b572a]"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <details className="f-paper-panel">
        <summary className="text-sm font-medium text-ink">担忧历史（{items.length}）</summary>
        {!items.length && <p className="pt-3 text-sm text-muted">还没有寄存过担忧。</p>}
        {[...items]
          .sort((a, b) => b.createdAt - a.createdAt)
          .map(item => (
            <div key={item.id} className="mt-3 border-t border-black/5 pt-3 break-words">
              <small className="text-xs text-muted">
                {new Date(item.createdAt).toLocaleDateString('zh-CN')} ·{' '}
                {
                  { parked: '待处理', actionable: '已有行动', defused: '已搁置', resolved: '已完成' }[
                    item.status
                  ]
                }
              </small>
              <p className="mt-1 text-sm text-ink">{item.text}</p>
              {item.nextStep && <small className="mt-0.5 block text-xs text-sage">下一步：{item.nextStep}</small>}
              {item.status === 'defused' && (
                <Button
                  variant="ghost"
                  className="mt-1 min-h-8 px-2 text-xs"
                  onClick={() =>
                    void action.run(() => db.worries.update(item.id, { status: 'parked', processedAt: undefined }))
                  }
                >
                  重新放回待处理
                </Button>
              )}
            </div>
          ))}
      </details>
    </section>
  )
}
