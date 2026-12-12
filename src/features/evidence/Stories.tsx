import { useState } from 'react'
import { formatDate, type Milestone } from '../../domain/evidence'
import { db } from '../../storage/db'
import { clearThoughtDraft } from '../../storage/drafts'
import { useAppStore } from '../../store/useAppStore'
import { Button, Feedback, useAction } from '../../ui/primitives'

const GROUP_ORDER = ['行动', '想法', '接纳', '放松', '担忧', '循环'] as const

export function Stories({ rows, hideWhenEmpty = false }: { rows: Milestone[]; hideWhenEmpty?: boolean }) {
  const [remove, setRemove] = useState('')
  const [filter, setFilter] = useState('全部')
  const [expanded, expand] = useState(false)
  const go = useAppStore(s => s.go)
  const action = useAction()

  if (!rows.length) {
    if (hideWhenEmpty) return null
    return (
      <section className="r-card">
        <div className="r-card-head">
          <h2 className="r-serif">从一件小事开始</h2>
        </div>
        <p className="text-sm leading-6 text-muted">每一次放松、写下的念头和跨出的尝试，都会安安静静地留在这里。</p>
        <Button variant="secondary" onClick={() => go('practice')}>
          去向前看看
        </Button>
      </section>
    )
  }

  const availableGroups = GROUP_ORDER.filter(g => rows.some(r => r.group === g))
  const activeFilter = filter === '全部' || availableGroups.includes(filter as (typeof GROUP_ORDER)[number]) ? filter : '全部'
  const visible = rows.filter(row => activeFilter === '全部' || activeFilter === row.group)

  return (
    <section className="r-card" aria-label="走过的路">
      <div className="r-card-head">
        <h2 className="r-serif">走过的路</h2>
        <small>共 {rows.length} 段记录</small>
      </div>

      {availableGroups.length > 1 && (
        <div className="r-filters" role="group" aria-label="筛选记录类型">
          {['全部', ...availableGroups].map(k => (
            <button
              type="button"
              key={k}
              className="r-filter-pill"
              aria-pressed={activeFilter === k}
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
      )}

      {visible.length === 0 && <p className="text-sm text-muted">这里暂时没有记录。</p>}

      <div className="r-timeline">
        {(expanded ? visible : visible.slice(0, 5)).map((r, i) => (
          <details className="r-entry" key={activeFilter + r.group + r.id} open={i === 0}>
            <summary>
              <span className="r-entry-title">
                <span className="r-tag" data-group={r.group}>
                  {r.group}
                </span>
                <span className="r-entry-name">{r.text}</span>
              </span>
              <small className="r-entry-date tabular">{formatDate(r.date)}</small>
            </summary>

            <div className="r-entry-body">
              {r.direction && <p className="text-xs font-medium text-sage">当时的方向 · {r.direction}</p>}
              {r.fields.map(
                ([label, value]) =>
                  value && (
                    <div key={label} className="r-field">
                      <small>{label}</small>
                      <p>{value}</p>
                    </div>
                  ),
              )}

              {(r.cycleId || r.reflection) && (
                <div className="r-entry-actions">
                  {r.cycleId && (
                    <Button
                      variant="secondary"
                      className="min-h-9 px-3.5 text-xs"
                      onClick={() => go('practice', 'thought', r.cycleId)}
                    >
                      带着这个想法去理一理
                    </Button>
                  )}
                  {r.reflection && (
                    <Button
                      variant="ghost"
                      className="min-h-9 px-3 text-xs"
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
                    <Button variant="ghost" className="min-h-9 px-3 text-xs" onClick={() => setRemove('')}>
                      取消
                    </Button>
                  )}
                </div>
              )}
            </div>
          </details>
        ))}
      </div>

      {visible.length > 5 && (
        <Button variant="ghost" className="w-full" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? '收起记录' : '查看全部记录（' + visible.length + '）'}
        </Button>
      )}
      <Feedback message={action.error} />
    </section>
  )
}
