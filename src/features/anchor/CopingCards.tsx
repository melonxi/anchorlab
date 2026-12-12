import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/react/dialog'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, PenLine, Plus, Trash2, X } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { db } from '../../storage/db'
import { SUPPORT_CARD_LINES } from '../../domain/catalogs'
import type { CopingCard } from '../../domain/types'
import { Button, Feedback, Field, ModalSheet, useAction } from '../../ui/primitives'
import { motifFor, SupportMotif } from './SupportMotif'
import './support.css'

function Note({ card }: { card?: CopingCard }) {
  const text = card?.text ?? '写一张卡，留给需要它的自己。'
  const long = text.length > 60 || text.split('\n').length > 4
  const motif = motifFor(text)
  const phrases =
    SUPPORT_CARD_LINES.find(lines => lines.join('') === text) ??
    (!long && !text.includes('\n') && text.split(/(?<=[，。！？；])|(?<=——)/u))
  return (
    <div className="support-note" data-motif={motif?.name}>
      <blockquote className={long ? 'note-long' : ''}>
        {phrases && phrases.every(part => part.length <= 14)
          ? phrases.map((part, i) => (
              <span className="block" key={i}>
                {part}
              </span>
            ))
          : text}
      </blockquote>
      {motif && <SupportMotif motif={motif} />}
    </div>
  )
}

export function PocketNote({ cards, index, next }: { cards: CopingCard[]; index: number; next: () => void }) {
  if (!cards.length) return null
  const note = <Note card={cards[index % cards.length]} />
  return cards.length === 1 ? (
    <div className="pocket-note">{note}</div>
  ) : (
    <button type="button" onClick={next} className="pocket-note" aria-live="polite">
      {note}
      <span>
        换一张 <ChevronRight size={14} />
      </span>
    </button>
  )
}

export function SupportReader({ close }: { close: () => void }) {
  const cards = useLiveQuery(() => db.copingCards.orderBy('createdAt').reverse().toArray(), [])
  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open) close()
      }}
    >
      <DialogBackdrop className="fixed inset-0 bg-black/45 backdrop-blur-md" />
      <DialogContent className="support-reader">
        <DialogTitle className="sr-only">支持卡</DialogTitle>
        <DialogClose
          aria-label="关闭支持卡"
          className="ml-auto mb-3 flex size-11 items-center justify-center rounded-full bg-black/35 text-white"
        >
          <X size={20} />
        </DialogClose>
        {!cards ? (
          <p role="status">正在取出支持卡…</p>
        ) : cards.length ? (
          <CopingCards cards={cards} readOnly />
        ) : (
          <p className="rounded-3xl bg-card p-8 text-ink">
            还没有支持卡。可以在「向前」的「我的支持卡」里写一张。
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function CopingCards({ cards, readOnly = false }: { cards: CopingCard[]; readOnly?: boolean }) {
  const [selected, select] = useState<string>()
  const [direction, turn] = useState(0)
  const [edit, setEdit] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [remove, setRemove] = useState(false)
  const action = useAction()
  const index = Math.max(
    0,
    cards.findIndex(c => c.id === selected),
  )
  const card = cards[index]
  function cycle(n: number) {
    if (cards.length < 2) return
    turn(n)
    select(cards[(index + n + cards.length) % cards.length].id)
  }
  function editor(current?: CopingCard) {
    setRemove(false)
    setDraft(current?.text ?? '')
    setEdit(current?.id ?? '')
  }
  async function save() {
    if (edit === null || !draft.trim() || action.busy) return
    const id = edit || crypto.randomUUID()
    const text = draft.trim()
    const ok = await action.run(async () => {
      if (edit) {
        if (!(await db.copingCards.update(id, { text }))) throw new Error('Missing card')
      } else await db.copingCards.add({ id, text, createdAt: Date.now() })
    })
    if (ok) {
      turn(0)
      select(id)
      setEdit(null)
    }
  }
  async function discard() {
    if (!edit) return
    const neighbor = cards[index + 1] ?? cards[index - 1]
    if (await action.run(() => db.copingCards.delete(edit))) {
      select(neighbor?.id)
      setEdit(null)
    }
  }
  return (
    <section className="support-deck" aria-label="支持卡阅读">
      <MotionConfig reducedMotion="user">
        <div className="note-stack" aria-live="polite" aria-atomic="true">
          <motion.div
            key={card?.id ?? 'empty'}
            className="touch-pan-y"
            drag={cards.length > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.28}
            dragMomentum={false}
            initial={{ opacity: 0.35, x: direction * 30, rotate: direction * 1.5 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.x) > 45) cycle(info.offset.x < 0 ? 1 : -1)
            }}
          >
            <Note card={card} />
          </motion.div>
        </div>
      </MotionConfig>
      {cards.length > 1 && (
        <div className="note-pager">
          <button type="button" aria-label="上一张" onClick={() => cycle(-1)}>
            <ChevronLeft size={20} />
          </button>
          <span className="tabular" aria-label={`第 ${index + 1} 张，共 ${cards.length} 张`}>
            <b>{String(index + 1).padStart(2, '0')}</b> / {String(cards.length).padStart(2, '0')}
          </span>
          <button type="button" aria-label="下一张" onClick={() => cycle(1)}>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
      {!readOnly && (
        <div className="note-tools">
          <Button onClick={() => editor()}>
            <Plus size={17} />
            写一张卡
          </Button>
          {card && (
            <Button variant="ghost" onClick={() => editor(card)}>
              <PenLine size={16} />
              编辑这张
            </Button>
          )}
        </div>
      )}
      {!readOnly && edit !== null && (
        <ModalSheet
          title={remove ? '删除这张支持卡？' : edit ? '编辑支持卡' : '写一张支持卡'}
          onClose={() => {
            if (!action.busy) setEdit(null)
          }}
        >
          {remove ? (
            <div className="space-y-4">
              <p className="whitespace-pre-wrap break-words rounded-2xl bg-canvas p-4">{draft}</p>
              <div className="flex gap-3">
                <Button disabled={action.busy} onClick={() => setRemove(false)}>
                  保留
                </Button>
                <Button
                  variant="ghost"
                  className="text-red-800"
                  disabled={action.busy}
                  onClick={() => void discard()}
                >
                  确认删除
                </Button>
              </div>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={e => {
                e.preventDefault()
                void save()
              }}
            >
              <Field
                label="留给自己的话"
                placeholder="如果此刻能陪在自己身边，我想说……"
                multiline
                value={draft}
                onChange={setDraft}
                maxLength={Math.max(350, card && edit ? card.text.length : 0)}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={action.busy || !draft.trim()}>
                  保存支持卡
                </Button>
                <Button variant="ghost" disabled={action.busy} onClick={() => setEdit(null)}>
                  取消
                </Button>
                {edit && (
                  <Button
                    className="ml-auto"
                    variant="ghost"
                    aria-label="删除这张卡"
                    disabled={action.busy}
                    onClick={() => setRemove(true)}
                  >
                    <Trash2 size={17} />
                  </Button>
                )}
              </div>
            </form>
          )}
          <Feedback message={action.error} />
        </ModalSheet>
      )}
    </section>
  )
}
