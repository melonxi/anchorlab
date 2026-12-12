import { useEffect, useState } from 'react'
import {
  ChevronRight,
  Cloud,
  Compass,
  Feather,
  Footprints,
  Layers,
  MessageCircle,
  Mountain,
  ArrowRight,
  PencilLine,
} from 'lucide-react'
import {
  available,
  choose,
  choiceKey,
  suggestions,
  type Choice,
  type DailyStep,
  type Direction,
} from '../../domain/forward'
import { todayKey } from '../../domain/evidence'
import type { EvidenceData } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Feedback, Field, ModalSheet, useAction } from '../../ui/primitives'
import type { PracticeSection } from '../../store/useAppStore'

const tools = [
  ['thought', '内心对话', '梳理一个想法', MessageCircle],
  ['exposure', '勇气阶梯', '一步步尝试', Footprints],
  ['accept', '接纳练习', '给感受留点空间', Feather],
  ['cards', '我的支持卡', '翻看鼓励自己的话', Layers],
] as const

function DirectionEditor({ current, close }: { current?: Direction; close: () => void }) {
  const [draft, set] = useState<Direction>(
    () =>
      current ?? {
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        value: '',
        title: '',
        goal: '',
        firstStep: '',
        hidden: false,
      },
  )
  const [confirm, ask] = useState(false)
  const action = useAction()
  async function save(remove = false) {
    if (
      await action.run(() =>
        remove
          ? db.directions.delete(draft.id)
          : db.directions.put({
              ...draft,
              title: draft.title.trim(),
              value: draft.value.trim(),
              goal: draft.goal.trim(),
              firstStep: draft.firstStep.trim(),
            }),
      )
    )
      close()
  }
  return (
    <ModalSheet title="我的方向" onClose={close}>
      <div className="space-y-4">
        <p className="text-sm text-muted">你想慢慢找回什么？写下一个方向就好，以后可以随时调整。</p>
        <Field
          label="我希望"
          placeholder="更自在地与人相处"
          value={draft.title}
          maxLength={80}
          onChange={title => set({ ...draft, title })}
        />
        <Field
          label="我重视的（选填）"
          placeholder="和朋友保持联系"
          value={draft.value}
          onChange={value => set({ ...draft, value })}
        />
        <Field
          label="一个具体目标（选填）"
          placeholder="参加一次朋友聚会"
          value={draft.goal}
          onChange={goal => set({ ...draft, goal })}
        />
        <Field
          label="第一小步（选填）"
          maxLength={120}
          placeholder="给朋友发一句问候"
          value={draft.firstStep}
          onChange={firstStep => set({ ...draft, firstStep })}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={draft.hidden}
            onChange={e => set({ ...draft, hidden: e.target.checked })}
          />
          暂时隐藏方向和相关建议
        </label>
        <Button className="w-full" disabled={action.busy || !draft.title.trim()} onClick={() => void save()}>
          保存方向
        </Button>
        {current && (
          <Button variant="ghost" disabled={action.busy} onClick={() => (confirm ? void save(true) : ask(true))}>
            {confirm ? '确认删除方向，保留历史记录' : '删除方向'}
          </Button>
        )}
        <Feedback message={action.error} />
      </div>
    </ModalSheet>
  )
}

const origins = {
  custom: '自己写下的',
  ladder: '来自勇气阶梯',
  goal: '来自我的方向',
  worry: '来自担忧时间',
  idea: '一个小建议',
}
export function ForwardHome({
  data,
  worryTime,
  open,
  start,
}: {
  data: EvidenceData
  worryTime: string
  open: (s: PracticeSection) => void
  start: (choice: DailyStep) => void
}) {
  const [now, setNow] = useState(() => new Date())
  const day = todayKey(now)
  const due = now.toTimeString().slice(0, 5) >= worryTime
  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = window.setInterval(update, 30000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const [panel, show] = useState<'direction' | 'write' | 'smaller' | 'act' | null>(null)
  const [text, setText] = useState('')
  const [active, setActive] = useState<DailyStep>()
  const [linked, link] = useState(false)
  const action = useAction()
  const dir = data.directions[0]
  const parked = data.worries.filter(w => w.status === 'parked').length
  const pending = data.worries.filter(w => w.status === 'actionable').length
  const stored = data.dailySteps.find(d => d.id === day)
  const pool = suggestions(data, day)
  const skipped = stored?.skipped ?? []
  const current =
    stored && (stored.state !== 'chosen' || available(stored, data))
      ? stored
      : choose(day, pool.find(c => !skipped.includes(choiceKey(c))) ?? pool[0], skipped)
  const exhausted = pool.every(c => skipped.includes(choiceKey(c)) || choiceKey(c) === choiceKey(current))
  const rest = current.state === 'rest',
    done = current.state === 'done'
  async function put(step: DailyStep) {
    if (await action.run(() => db.dailySteps.put(step))) {
      show(null)
      return true
    }
    return false
  }
  function swap() {
    const seen = [...new Set([...skipped, choiceKey(current)])]
    const next = pool.find(c => !seen.includes(choiceKey(c)))
    void put(
      choose(
        day,
        next ?? pool.find(c => choiceKey(c) !== choiceKey(current))!,
        next ? seen : [choiceKey(current)],
      ),
    )
  }
  function edit(smaller: boolean) {
    setText(smaller ? current.text : '')
    link(smaller && !dir?.hidden && !!current.directionId && current.directionId === dir?.id)
    show(smaller ? 'smaller' : 'write')
  }
  async function begin() {
    if (!(await put(current))) return
    if (current.source === 'ladder') {
      start(current)
      return
    }
    setActive(current)
    setText('')
    show('act')
  }
  async function finish(step: DailyStep) {
    const id = crypto.randomUUID()
    if (
      await action.run(() =>
        db.transaction('rw', [db.reflections, db.dailySteps, db.worries], async () => {
          await db.reflections.add({
            id,
            kind: 'action',
            createdAt: Date.now(),
            text: step.text,
            response: text.trim(),
            worryId: step.worryId,
            direction: step.direction,
            directionId: step.directionId,
          })
          await db.dailySteps.put({ ...step, state: 'done', resultId: id })
          if (step.worryId) await db.worries.update(step.worryId, { status: 'resolved', processedAt: Date.now() })
        }),
      )
    )
      show(null)
  }
  const custom: Choice = {
    source: 'custom',
    text: text.trim(),
    ...(linked && dir ? { direction: dir.title, directionId: dir.id } : {}),
  }
  return (
    <section className="forward">
      <h1>向前</h1>
      <button type="button" className="f-line" onClick={() => show('direction')}>
        <Mountain size={18} />
        <span>{dir && !dir.hidden ? dir.title : dir ? '我的方向 · 已隐藏' : '我的方向 · 想慢慢找回什么？'}</span>
        <ChevronRight size={16} />
      </button>
      <article className="f-hero">
        <div className="f-copy" aria-live="polite">
          <span>今天的一小步</span>
          <h2>{rest ? '今天可以慢一点' : current.text}</h2>
          <p>
            {rest
              ? '想继续的时候，随时都可以。'
              : done
                ? '已经记下这次尝试，可以去「回望」看看。'
                : origins[current.source]}
          </p>
        </div>
        {!rest && !done ? (
          <>
            <Button disabled={action.busy} onClick={() => void begin()}>
              开始尝试 <ArrowRight size={16} />
            </Button>
            <div className="f-actions">
              <button type="button" disabled={action.busy} onClick={swap}>
                {exhausted ? '重新看看' : '换一个'}
              </button>
              <button type="button" onClick={() => edit(false)}>
                自己写
              </button>
              <button type="button" onClick={() => edit(true)}>
                缩小一步
              </button>
              <button type="button" disabled={action.busy} onClick={() => void put({ ...current, state: 'rest' })}>
                今天休息
              </button>
            </div>
          </>
        ) : rest ? (
          <Button variant="secondary" onClick={() => void put({ ...current, state: 'chosen' })}>
            重新选择
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => edit(false)}>
            再写一小步
          </Button>
        )}
      </article>
      {!panel && <Feedback message={action.error} />}
      {(parked > 0 || pending > 0) && (
        <button type="button" className="f-line f-worry" onClick={() => open('worry')}>
          <Cloud size={18} />
          <span>
            {parked
              ? parked + ' 条寄存的担忧 · ' + (due ? '现在看看一条' : '约定 ' + worryTime)
              : pending + ' 件可以继续的事'}
          </span>
          <ChevronRight size={16} />
        </button>
      )}
      <h2>自主探索</h2>
      <div className="f-grid">
        {tools.map(([id, title, subtitle, Icon]) => (
          <button type="button" key={id} onClick={() => open(id)}>
            <Icon size={23} strokeWidth={1.65} />
            <strong>{title}</strong>
            <small>{subtitle}</small>
          </button>
        ))}
      </div>
      <button type="button" className="f-line" onClick={() => open('cycle')}>
        <Compass size={19} />
        <span>认识自己 · 看见焦虑循环</span>
        <ChevronRight size={16} />
      </button>
      {!parked && !pending && (
        <button type="button" className="f-line" onClick={() => open('worry')}>
          <PencilLine size={18} />
          <span>担忧时间与历史</span>
          <ChevronRight size={16} />
        </button>
      )}
      {panel === 'direction' && <DirectionEditor current={dir} close={() => show(null)} />}
      {(panel === 'write' || panel === 'smaller') && (
        <ModalSheet title={panel === 'write' ? '自己写一小步' : '缩小这一步'} onClose={() => show(null)}>
          <div className="space-y-4">
            {panel === 'smaller' && (
              <p className="text-sm text-muted">可以只做准备工作，例如把「约朋友见面」改成「想一想想约谁」。</p>
            )}
            <Field label="今天，愿意试着做什么？" maxLength={120} value={text} onChange={setText} multiline />
            {dir && !dir.hidden && (
              <label className="flex gap-2 text-sm">
                <input type="checkbox" checked={linked} onChange={e => link(e.target.checked)} />
                关联我的方向
              </label>
            )}
            <Button disabled={action.busy || !text.trim()} onClick={() => void put(choose(day, custom, skipped))}>
              留给今天
            </Button>
            <Feedback message={action.error} />
          </div>
        </ModalSheet>
      )}
      {panel === 'act' && active && (
        <ModalSheet title="试一小步" onClose={() => show(null)}>
          <div className="space-y-4">
            <h2 className="text-xl font-medium break-words">{active.text}</h2>
            <p className="text-sm text-muted">按自己的节奏尝试，回来后可以记下发生了什么。</p>
            <Field label="有什么发现？（选填）" value={text} onChange={setText} multiline />
            <Button disabled={action.busy} onClick={() => void finish(active)}>
              记下这次尝试
            </Button>
            <Button variant="ghost" onClick={() => edit(true)}>
              缩小一步
            </Button>
            <Feedback message={action.error} />
          </div>
        </ModalSheet>
      )}
    </section>
  )
}
