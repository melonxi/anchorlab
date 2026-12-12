import { enableAudio } from '../../audio/synth'
import { SupportReader } from '../anchor/CopingCards'
import { useState } from 'react'
import { Layers, PenLine, Timer, Play } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { getAmbience } from '../../domain/ambience'
import type { AmbienceTheme } from '../../domain/types'
import { useAppStore } from '../../store/useAppStore'
import { db } from '../../storage/db'
import { GlassPillSelect } from '../../ui/GlassPillSelect'
import { Feedback, ModalSheet, inputClass, useAction } from '../../ui/primitives'

const DURATION_OPTIONS = [
  { value: '1', label: '1 分钟', detail: '快速平稳' },
  { value: '3', label: '3 分钟', detail: '推荐' },
  { value: '5', label: '5 分钟', detail: '深度平缓' },
  { value: '10', label: '10 分钟', detail: '充分放松' },
  { value: '0', label: '不限时', detail: '随心结束' },
] as const

export function HomeView({
  ambience,
  soundEnabled,
  minutes,
  setMinutes,
}: {
  ambience: AmbienceTheme
  soundEnabled: boolean
  minutes: number
  setMinutes: (minutes: number) => void
}) {
  const [reading, setReading] = useState(false)
  const { openAcute, setModal } = useAppStore()
  const cfg = getAmbience(ambience)

  return (
    <div className="breath-home">
      <div className="orb-stage">
        <button
          type="button"
          className="start-orb"
          style={{ background: cfg.orbBg, boxShadow: cfg.orbShadow }}
          onClick={() => {
            if (soundEnabled) enableAudio()
            openAcute('breath')
          }}
        >
          <Play size={28} fill="currentColor" strokeWidth={1.2} />
          开始呼吸
        </button>

        <GlassPillSelect
          ariaLabel="呼吸时长"
          size="md"
          value={String(minutes)}
          options={DURATION_OPTIONS}
          icon={<Timer size={16} />}
          renderValue={sel => sel?.label ?? (minutes ? `${minutes} 分钟` : '不限时')}
          onValueChange={v => setMinutes(Number(v))}
        />
      </div>

      <div className="relative flex flex-wrap justify-center gap-2">
        <GlassButton
          size="md"
          tint={cfg.dark ? 0.22 : 0.36}
          iconPosition="start"
          icon={<Layers size={16} />}
          onClick={() => setReading(true)}
        >
          支持卡
        </GlassButton>
        {reading && <SupportReader close={() => setReading(false)} />}
        <GlassButton
          size="md"
          tint={cfg.dark ? 0.22 : 0.36}
          icon={<PenLine />}
          iconPosition="start"
          onClick={() => setModal('quick-worry')}
        >
          先记下担忧
        </GlassButton>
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
    <ModalSheet title="先记下担忧" onClose={onClose}>
      <form className="space-y-4" onSubmit={e => void submit(e)}>
        <input
          autoFocus
          className={inputClass}
          aria-label="写一句担忧"
          placeholder="你在担心什么？先放这里，晚点再想"
          maxLength={600}
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <GlassButton
          type="submit"
          size="md"
          material="tinted"
          className="w-full bg-sage text-white"
          disabled={!text.trim() || action.busy}
        >
          存入寄存箱 · {worryTime}
        </GlassButton>
        <Feedback message={action.error} />
      </form>
    </ModalSheet>
  )
}
