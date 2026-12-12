import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, ChevronLeft, ChevronRight, Feather } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'
import { PANIC_SIGNALS } from '../../domain/anxietyProfile'
import { db } from '../../storage/db'
import { Button, Feedback, useAction } from '../../ui/primitives'
import { PlanMotif } from './ForwardMotif'

export function PanicReframe() {
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState(0)
  const cards = useLiveQuery(() => db.copingCards.toArray(), []) ?? []
  const action = useAction()
  const signal = PANIC_SIGNALS[index]
  const alreadySaved = cards.some(c => c.text === signal.copingLine)

  function move(delta: number) {
    setDirection(delta)
    setIndex(i => (i + delta + PANIC_SIGNALS.length) % PANIC_SIGNALS.length)
  }

  function jump(target: number) {
    setDirection(target > index ? 1 : -1)
    setIndex(target)
  }

  async function saveCard() {
    if (alreadySaved) return
    await action.run(() =>
      db.copingCards.add({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        sourceId: `panic-${signal.id}`,
        text: signal.copingLine,
      }),
    )
  }

  return (
    <section className="f-reframe" aria-label="解除身体警报">
      <div className="f-signal-pills" role="tablist" aria-label="常见身体信号">
        {PANIC_SIGNALS.map((item, i) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={i === index}
            className="f-voice-pill"
            onClick={() => jump(i)}
          >
            {item.short}
          </button>
        ))}
      </div>

      <MotionConfig reducedMotion="user">
        <motion.article
          key={signal.id}
          className="f-reframe-card touch-pan-y"
          aria-live="polite"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.24}
          dragMomentum={false}
          initial={{ opacity: 0.45, x: direction * 26 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.24, ease: 'easeOut' }}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > 45) move(info.offset.x < 0 ? 1 : -1)
          }}
        >
          <div className="f-reframe-top">
            <span>{signal.sensation}</span>
            <p className="f-serif">{signal.fearThought}</p>
          </div>

          <PlanMotif kind="wave" />

          <div className="f-reframe-body">
            <small>身体其实在发生什么</small>
            <p>{signal.reality}</p>
            <blockquote className="f-serif">「{signal.copingLine}」</blockquote>
          </div>
        </motion.article>
      </MotionConfig>

      <div className="f-reframe-pager">
        <button type="button" aria-label="上一张信号卡" onClick={() => move(-1)}>
          <ChevronLeft size={19} />
        </button>
        <span className="tabular">
          <b>{String(index + 1).padStart(2, '0')}</b> / {String(PANIC_SIGNALS.length).padStart(2, '0')}
        </span>
        <button type="button" aria-label="下一张信号卡" onClick={() => move(1)}>
          <ChevronRight size={19} />
        </button>
      </div>

      <div className="f-reframe-cta">
        <Button
          className="w-full"
          variant={alreadySaved ? 'secondary' : 'primary'}
          disabled={alreadySaved || action.busy}
          onClick={() => void saveCard()}
        >
          {alreadySaved ? <Check size={16} /> : <Feather size={16} />}
          {alreadySaved ? '已存入我的支持卡' : '把这句安抚存为支持卡'}
        </Button>
        <Feedback message={action.error} />
        <p className="f-clinical-note">
          以上说明适用于医生已排除器质性原因的惊恐反应；首次出现或持续加重的身体不适请先就医。
        </p>
      </div>
    </section>
  )
}
