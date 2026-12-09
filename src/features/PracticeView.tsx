import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, Compass, X } from 'lucide-react'
import type { AppSettings, EvidenceData } from '../domain/types'
import type { computeEvidenceSummary } from '../domain/evidence'
import { db } from '../storage/db'
import { useAppStore, type PracticeSection } from '../store/useAppStore'
import { Card, SectionHeader, Subnav } from '../ui/primitives'
import { WorryBox } from './worry-lab/WorryBox'
import { ThoughtRecordFlow } from './worry-lab/ThoughtRecordFlow'
import { CopingCards } from './anchor/CopingCards'
import { ExposureSection } from './exposure/ExposureSection'
import { SafetyBehaviorSection } from './exposure/SafetyBehaviorSection'

const GUIDE_DISMISSED_KEY = 'anchorlab-practice-guide-dismissed'

const INFO_BY_SECTION: Record<PracticeSection, string> = {
  worry: '白天的担忧先放进寄存箱，等到约定的担忧时间再统一看。需要马上处理的现实问题不必延后。',
  thought: '用五个短问题看清想法背后的事实，并沉淀适合自己的应对语录；不必强迫自己往好处想。',
  exposure: '在日常安全范围内用小步骤检验具体预测，逐步减少安全行为。',
}

const STARTERS: readonly { prompt: string; target: PracticeSection; tag: string }[] = [
  { prompt: '我反复担心一件事，脑子停不下来', target: 'worry', tag: '担忧' },
  { prompt: '总冒出很吓人或自责的想法', target: 'thought', tag: '思维' },
  { prompt: '我一直在躲某个场景，或忍不住反复确认', target: 'exposure', tag: '行动' },
]

function loadGuideVisible() {
  try {
    return localStorage.getItem(GUIDE_DISMISSED_KEY) !== '1'
  } catch {
    return true
  }
}

export function PracticeView({
  data,
  summary,
  settings,
}: {
  data: EvidenceData
  summary: ReturnType<typeof computeEvidenceSummary>
  settings: AppSettings
}) {
  const { practiceSection, go, immersive } = useAppStore()
  const [thoughtTab, setThoughtTab] = useState<'record' | 'coping'>('record')
  const [exposureTab, setExposureTab] = useState<'ladders' | 'safety'>('ladders')
  const [showGuide, setShowGuide] = useState(loadGuideVisible)
  const cards = useLiveQuery(() => db.copingCards.orderBy('createdAt').toArray(), []) ?? []

  function setGuide(visible: boolean) {
    setShowGuide(visible)
    try {
      if (visible) localStorage.removeItem(GUIDE_DISMISSED_KEY)
      else localStorage.setItem(GUIDE_DISMISSED_KEY, '1')
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      {!immersive && (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <SectionHeader title="练习" info={INFO_BY_SECTION[practiceSection]} />
            </div>
            {!showGuide && (
              <button
                type="button"
                onClick={() => setGuide(true)}
                className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full bg-sage-light/80 px-2.5 py-1 text-xs font-medium text-sage hover:bg-sage-light"
              >
                <Compass size={13} />
                选哪个？
              </button>
            )}
          </div>

          {showGuide && (
            <Card className="space-y-2.5 !p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted">不确定从哪开始？按此刻最贴近你的选一个</p>
                <button
                  type="button"
                  aria-label="收起起点引导"
                  onClick={() => setGuide(false)}
                  className="grid size-7 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="space-y-1.5">
                {STARTERS.map(item => (
                  <button
                    key={item.target}
                    type="button"
                    onClick={() => {
                      go('practice', item.target)
                      setGuide(false)
                    }}
                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-sage-light"
                  >
                    <span>{item.prompt}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-sage">
                      {item.tag}
                      <ArrowRight size={13} />
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          )}

          <Subnav
            label="练习模块"
            items={[
              ['worry', '担忧'],
              ['thought', '思维'],
              ['exposure', '行动'],
            ]}
            selected={practiceSection}
            onChange={s => go('practice', s as PracticeSection)}
          />
        </>
      )}

      {practiceSection === 'worry' && <WorryBox items={data.worries} settings={settings} />}

      {practiceSection === 'thought' && (
        <>
          <div className="flex gap-2">
            {(
              [
                ['record', '思维重构'],
                ['coping', '应对卡'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={thoughtTab === k}
                onClick={() => setThoughtTab(k)}
                className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                  thoughtTab === k ? 'bg-sage-light text-sage' : 'text-muted hover:bg-card'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {thoughtTab === 'record' ? (
            <ThoughtRecordFlow records={data.thoughtRecords} />
          ) : (
            <CopingCards cards={cards} summary={summary} />
          )}
        </>
      )}

      {practiceSection === 'exposure' && (
        <>
          {!immersive && (
            <div className="flex gap-2">
              {(
                [
                  ['ladders', '暴露练习'],
                  ['safety', '安全行为'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={exposureTab === k}
                  onClick={() => setExposureTab(k)}
                  className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                    exposureTab === k ? 'bg-sage-light text-sage' : 'text-muted hover:bg-card'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {exposureTab === 'ladders' ? (
            <ExposureSection
              ladders={data.exposureLadders}
              behaviors={data.safetyBehaviors}
              trials={data.exposureTrials}
            />
          ) : (
            <SafetyBehaviorSection items={data.safetyBehaviors} />
          )}
        </>
      )}
    </>
  )
}
