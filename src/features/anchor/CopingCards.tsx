import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { db } from '../../storage/db'
import type { CopingCard } from '../../domain/types'
import type { computeEvidenceSummary } from '../../domain/evidence'
import { Button, Card, Feedback, Field, useAction } from '../../ui/primitives'

export function CopingCards({
  cards,
  summary,
}: {
  cards: CopingCard[]
  summary: ReturnType<typeof computeEvidenceSummary>
}) {
  const [index, setIndex] = useState(0)
  const [edit, setEdit] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [remove, setRemove] = useState(false)
  const action = useAction()
  const card = cards[index % Math.max(cards.length, 1)]

  function cycle(n: number) {
    setIndex(i => (i + n + cards.length) % Math.max(cards.length, 1))
    setRemove(false)
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">个人应对卡</h2>
        {summary.wavesRiddenCount > 0 && (
          <span className="text-xs text-muted">已陪自己稳住 {summary.wavesRiddenCount} 次</span>
        )}
      </div>

      {card && (
        <>
          <MotionConfig reducedMotion="user">
            <motion.blockquote
              key={card.id}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) > 45) cycle(info.offset.x < 0 ? 1 : -1)
              }}
              className="touch-pan-y break-words rounded-2xl bg-canvas p-4 text-base leading-7"
            >
              {card.text}
            </motion.blockquote>
          </MotionConfig>
          <div className="flex items-center justify-between">
            <Button variant="ghost" aria-label="上一张" onClick={() => cycle(-1)}>
              <ChevronLeft size={18} />
            </Button>
            <span className="text-xs text-muted">
              {(index % cards.length) + 1} / {cards.length}
            </span>
            <Button variant="ghost" aria-label="下一张" onClick={() => cycle(1)}>
              <ChevronRight size={18} />
            </Button>
          </div>
        </>
      )}

      {edit !== null ? (
        <form
          className="space-y-3"
          onSubmit={e => {
            e.preventDefault()
            if (draft.trim()) {
              void action
                .run(() =>
                  edit
                    ? db.copingCards.update(edit, { text: draft.trim() })
                    : db.copingCards.add({ id: crypto.randomUUID(), createdAt: Date.now(), text: draft.trim() }),
                )
                .then(ok => {
                  if (ok) setEdit(null)
                })
            }
          }}
        >
          <Field label="留给自己的话" multiline value={draft} onChange={setDraft} maxLength={350} />
          <div className="flex gap-2">
            <Button type="submit" disabled={action.busy || !draft.trim()}>
              保存
            </Button>
            <Button variant="ghost" onClick={() => setEdit(null)}>
              取消
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              setEdit('')
              setDraft('')
              setRemove(false)
            }}
          >
            新增
          </Button>
          {card && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setEdit(card.id)
                  setDraft(card.text)
                  setRemove(false)
                }}
              >
                修改
              </Button>
              <Button
                variant="ghost"
                disabled={action.busy}
                onClick={() => {
                  if (!remove) setRemove(true)
                  else {
                    void action.run(() => db.copingCards.delete(card.id)).then(ok => {
                      if (ok) {
                        setRemove(false)
                        setIndex(0)
                      }
                    })
                  }
                }}
              >
                {remove ? '确认删除' : '删除'}
              </Button>
              {remove && (
                <Button variant="ghost" onClick={() => setRemove(false)}>
                  保留
                </Button>
              )}
            </>
          )}
        </div>
      )}
      <Feedback message={action.error} />
    </Card>
  )
}
