import { clearThoughtDraft } from '../../storage/drafts'
import { useState } from 'react'
import { Check, Cloud, Trash2 } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import type { AppSettings, WorryItem } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Card, Feedback, Field, clock, inputClass, useAction, useElapsed } from '../../ui/primitives'

export function WorryBox({
  items,
  settings,
  explore,
  pin,
}: {
  pin: (item: WorryItem) => Promise<void>
  explore: (mode: 'thought' | 'accept', w: WorryItem) => void
  items: WorryItem[]
  settings: AppSettings
}) {
  const [text, setText] = useState('')
  const [review, setReview] = useState(false)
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
      setMessage(`已寄存到 ${settings.worryTime}`)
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
      setMessage(dest === 'actionable' ? '已记下一步' : '已暂时搁置')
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

  return (
    <>
      {!review && (
        <Card className="space-y-3">
          <form
            className="space-y-3"
            onSubmit={e => {
              e.preventDefault()
              void park()
            }}
          >
            <h2 className="font-semibold">哪件事让你挂心？</h2>
            <textarea
              rows={3}
              aria-label="写一句担忧"
              className={inputClass}
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="我在担心…"
              maxLength={600}
            />
            <Button type="submit" className="w-full" disabled={action.busy || !text.trim()}>
              存入寄存箱
            </Button>
          </form>
          <Feedback message={action.error || message} />
        </Card>
      )}

      <Card className="space-y-4">
        {review && <Feedback message={action.error || message} />}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">担忧时间 · {settings.worryTime}</h2>
          <span className="rounded-lg bg-earth-light px-2.5 py-1 text-xs font-semibold text-[#704f37]">
            {parked.length} 条
          </span>
        </div>

        {!review ? (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              window.scrollTo(0, 0)
              setReview(true)
              setMessage('')
            }}
            disabled={!parked.length}
          >
            {parked.length ? '开始处理' : '暂无待处理的担忧'}
          </Button>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={() => setTimer(timer === null ? Date.now() : null)}>
                {timer === null ? `${settings.worryDurationMin} 分钟计时` : '关闭计时'}
              </Button>
              {timer !== null && (
                <span className="tabular text-sm font-semibold text-sage">
                  {remaining ? clock(remaining) : '时间到'}
                </span>
              )}
              <Button
                variant="ghost"
                className="ml-auto text-muted"
                onClick={() => {
                  setDeletingId(null)
                  setReview(false)
                  setBranch(null)
                  setStep('')
                  setTimer(null)
                }}
              >
                收起
              </Button>
            </div>

            {current ? (
              <div className="space-y-4 rounded-2xl bg-canvas p-4">
                <div className="flex items-start justify-between gap-2">
                  <p className="break-words text-sm leading-6">{current.text}</p>
                  {deletingId === current.id ? (
                    <div className="flex shrink-0">
                      <Button disabled={action.busy} variant="ghost" onClick={() => void removeWorry(current.id)}>
                        确认删除
                      </Button>
                      <Button variant="ghost" onClick={() => setDeletingId(null)}>
                        取消
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label="删除这条担忧"
                      onClick={() => setDeletingId(current.id)}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-earth-light hover:text-[#8b572a]"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                {!branch ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => setBranch('action')}>
                      可以采取行动
                    </Button>
                    <Button variant="secondary" onClick={() => setBranch('defuse')}>
                      目前不可控
                    </Button>
                    <Button className="col-span-2" variant="ghost" onClick={() => explore('thought', current)}>
                      带到内心对话
                    </Button>
                  </div>
                ) : branch === 'action' ? (
                  <div className="space-y-3">
                    <Field label="最小的一步" value={step} onChange={setStep} placeholder="例如：写下一个要点" />
                    <div className="flex gap-2">
                      <Button disabled={!step.trim() || action.busy} onClick={() => void process('actionable')}>
                        记下
                      </Button>
                      <Button variant="ghost" onClick={() => setBranch(null)}>
                        返回
                      </Button>
                    </div>
                  </div>
                ) : (
                  <MotionConfig reducedMotion="user">
                    <motion.div
                      initial={{ opacity: 0.6, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-3"
                    >
                      <Button variant="secondary" onClick={() => explore('accept', current)}>
                        试试接纳练习
                      </Button>
                      <Cloud size={20} className="text-mist" />
                      <p className="break-words text-sm leading-6">「我注意到大脑正在想：{current.text}」</p>
                      <div className="flex gap-2">
                        <Button disabled={action.busy} onClick={() => void process('defused')}>
                          暂时搁置
                        </Button>
                        <Button variant="ghost" onClick={() => setBranch(null)}>
                          返回
                        </Button>
                      </div>
                    </motion.div>
                  </MotionConfig>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted">都处理完了。</p>
            )}
          </>
        )}
      </Card>

      {actions.length > 0 && (
        <Card className="space-y-2.5">
          <h2 className="text-base font-semibold">下一步行动</h2>
          {actions.map(item => (
            <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl bg-canvas p-3">
              <div className="min-w-0 break-words">
                <p className="text-sm font-medium">{item.nextStep}</p>
                <p className="mt-0.5 text-xs text-muted">{item.text}</p>
                <Button variant="ghost" disabled={action.busy} onClick={() => void action.run(() => pin(item))}>
                  留给今天
                </Button>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  className="px-2"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(() =>
                      db.worries.update(item.id, { status: 'resolved', processedAt: Date.now() }),
                    )
                  }
                >
                  <Check size={16} />
                  完成
                </Button>
                {deletingId === item.id ? (
                  <Button
                    variant="ghost"
                    className="px-2 text-xs text-[#8b572a]"
                    disabled={action.busy}
                    onClick={() => void removeWorry(item.id)}
                  >
                    确认删除
                  </Button>
                ) : (
                  <button
                    type="button"
                    aria-label="删除行动"
                    onClick={() => setDeletingId(item.id)}
                    className="grid size-8 place-items-center rounded-lg text-muted hover:bg-earth-light hover:text-[#8b572a]"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
      <details className="surface-card p-4">
        <summary>担忧历史</summary>
        {!items.length && <p className="py-3 text-sm text-muted">还没有寄存过担忧。</p>}
        {[...items]
          .sort((a, b) => b.createdAt - a.createdAt)
          .map(item => (
            <div key={item.id} className="my-3 break-words">
              <small>
                {new Date(item.createdAt).toLocaleDateString('zh-CN')} ·{' '}
                {
                  { parked: '已寄存', actionable: '已有行动', defused: '暂时搁置', resolved: '已完成' }[
                    item.status
                  ]
                }
              </small>
              <p>{item.text}</p>
              {item.nextStep && <small>{item.nextStep}</small>}
              {item.status === 'defused' && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    void action.run(() => db.worries.update(item.id, { status: 'parked', processedAt: undefined }))
                  }
                >
                  重新寄存
                </Button>
              )}
            </div>
          ))}
      </details>
    </>
  )
}
