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
  Anchor,
} from 'lucide-react'
import { getGlassEngine } from '@/components/liquid-glass/engine'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import { GlassToaster, toast as glassToast } from '@/components/liquid-glass/glass-toast'
import { AMBIENCE_THEMES, getAmbience } from './domain/ambience'
import { db, DEFAULT_SETTINGS, ensureInitialSeed, getEvidence } from './storage/db'
import { computeEvidenceSummary, EMPTY_EVIDENCE, todayKey } from './domain/evidence'
import { useAppStore, type HomeSection, type Tab } from './store/useAppStore'
import { AmbienceBackground } from './ui/AmbienceBackground'
import { GlassPillSelect } from './ui/GlassPillSelect'
import { SettingsModal } from './ui/SettingsModal'
import { Feedback } from './ui/primitives'
import { HomeView, QuickWorryModal } from './features/home/HomeView'
import { AnchorView } from './features/anchor/AnchorView'
import { EvidenceView } from './features/evidence/EvidenceView'

const PmrBodyView = lazy(() => import('./features/exposure/PmrBodyView').then((m) => ({ default: m.PmrBodyView })))
const PracticeView = lazy(() => import('./features/PracticeView').then((m) => ({ default: m.PracticeView })))

const TAB_OPTIONS = [
  { value: 'home' as Tab, label: '此刻', icon: <Waves strokeWidth={1.8} /> },
  { value: 'practice' as Tab, label: '向前', icon: <Compass strokeWidth={1.8} /> },
  { value: 'evidence' as Tab, label: '回望', icon: <ChartNoAxesColumnIncreasing strokeWidth={1.8} /> },
] as const

const HOME_MODE_OPTIONS = [
  { value: 'breath' as HomeSection, label: '呼吸', icon: <Wind strokeWidth={1.8} /> },
  { value: 'pmr' as HomeSection, label: '肌肉放松', icon: <Hand strokeWidth={1.8} /> },
  { value: 'grounding' as HomeSection, label: '感官着陆', icon: <ScanFace strokeWidth={1.8} /> },
] as const

const SCENE_OPTIONS = AMBIENCE_THEMES.map((t) => ({
  value: t.id,
  label: t.name,
  detail: t.mood,
}))

export default function App() {
  const { tab, homeSection, practiceSection, acuteMode, go, setHomeSection, modal, setModal, immersive } =
    useAppStore()
  const [storageError, setStorageError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [minutes, setMinutes] = useState(3)

  useEffect(() => {
    void ensureInitialSeed().catch(() => setStorageError(true))
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [tab, homeSection, practiceSection, acuteMode, immersive])

  const data = useLiveQuery(() => getEvidence().catch(() => EMPTY_EVIDENCE), [], EMPTY_EVIDENCE)
  const storedSettings = useLiveQuery(() => db.settings.get('app').catch(() => undefined), [], DEFAULT_SETTINGS)
  const settings = { ...DEFAULT_SETTINGS, ...storedSettings }

  const ambience = settings.ambience ?? 'mist'
  const showAmbience = tab === 'home' || acuteMode !== null
  const cfg = getAmbience(ambience)
  const darkAtmosphere = showAmbience && cfg.dark

  // Keep root background, theme attributes, and Liquid Glass WebGL luminance in sync with dark mindscapes
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark-scene', darkAtmosphere)
    root.classList.toggle('dark', darkAtmosphere)
    root.dataset.theme = darkAtmosphere ? 'dark' : 'light'
    // Wake the Liquid Glass engine after styles settle so surface luminance & tone repaint immediately
    const id = requestAnimationFrame(() => {
      getGlassEngine()?.wake()
    })
    return () => {
      cancelAnimationFrame(id)
    }
  }, [darkAtmosphere, ambience])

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
        glassToast.info('通知未送达', { description: '请检查浏览器通知权限' })
      }
    }
    void check()
    const id = window.setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [settings.worryNotifyEnabled, settings.worryTime, data.worries])

  function navigate(target: Tab) {
    if (target !== tab) go(target)
  }

  const toaster = (
    <GlassToaster
      side="top"
      align="center"
      offset={16}
      gather={false}
      labels={{ less: '收起', clear: '清除' }}
      aria-label="通知"
    />
  )

  if (acuteMode) {
    return (
      <div className={`relative mx-auto min-h-dvh w-full max-w-lg px-4 sm:px-6 ${cfg.dark ? 'dark-scene' : ''}`}>
        <AmbienceBackground theme={ambience} />
        <div className="relative z-10">
          <AnchorView minutes={minutes} settings={settings} />
        </div>
        {toaster}
      </div>
    )
  }

  const home = tab === 'home'
  const navTrackClass = darkAtmosphere
    ? 'border border-white/15 bg-white/10 shadow-[0_10px_32px_rgba(0,0,0,0.35)] backdrop-blur-xl'
    : 'border border-white/75 bg-white/55 shadow-[0_8px_28px_rgba(24,52,46,0.09)] backdrop-blur-xl'

  return (
    <div className={`shell ${darkAtmosphere ? 'dark-scene' : ''} ${home ? 'home' : 'journal'}`}>
      {home && <AmbienceBackground theme={ambience} />}

      {!immersive && (
        <header className="mast">
          <button type="button" className="brand" onClick={() => setHomeSection('breath')} aria-label="澄锚首页">
            <span className="brand-mark">
              <Anchor size={20} strokeWidth={1.8} />
            </span>
            澄锚
          </button>

          <div className="desktop-nav">
            <GlassTabs
              aria-label="主导航"
              size="md"
              value={tab}
              onValueChange={navigate}
              options={TAB_OPTIONS}
              className={navTrackClass}
              highlightClassName="bg-white/95 shadow-sm dark:bg-white/22"
            />
          </div>

          <div className="tools">
            {home && (
              <GlassPillSelect
                ariaLabel="切换背景"
                size="md"
                align="end"
                value={cfg.id}
                options={SCENE_OPTIONS}
                icon={<Mountain size={16} />}
                renderValue={(sel) => sel?.label ?? cfg.name}
                onValueChange={(nextId) => {
                  const selected = AMBIENCE_THEMES.find((t) => t.id === nextId)
                  if (selected) {
                    void db.settings.update('app', { ambience: selected.id }).catch(() => setStorageError(true))
                  }
                }}
              />
            )}
            <GlassButton
              size="md"
              tint={darkAtmosphere ? 0.2 : 0.35}
              aria-label="设置"
              className="w-10 !px-0"
              onClick={() => setModal('settings')}
            >
              <Settings2 />
            </GlassButton>
          </div>
        </header>
      )}

      <main key={revision} className={`relative z-10 mx-auto px-4 ${home ? 'max-w-lg' : 'max-w-2xl space-y-5'}`}>
        {home && !immersive && (
          <div className="modes-wrap">
            <GlassTabs
              aria-label="放松方式"
              size="lg"
              value={homeSection}
              onValueChange={setHomeSection}
              options={HOME_MODE_OPTIONS}
              className={`max-w-full ${navTrackClass}`}
              highlightClassName="bg-white/95 shadow-sm dark:bg-white/22"
            />
          </div>
        )}

        {storageError && <Feedback message="无法开启本地存储，记录可能无法保存。" />}

        {tab === 'home' && homeSection === 'breath' && (
          <HomeView
            minutes={minutes}
            setMinutes={setMinutes}
            ambience={ambience}
            soundEnabled={settings.soundEnabled}
          />
        )}

        <Suspense
          fallback={
            <div role="status" className="p-6 text-center text-sm opacity-75">
              载入练习…
            </div>
          }
        >
          {tab === 'home' && homeSection === 'pmr' && (
            <PmrBodyView settings={settings} />
          )}

          {tab === 'practice' && <PracticeView data={data} settings={settings} />}

          {tab === 'evidence' && <EvidenceView data={data} summary={computeEvidenceSummary(data)} settings={settings} />}
        </Suspense>
      </main>

      {!immersive && (
        <div className="mobile-dock">
          <GlassTabs
            aria-label="主导航"
            size="lg"
            value={tab}
            onValueChange={navigate}
            options={TAB_OPTIONS}
            className={
              darkAtmosphere
                ? 'border border-white/18 bg-[#121820]/75 shadow-[0_14px_38px_rgba(0,0,0,0.48)] backdrop-blur-2xl'
                : 'border border-white/80 bg-white/75 shadow-[0_12px_36px_rgba(24,52,46,0.14)] backdrop-blur-2xl'
            }
            highlightClassName="bg-white shadow-sm dark:bg-white/22"
          />
        </div>
      )}

      {modal === 'settings' && (
        <SettingsModal
          onReplace={() => {
            setRevision((n) => n + 1)
            setMinutes(3)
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
          onSaved={() => {
            glassToast.success('已存入寄存箱', { description: `留到 ${settings.worryTime} 再处理` })
          }}
        />
      )}

      {toaster}
    </div>
  )
}
