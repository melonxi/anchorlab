import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Cloud, PenLine, Footprints } from 'lucide-react'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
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
          <div className="flex">
            <GlassTabs
              aria-label="梳理想法工具"
              size="md"
              value={thoughtTab}
              onValueChange={setThoughtTab}
              options={[
                { value: 'record', label: '思维记录' },
                { value: 'coping', label: '应对卡' },
              ]}
              className="border border-white/75 bg-white/55 shadow-[0_6px_20px_rgba(24,52,46,0.06)] backdrop-blur-md"
              highlightClassName="bg-white shadow-sm"
            />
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
            <div className="flex">
              <GlassTabs
                aria-label="行动练习工具"
                size="md"
                value={exposureTab}
                onValueChange={setExposureTab}
                options={[
                  { value: 'ladders', label: '暴露练习' },
                  { value: 'safety', label: '减少反复确认' },
                ]}
                className="border border-white/75 bg-white/55 shadow-[0_6px_20px_rgba(24,52,46,0.06)] backdrop-blur-md"
                highlightClassName="bg-white shadow-sm"
              />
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
