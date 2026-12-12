import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Cloud, PenLine, Footprints } from 'lucide-react'
import type { AppSettings, EvidenceData } from '../domain/types'
import type { computeEvidenceSummary } from '../domain/evidence'
import { db } from '../storage/db'
import { useAppStore } from '../store/useAppStore'
import { WorryBox } from './worry-lab/WorryBox'
import { ThoughtRecordFlow } from './worry-lab/ThoughtRecordFlow'
import { CopingCards } from './anchor/CopingCards'
import { ExposureSection } from './exposure/ExposureSection'
import { SafetyBehaviorSection } from './exposure/SafetyBehaviorSection'

const sections = [
  ['worry', '担忧寄存', '稍后再想', Cloud],
  ['thought', '梳理想法', '核对事实', PenLine],
  ['exposure', '行动练习', '尝试小步骤', Footprints],
] as const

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
  const cards = useLiveQuery(() => db.copingCards.orderBy('createdAt').toArray(), []) ?? []

  return (
    <>
      {!immersive && (
        <>
          <h1 className="text-2xl font-semibold">练习</h1>
          <nav aria-label="练习模块" className="practice-nav">
            {sections.map(([key, title, detail, Icon]) => (
              <button key={key} onClick={() => go('practice', key)} aria-pressed={practiceSection === key}>
                <Icon size={23} strokeWidth={1.65} />
                <span>{title}</span>
                <small>{detail}</small>
              </button>
            ))}
          </nav>
        </>
      )}

      {practiceSection === 'worry' && <WorryBox items={data.worries} settings={settings} />}

      {practiceSection === 'thought' && (
        <>
          <div className="flex gap-2">
            {(
              [
                ['record', '思维记录'],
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
                  ['safety', '减少反复确认'],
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
