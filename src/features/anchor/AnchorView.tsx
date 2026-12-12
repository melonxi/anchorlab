import { ArrowLeft } from 'lucide-react'
import { getAmbience } from '../../domain/ambience'
import { useAppStore } from '../../store/useAppStore'
import type { AppSettings } from '../../domain/types'
import { WaveRider } from './WaveRider'
import { GroundingGuide } from './GroundingGuide'

export function AnchorView({ settings, minutes }: { settings: AppSettings; minutes: number }) {
  const { acuteMode, openAcute, closeAcute } = useAppStore()
  const cfg = getAmbience(settings.ambience)

  const navBtn = cfg.dark
    ? 'text-white/75 hover:bg-white/10 hover:text-white'
    : 'text-muted hover:bg-sage-light/80 hover:text-ink'

  return (
    <div className="min-h-dvh">
      <div className="flex min-h-14 items-center justify-start pt-[env(safe-area-inset-top)]">
        <button
          type="button"
          onClick={closeAcute}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm transition-colors ${navBtn}`}
        >
          <ArrowLeft size={17} />
          退出
        </button>
      </div>

      {acuteMode === 'grounding' ? (
        <GroundingGuide
          dark={cfg.dark}
          onSwitchBreath={() => openAcute('breath')}
          onDone={closeAcute}
        />
      ) : (
        <WaveRider
          minutes={minutes}
          settings={settings}
          onSwitchGrounding={() => openAcute('grounding')}
          onDone={closeAcute}
        />
      )}
    </div>
  )
}
