import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChartNoAxesColumnIncreasing, Compass, Settings2, Waves } from 'lucide-react'
import { getAmbience } from './domain/ambience'
import { db, DEFAULT_SETTINGS, ensureInitialSeed, getEvidence } from './storage/db'
import { computeEvidenceSummary, EMPTY_EVIDENCE } from './domain/evidence'
import { useAppStore, type HomeSection, type Tab } from './store/useAppStore'
import { AmbienceBackground } from './ui/AmbienceBackground'
import { SettingsModal } from './ui/SettingsModal'
import { Feedback } from './ui/primitives'
import { HomeView, QuickWorryModal } from './features/home/HomeView'
import { AnchorView } from './features/anchor/AnchorView'
import { GroundingGuide } from './features/anchor/GroundingGuide'
import { PmrBodyView } from './features/exposure/PmrBodyView'
import { PracticeView } from './features/PracticeView'
import { EvidenceView } from './features/evidence/EvidenceView'

const TABS = [
  ['home', '此刻', Waves],
  ['practice', '练习', Compass],
  ['evidence', '记录', ChartNoAxesColumnIncreasing],
] as const

const HOME_MODES: readonly (readonly [HomeSection, string])[] = [
  ['breath', '呼吸'],
  ['pmr', '渐进放松'],
  ['grounding', '着陆'],
]

export default function App() {
  const { tab, homeSection, practiceSection, acuteMode, go, setHomeSection, openAcute, modal, setModal, immersive } =
    useAppStore()
  const [storageError, setStorageError] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    void ensureInitialSeed().catch(() => setStorageError(true))
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, homeSection, practiceSection, acuteMode])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 2800)
    return () => clearTimeout(id)
  }, [toast])

  const data = useLiveQuery(() => getEvidence().catch(() => EMPTY_EVIDENCE), [], EMPTY_EVIDENCE)
  const storedSettings = useLiveQuery(() => db.settings.get('app').catch(() => undefined), [], DEFAULT_SETTINGS)
  const settings = { ...DEFAULT_SETTINGS, ...storedSettings }

  // Gentle browser notification when worryTime arrives (only if opted in and parked worries exist)
  useEffect(() => {
    if (!settings.worryNotifyEnabled) return
    const check = () => {
      const parkedCount = data.worries.filter(w => w.status === 'parked').length
      if (!parkedCount) return
      const now = new Date()
      const [h, m] = settings.worryTime.split(':').map(Number)
      if (Number.isNaN(h) || Number.isNaN(m)) return
      const nowMin = now.getHours() * 60 + now.getMinutes()
      const targetMin = h * 60 + m
      if (nowMin < targetMin || nowMin > targetMin + 30) return
      const key = `anchorlab-worry-notified-${now.toISOString().slice(0, 10)}`
      try {
        if (localStorage.getItem(key)) return
        localStorage.setItem(key, '1')
      } catch {
        return
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification('担忧时间到了', {
          body: `寄存箱里有 ${parkedCount} 条担忧，可以花 ${settings.worryDurationMin} 分钟集中处理。`,
        })
      }
    }
    check()
    const id = window.setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [settings.worryNotifyEnabled, settings.worryTime, settings.worryDurationMin, data.worries])
  const ambience = settings.ambience ?? 'mist'
  const showAmbience = tab === 'home' || acuteMode !== null
  const cfg = getAmbience(ambience)
  const darkAtmosphere = showAmbience && cfg.dark
  const summary = computeEvidenceSummary(data)

  function navigate(target: Tab) {
    if (target !== tab) go(target)
  }

  if (acuteMode) {
    return (
      <div className="relative mx-auto min-h-dvh w-full max-w-lg px-4 sm:px-6">
        <AmbienceBackground theme={ambience} />
        <div className="relative z-10">
          <AnchorView settings={settings} />
        </div>
      </div>
    )
  }

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-lg px-4 pb-28 sm:px-6">
      {showAmbience && <AmbienceBackground theme={ambience} />}

      <header
        className={`relative z-10 flex min-h-14 items-center pt-[env(safe-area-inset-top)] ${
          tab === 'home' && homeSection === 'breath' ? '' : 'mb-2'
        }`}
      >
        {tab === 'home' && !immersive ? (
          <div className="grid w-full grid-cols-[2.5rem_1fr_2.5rem] items-center">
            <span aria-hidden="true" />
            <nav aria-label="放松方式" className="flex items-center justify-center gap-5">
              {HOME_MODES.map(([key, label]) => {
                const active = homeSection === key
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setHomeSection(key)}
                    className={`relative py-2 text-sm transition-colors ${
                      active
                        ? darkAtmosphere
                          ? 'font-semibold text-white'
                          : 'font-semibold text-ink'
                        : darkAtmosphere
                          ? 'font-normal text-white/50 hover:text-white/80'
                          : 'font-normal text-muted/75 hover:text-ink'
                    }`}
                  >
                    {label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-1/2 -bottom-0.5 h-1 w-1 -translate-x-1/2 rounded-full ${
                          darkAtmosphere ? 'bg-white/85' : 'bg-sage'
                        }`}
                      />
                    )}
                  </button>
                )
              })}
            </nav>
            <button
              type="button"
              className={`grid size-10 place-items-center rounded-xl transition-colors ${
                darkAtmosphere
                  ? 'text-white/70 hover:bg-white/10 hover:text-white'
                  : 'text-muted hover:bg-sage-light/80 hover:text-ink'
              }`}
              onClick={() => setModal('settings')}
              aria-label="设置"
            >
              <Settings2 size={18} />
            </button>
          </div>
        ) : (
          <div className="flex w-full justify-end">
            {!immersive && (
              <button
                type="button"
                className={`grid size-10 place-items-center rounded-xl transition-colors ${
                  darkAtmosphere
                    ? 'text-white/70 hover:bg-white/10 hover:text-white'
                    : 'text-muted hover:bg-sage-light/80 hover:text-ink'
                }`}
                onClick={() => setModal('settings')}
                aria-label="设置"
              >
                <Settings2 size={18} />
              </button>
            )}
          </div>
        )}
      </header>

      <main className="relative z-10 space-y-4">
        {storageError && <Feedback message="无法开启本地存储，记录可能无法保存。" />}

        {tab === 'home' && homeSection === 'breath' && <HomeView toast={toast} ambience={ambience} />}

        {tab === 'home' && homeSection === 'pmr' && <PmrBodyView settings={settings} darkAtmosphere={darkAtmosphere} />}

        {tab === 'home' && homeSection === 'grounding' && (
          <GroundingGuide
            dark={darkAtmosphere}
            embedded
            onSwitchBreath={() => openAcute('breath')}
            onDone={() => setHomeSection('breath')}
          />
        )}

        {tab === 'practice' && <PracticeView data={data} summary={summary} settings={settings} />}

        {tab === 'evidence' && <EvidenceView data={data} summary={summary} settings={settings} />}
      </main>

      {!immersive && (
        <nav
          aria-label="主导航"
          className={`fixed inset-x-0 bottom-0 z-20 mx-auto grid w-full max-w-lg grid-cols-3 gap-1 border px-3 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur-md transition-colors sm:bottom-4 sm:w-[calc(100%-2rem)] sm:rounded-2xl ${
            darkAtmosphere
              ? 'border-white/12 bg-black/35 shadow-[0_-6px_32px_rgba(0,0,0,0.3)]'
              : 'border-line/80 bg-card/85 shadow-[0_-6px_32px_#27332b0a]'
          }`}
        >
          {TABS.map(([key, label, Icon]) => {
            const active = tab === key
            return (
              <button
                type="button"
                key={key}
                onClick={() => navigate(key)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? darkAtmosphere
                      ? 'bg-white/14 text-white'
                      : 'bg-sage-light/90 text-sage'
                    : darkAtmosphere
                      ? 'text-white/60 hover:bg-white/8 hover:text-white/90'
                      : 'text-muted hover:bg-canvas/70'
                }`}
              >
                <Icon size={18} strokeWidth={1.7} />
                {label}
              </button>
            )
          })}
        </nav>
      )}

      {modal === 'settings' && <SettingsModal settings={settings} onClose={() => setModal(null)} />}
      {modal === 'quick-worry' && (
        <QuickWorryModal
          worryTime={settings.worryTime}
          onClose={() => setModal(null)}
          onSaved={() => setToast(`已寄存，留到 ${settings.worryTime}`)}
        />
      )}
    </div>
  )
}
