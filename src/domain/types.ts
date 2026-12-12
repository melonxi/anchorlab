import type { Direction, DailyStep, Reflection } from './forward'
import type { AnxietyProfileId } from './anxietyProfile'
export interface WaveSample {
  offsetSec: number
  level: number
}

export type OutcomeResult = 'did_not_happen' | 'milder' | 'happened_coped' | 'unclear'

export type AmbienceTheme = 'mist' | 'snow' | 'ocean' | 'spotlight' | 'night'

export type InnerVoiceId = 'worrier' | 'critic' | 'victim' | 'perfectionist'

export interface WaveSession {
  id: string
  createdAt: number
  durationSec: number
  samples: WaveSample[]
  startLevel?: number
  peakLevel?: number
  endLevel?: number
  prediction?: string
  outcomeResult?: OutcomeResult
}

export interface CopingCard {
  sourceId?: string
  id: string
  text: string
  createdAt: number
}

export interface WorryItem {
  id: string
  createdAt: number
  text: string
  status: 'parked' | 'actionable' | 'defused' | 'resolved'
  nextStep?: string
  processedAt?: number
}

export interface ThoughtRecord {
  worryId?: string
  id: string
  createdAt: number
  situation: string
  thought: string
  beliefBefore?: number
  anxietyBefore?: number
  distortionIds: string[]
  innerVoice?: InnerVoiceId
  evidenceFor: string
  evidenceAgainst: string
  worstCase?: string
  realisticProbability?: number
  copingPlan?: string
  balancedThought: string
  beliefAfter?: number
  anxietyAfter?: number
}

export interface ExposureStep {
  id: string
  text: string
  /** Unified 0–10 anxiety scale (legacy 0–100 values normalized cleanly in UI) */
  targetSuds: number
  completedCount: number
}

export interface ExposureLadder {
  directionId?: string
  id: string
  createdAt: number
  title: string
  steps: ExposureStep[]
  guided?: boolean
}

export interface ExposureTrial {
  originalTask?: string
  direction?: string
  directionId?: string
  dayId?: string
  id: string
  createdAt: number
  kind: 'exposure' | 'behavioral_experiment'
  ladderId?: string
  stepId?: string
  task: string
  prediction: string
  predictedProbability: number
  safetyBehavior?: string
  durationSec: number
  startLevel: number
  peakLevel: number
  endLevel: number
  retreatCount?: number
  actualOutcome: string
  copingNote?: string
  outcomeResult: OutcomeResult
  takeaway: string
}

export interface SafetyBehaviorItem {
  id: string
  createdAt: number
  text: string
  delayMin: number
  resistedCount: number
  lastResistedAt?: number
}

export interface BaselineSession {
  id: string
  createdAt: number
  type: 'pmr' | 'breathing' | 'mindfulness' | 'grounding'
  sensesNoticed?: number
  durationSec: number
  preTension?: number
  postTension?: number
  pmr?: {
    mode: 'active' | 'passive'
    region?: import('./catalogs').PmrRegionId
    completed: import('./catalogs').PmrRegionId[]
    status: 'complete' | 'partial' | 'attempt'
  }
}

export interface DailyBodyCheckin {
  /** YYYY-MM-DD local date key */
  id: string
  createdAt: number
  exercise: boolean
  lowCaffeine: boolean
  goodSleep: boolean
}

export interface AppSettings {
  id: 'app'
  worryTime: string
  worryDurationMin: number
  soundEnabled: boolean
  ambience?: AmbienceTheme
  level4Cue?: string
  worryNotifyEnabled?: boolean
  anxietyProfiles?: AnxietyProfileId[]
}

export interface EvidenceData {
  directions: Direction[]
  dailySteps: DailyStep[]
  reflections: Reflection[]
  waveSessions: WaveSession[]
  worries: WorryItem[]
  thoughtRecords: ThoughtRecord[]
  exposureLadders: ExposureLadder[]
  exposureTrials: ExposureTrial[]
  safetyBehaviors: SafetyBehaviorItem[]
  baselineSessions: BaselineSession[]
  dailyCheckins: DailyBodyCheckin[]
}

export const OUTCOME_LABEL: Record<OutcomeResult, string> = {
  did_not_happen: '没有发生',
  milder: '比预期轻',
  happened_coped: '确实发生了',
  unclear: '还不能判断',
}

/** Normalize legacy 0–100 ladder difficulty ratings to unified 0–10 Bourne scale */
export function normalizeAnxiety10(value: number): number {
  if (!Number.isFinite(value)) return 5
  if (value > 10) return Math.min(10, Math.max(1, Math.round(value / 10)))
  return Math.min(10, Math.max(0, Math.round(value)))
}
