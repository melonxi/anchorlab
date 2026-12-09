import { useState } from 'react'
import { Bookmark } from 'lucide-react'
import { getAmbience } from '../../domain/ambience'
import type { AmbienceTheme } from '../../domain/types'
import { useAppStore } from '../../store/useAppStore'
import { db } from '../../storage/db'
import { Button, Feedback, ModalSheet, inputClass, useAction } from '../../ui/primitives'

export function HomeView({ toast, ambience }: { toast: string; ambience: AmbienceTheme }) {
  const { openAcute, setModal } = useAppStore()
  const cfg = getAmbience(ambience)

  const pillClass = cfg.dark
    ? 'border-white/14 bg-white/8 text-white/90 backdrop-blur-md hover:bg-white/14'
    : 'border-line/80 bg-card/75 text-ink backdrop-blur-md hover:bg-card'

  return (
    <div className="flex min-h-[calc(100dvh-10.5rem)] flex-col items-center justify-between">
      <div className="flex h-[52dvh] min-h-[260px] w-full items-center justify-center">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-64 rounded-full blur-md opacity-60"
            style={{ background: cfg.haloOuter }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-52 rounded-full opacity-70"
            style={{ background: cfg.haloInner }}
          />
          <button
            type="button"
            onClick={() => openAcute('breath')}
            style={{ background: cfg.orbBg, boxShadow: cfg.orbShadow }}
            className="relative z-10 flex size-44 items-center justify-center rounded-full text-white ring-1 ring-white/25 transition-transform active:scale-95"
          >
            <span className="pl-[0.22em] text-[1.75rem] font-medium tracking-[0.22em]">呼吸</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 pb-3">
        {toast && (
          <p
            role="status"
            className={`rounded-full px-4 py-1 text-xs font-medium backdrop-blur-md ${
              cfg.dark ? 'bg-white/12 text-white/90' : 'bg-sage-light/90 text-sage'
            }`}
          >
            {toast}
          </p>
        )}
        <button
          type="button"
          onClick={() => setModal('quick-worry')}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-6 py-2.5 text-sm font-medium transition-colors ${pillClass}`}
        >
          <Bookmark size={15} style={{ color: cfg.accentText }} />
          先记下担忧
        </button>
        <p className={`text-[11px] ${cfg.dark ? 'text-white/40' : 'text-muted/65'}`}>
          新发或剧烈身体不适请先就医
        </p>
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
    <ModalSheet title="先放进寄存箱" onClose={onClose}>
      <form className="space-y-4" onSubmit={e => void submit(e)}>
        <input
          autoFocus
          className={inputClass}
          aria-label="写一句担忧"
          placeholder="写一句就好，稍后再想…"
          maxLength={600}
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <Button type="submit" className="w-full" disabled={!text.trim() || action.busy}>
          存入 · 留到 {worryTime}
        </Button>
        <Feedback message={action.error} />
      </form>
    </ModalSheet>
  )
}
