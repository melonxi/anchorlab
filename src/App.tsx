import { lazy, Suspense, useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChartNoAxesColumnIncreasing,
  Compass,
  Settings2,
  Waves,
  Wind,
  ScanFace,
  Hand,
  Mountain,
  ChevronDown,
  Anchor,
} from 'lucide-react'
import { AMBIENCE_THEMES, getAmbience } from './domain/ambience'
import { db, DEFAULT_SETTINGS, ensureInitialSeed, getEvidence } from './storage/db'
import { computeEvidenceSummary, EMPTY_EVIDENCE, todayKey } from './domain/evidence'
import { useAppStore, type Tab } from './store/useAppStore'
import { AmbienceBackground } from './ui/AmbienceBackground'
import { SettingsModal } from './ui/SettingsModal'
import { Feedback } from './ui/primitives'
import { HomeView, QuickWorryModal } from './features/home/HomeView'
import { AnchorView } from './features/anchor/AnchorView'
import { GroundingGuide } from './features/anchor/GroundingGuide'
import { EvidenceView } from './features/evidence/EvidenceView'

const PmrBodyView = lazy(() => import('./features/exposure/PmrBodyView').then((m) => ({ default: m.PmrBodyView })))
const PracticeView = lazy(() => import('./features/PracticeView').then((m) => ({ default: m.PracticeView })))

const TABS = [
  ['home', '此刻', Waves],
  ['practice', '练习', Compass],
  ['evidence', '记录', ChartNoAxesColumnIncreasing],
] as const

const HOME_MODES = [
  ['breath', '呼吸', Wind],
  ['pmr', '肌肉放松', Hand],
  ['grounding', '感官着陆', ScanFace],
] as const

export default function App() {
  const { tab, homeSection, practiceSection, acuteMode, go, setHomeSection, openAcute, modal, setModal, immersive } =
    useAppStore()
  const [storageError, setStorageError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [minutes, setMinutes] = useState(3)
  const [toast, setToast] = useState('')

  useEffect(() => {
    void ensureInitialSeed().catch(() => setStorageError(true))
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, homeSection, practiceSection, acuteMode, immersive])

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
    const check = async () => {
      const parkedCount = data.worries.filter((w) => w.status === 'parked').length
      if (!parkedCount) return
      const now = new Date()
      const [h, m] = settings.worryTime.split(':').map(Number)
      if (Number.isNaN(h) || Number.isNaN(m)) return
      const nowMin = now.getHours() * 60 + now.getMinutes()
      const targetMin = h * 60 + m
      if (nowMin < targetMin || nowMin > targetMin + 30) return
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      const key = 'anchorlab-last-reminder'
      const date = todayKey(now)
      try {
        if (localStorage.getItem(key) === date) return
        const title = '澄锚'
        const options = { body: '到了约定的练习时间。', tag: key }
        const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
        if (registration?.active && registration.showNotification) await registration.showNotification(title, options)
        else new Notification(title, options)
        localStorage.setItem(key, date)
      } catch {
        // Browsers may restrict notifications even with permission granted.
        setToast('通知未送达，请检查浏览器权限')
      }
    }
    void check()
    const id = window.setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [settings.worryNotifyEnabled, settings.worryTime, data.worries])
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
      <div className={`relative mx-auto min-h-dvh w-full max-w-lg px-4 sm:px-6 ${cfg.dark ? 'dark-scene' : ''}`}>
        <AmbienceBackground theme={ambience} />
        <div className="relative z-10">
          <AnchorView minutes={minutes} settings={settings} />
        </div>
      </div>
    )
  }

  const home = tab === 'home'
  return (
    <div className={`shell ${darkAtmosphere ? 'dark-scene' : ''} ${home ? 'home' : 'journal'}`}>
      {home && <AmbienceBackground theme={ambience} />}
      {!immersive && (
        <header className="mast">
          <button className="brand" onClick={() => setHomeSection('breath')} aria-label="澄锚首页">
            <span>
              <Anchor size={22} strokeWidth={1.7} />
            </span>
            澄锚
          </button>
          <nav aria-label="主导航" className="primary">
            {TABS.map(([key, label, Icon]) => (
              <button key={key} onClick={() => navigate(key)} aria-current={key === tab ? 'page' : undefined}>
                <Icon size={19} strokeWidth={1.8} />
                {label}
              </button>
            ))}
          </nav>
          <div className="tools">
            {home && (
              <label className="scene-picker">
                <Mountain size={17} />
                {cfg.name}
                <ChevronDown size={14} />
                <select
                  aria-label="背景"
                  value={cfg.id}
                  onChange={(e) => {
                    const selected = AMBIENCE_THEMES.find((t) => t.id === e.target.value)
                    if (selected)
                      void db.settings.update('app', { ambience: selected.id }).catch(() => setStorageError(true))
                  }}
                >
                  {AMBIENCE_THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button onClick={() => setModal('settings')} aria-label="设置">
              <Settings2 size={21} />
            </button>
          </div>
        </header>
      )}
      <main key={revision} className={`relative z-10 mx-auto px-4 ${home ? 'max-w-lg' : 'max-w-2xl space-y-5'}`}>
        {home && !immersive && (
          <nav className="modes" aria-label="放松方式">
            {HOME_MODES.map(([key, label, Icon]) => (
              <button key={key} aria-pressed={homeSection === key} onClick={() => setHomeSection(key)}>
                <Icon size={18} strokeWidth={1.8} />
                {label}
              </button>
            ))}
          </nav>
        )}
        {storageError && <Feedback message="无法开启本地存储，记录可能无法保存。" />}

        {tab === 'home' && homeSection === 'breath' && (
          <HomeView minutes={minutes} setMinutes={setMinutes} toast={toast} ambience={ambience} />
        )}

        <Suspense
          fallback={
            <div role="status" className="p-6 text-center">
              载入练习…
            </div>
          }
        >
          {tab === 'home' && homeSection === 'pmr' && (
            <PmrBodyView settings={settings} darkAtmosphere={darkAtmosphere} />
          )}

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
        </Suspense>
      </main>

      {modal === 'settings' && (
        <SettingsModal
          onReplace={() => {
            setRevision((n) => n + 1)
            setMinutes(3)
            setToast('')
            setHomeSection('breath')
          }}
          settings={settings}
          onClose={() => setModal(null)}
        />
      )}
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
