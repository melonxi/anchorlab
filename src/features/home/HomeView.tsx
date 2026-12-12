import { useState } from 'react'
import { PenLine, ChevronDown, Timer, Play } from 'lucide-react'
import { getAmbience } from '../../domain/ambience'
import type { AmbienceTheme } from '../../domain/types'
import { useAppStore } from '../../store/useAppStore'
import { db } from '../../storage/db'
import { Button, Feedback, ModalSheet, inputClass, useAction } from '../../ui/primitives'

export function HomeView({
  toast,
  ambience,
  minutes,
  setMinutes,
}: {
  toast: string
  ambience: AmbienceTheme
  minutes: number
  setMinutes: (minutes: number) => void
}) {
  const { openAcute, setModal } = useAppStore()
  const cfg = getAmbience(ambience)
  return (
    <div className="breath-home">
      <div className="orb-stage">
        <div className="ripples" style={{ color: cfg.accentText }}>
          <i />
          <i />
          <i />
          <button className="start-orb" style={{ background: cfg.orbBg }} onClick={() => openAcute('breath')}>
            <Play size={30} fill="currentColor" strokeWidth={1} />
            开始呼吸
          </button>
        </div>
        <label className="duration">
          <Timer size={17} />
          {minutes ? `${minutes} 分钟` : '不限时'}
          <ChevronDown size={15} />
          <select aria-label="呼吸时长" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[1, 3, 5, 10, 0].map((n) => (
              <option value={n} key={n}>
                {n ? `${n} 分钟` : '不限时'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="relative">
        {toast && (
          <p role="status" className="absolute bottom-full mb-2 w-full text-center text-sm">
            {toast}
          </p>
        )}
        <button className="quick" onClick={() => setModal('quick-worry')}>
          <PenLine size={17} />
          记下担忧
        </button>
      </div>
    </div>
  )
}

export function QuickWorryModal({
  worryTime,
  onClose,
  onSaved,
}: {
  worryTime: string
  onClose: () => void
  onSaved: () => void
}) {
  const [text, setText] = useState('')
  const action = useAction()

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    const ok = await action.run(() =>
      db.worries.add({
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        text: text.trim(),
        status: 'parked',
      }),
    )
    if (ok) {
      onSaved()
      onClose()
    }
  }

  return (
    <ModalSheet title="记下担忧" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => void submit(e)}>
        <input
          autoFocus
          className={inputClass}
          aria-label="写一句担忧"
          placeholder="你在担心什么？"
          maxLength={600}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <Button type="submit" className="w-full" disabled={!text.trim() || action.busy}>
          存入寄存箱 · {worryTime}
        </Button>
        <Feedback message={action.error} />
      </form>
    </ModalSheet>
  )
}
