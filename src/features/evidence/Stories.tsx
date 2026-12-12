import { clearThoughtDraft } from '../../storage/drafts'
import { useState } from 'react'
import { formatDate, type Milestone } from '../../domain/evidence'
import { db } from '../../storage/db'
import { Card, Button, Feedback, useAction } from '../../ui/primitives'
import { useAppStore } from '../../store/useAppStore'

export function Stories({ rows }: { rows: Milestone[] }) {
  const [remove, setRemove] = useState('')
  const [filter, setFilter] = useState('全部')
  const go = useAppStore(s => s.go)
  const action = useAction()
  const [expanded, expand] = useState(false)
  const visible = rows.filter(row => filter === '全部' || filter === row.group)
  if (!rows.length)
    return (
      <Card className="space-y-3">
        <h2 className="font-semibold">从一件小事开始</h2>
        <p className="text-sm text-muted">这里会收好你的放松练习、想法和尝试。</p>
        <Button variant="secondary" onClick={() => go('practice')}>
          去向前看看
        </Button>
      </Card>
    )
  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">走过的路</h2>
      <div className="flex flex-wrap gap-1">
        {['全部', '行动', '想法', '接纳', '放松', '担忧', '循环'].map(k => (
          <button
            type="button"
            key={k}
            className="rounded-full px-3 py-2 text-sm aria-pressed:bg-sage aria-pressed:text-white"
            aria-pressed={filter === k}
            onClick={() => {
              setFilter(k)
              expand(false)
              setRemove('')
            }}
          >
            {k}
          </button>
        ))}
      </div>
      {visible.length === 0 && <p className="text-sm text-muted">这里暂时没有记录。</p>}
      {(expanded ? visible : visible.slice(0, 5)).map((r, i) => (
        <details className="break-words rounded-2xl bg-canvas p-4" key={filter + r.group + r.id} open={i === 0}>
          <summary className="font-medium">
            {r.text} <small className="font-normal text-muted">{formatDate(r.date)}</small>
          </summary>
          {r.direction && <p className="mt-2 text-sm text-sage">当时的方向 · {r.direction}</p>}
          {r.fields.map(
            ([label, value]) =>
              value && (
                <div key={label} className="mt-3">
                  <small className="text-muted">{label}</small>
                  <p className="whitespace-pre-wrap">{value}</p>
                </div>
              ),
          )}
          {r.cycleId && (
            <Button variant="secondary" onClick={() => go('practice', 'thought', r.cycleId)}>
              带着这个想法去内心对话
            </Button>
          )}
          {r.reflection && (
            <Button
              variant="ghost"
              disabled={action.busy}
              onClick={() =>
                remove === r.id
                  ? void action.run(async () => {
                      await db.transaction('rw', db.reflections, db.dailySteps, async () => {
                        await db.reflections.delete(r.id)
                        await db.dailySteps.filter(step => step.resultId === r.id).delete()
                      })
                      if (r.cycleId) clearThoughtDraft(`cycle:${r.cycleId}`)
                    })
                  : setRemove(r.id)
              }
            >
              {remove === r.id ? '确认删除这条记录' : '删除记录'}
            </Button>
          )}
          {remove === r.id && (
            <Button variant="ghost" onClick={() => setRemove('')}>
              取消
            </Button>
          )}
        </details>
      ))}
      {visible.length > 5 && (
        <Button variant="ghost" className="w-full" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? '收起记录' : '查看全部记录（' + visible.length + '）'}
        </Button>
      )}
      <Feedback message={action.error} />
    </Card>
  )
}
