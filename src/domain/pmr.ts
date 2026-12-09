import { PASSIVE_PMR_ORDER, PMR_SEQUENCE, type PmrRegion } from './catalogs'

export type PmrPhase = 'tense' | 'release'
export type PmrMode = 'active' | 'passive'

export const PASSIVE_STEP_SEC = 15
export const INTRO_BREATH_COUNT = 3
export const INTRO_BREATH_SEC = 8 // 3s inhale + 5s slow exhale per opening breath
export const CLOSING_WAVE_SEC = 15

export interface PmrStepState {
  phase: PmrPhase
  phaseProgress: number
  remainingSec: number
  completed: boolean
}

export function evaluatePmrStep(stepElapsedSec: number, region: PmrRegion, mode: PmrMode = 'active'): PmrStepState {
  const safe = Math.max(0, Number.isFinite(stepElapsedSec) ? stepElapsedSec : 0)

  if (mode === 'passive') {
    if (safe >= PASSIVE_STEP_SEC) {
      return { phase: 'release', phaseProgress: 1, remainingSec: 0, completed: true }
    }
    return {
      phase: 'release',
      phaseProgress: safe / PASSIVE_STEP_SEC,
      remainingSec: PASSIVE_STEP_SEC - safe,
      completed: false,
    }
  }

  const total = region.tenseSec + region.releaseSec
  if (safe >= total) {
    return { phase: 'release', phaseProgress: 1, remainingSec: 0, completed: true }
  }

  if (safe < region.tenseSec) {
    return {
      phase: 'tense',
      phaseProgress: safe / region.tenseSec,
      remainingSec: region.tenseSec - safe,
      completed: false,
    }
  }

  const releaseElapsed = safe - region.tenseSec
  return {
    phase: 'release',
    phaseProgress: releaseElapsed / region.releaseSec,
    remainingSec: region.releaseSec - releaseElapsed,
    completed: false,
  }
}

export function getPmrSequence(mode: PmrMode): readonly PmrRegion[] {
  if (mode === 'active') return PMR_SEQUENCE
  const map = new Map(PMR_SEQUENCE.map(r => [r.id, r]))
  return PASSIVE_PMR_ORDER.map(id => map.get(id)!).filter(Boolean)
}

export function totalPmrDurationSec(mode: PmrMode = 'active') {
  const seq = getPmrSequence(mode)
  const intro = INTRO_BREATH_COUNT * INTRO_BREATH_SEC
  const body =
    mode === 'active'
      ? seq.reduce((sum, r) => sum + r.tenseSec + r.releaseSec, 0)
      : seq.length * PASSIVE_STEP_SEC
  return intro + body + CLOSING_WAVE_SEC
}
