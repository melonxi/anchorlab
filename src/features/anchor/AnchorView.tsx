import { enableAudio } from '../../audio/synth'
import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { useAppStore } from '../../store/useAppStore'
import type { AppSettings } from '../../domain/types'
import { WaveRider } from './WaveRider'
import { GroundingGuide } from './GroundingGuide'

export function AnchorView({ settings, minutes }: { settings: AppSettings; minutes: number }) {
  const { acuteMode, openAcute, closeAcute } = useAppStore()
  const grounding = acuteMode === 'grounding'
  // Keep both sessions mounted once visited. WaveRider pauses before switching out.
  const [hasGrounding, setHasGrounding] = useState(grounding)
  const [hasBreath, setHasBreath] = useState(!grounding)

  function showGrounding() {
    setHasGrounding(true)
    openAcute('grounding')
  }

  function finishBreath() {
    if (!hasGrounding) return closeAcute()
    setHasBreath(false)
    showGrounding()
  }

  return (
    <div className="min-h-dvh">
      {hasGrounding && (
        <div hidden={!grounding}>
          <GroundingGuide
            active={grounding}
            soundEnabled={settings.soundEnabled}
            hasBreath={hasBreath}
            onSwitchBreath={() => {
              if (!hasBreath && settings.soundEnabled) enableAudio()
              setHasBreath(true)
              openAcute('breath')
            }}
            onDone={closeAcute}
          />
        </div>
      )}
      {hasBreath && (
        <div hidden={grounding}>
          <div className="flex min-h-14 items-center justify-start pt-[max(0.5rem,env(safe-area-inset-top))]">
            <GlassButton size="md" tint={0.32} icon={<ArrowLeft />} iconPosition="start" onClick={finishBreath}>
              {hasGrounding ? '结束呼吸并返回' : '退出'}
            </GlassButton>
          </div>
          <WaveRider
            minutes={minutes}
            settings={settings}
            onSwitchGrounding={showGrounding}
            onDone={finishBreath}
          />
        </div>
      )}
    </div>
  )
}
