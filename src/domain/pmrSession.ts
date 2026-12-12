import type { PmrRegionId } from './catalogs'
import {
  CLOSING_WAVE_SEC,
  PASSIVE_STEP_SEC,
  getPmrSequence,
  INTRO_BREATH_COUNT,
  INTRO_BREATH_SEC,
  type PmrMode,
} from './pmr'

export const PREP_SEC = 5
export const INTRO_SEC = INTRO_BREATH_COUNT * INTRO_BREATH_SEC
type Stage = 'intro' | 'prepare' | 'active' | 'scan' | 'wave' | 'reflect'
export interface PmrSession {
  mode: PmrMode
  single: boolean
  index: number
  stage: Stage
  elapsed: number
  total: number
  paused: boolean
  countdown: number
  extra: boolean
  completed: PmrRegionId[]
  startedAt: number
  previous?: Stage
}

export function startPmr(mode: PmrMode, single: boolean, index: number): PmrSession {
  return {
    mode,
    single,
    index: single ? index : 0,
    stage: single ? 'prepare' : 'intro',
    elapsed: 0,
    total: 0,
    paused: false,
    countdown: 0,
    extra: false,
    completed: [],
    startedAt: Date.now(),
  }
}

type Action =
  | { type: 'tick'; dt: number }
  | { type: 'select'; index: number }
  | { type: 'pause' | 'resume' | 'skip' | 'repeat' | 'finish' | 'return' | 'wave' }

function enter(s: PmrSession, stage: Stage): PmrSession {
  return { ...s, stage, paused: false, elapsed: 0, countdown: 0, extra: stage === 'scan' ? false : s.extra }
}

function advance(s: PmrSession, skipped: boolean): PmrSession {
  if (s.extra) return enter(s, 'scan')
  if (s.single) return skipped ? finish(s) : enter(s, 'reflect')
  if (s.index + 1 === getPmrSequence(s.mode).length) return enter(s, s.mode === 'active' ? 'scan' : 'wave')
  return enter({ ...s, index: s.index + 1 }, skipped ? 'prepare' : 'active')
}

function finish(s: PmrSession): PmrSession {
  return { ...s, stage: 'reflect', previous: s.stage, paused: false, countdown: 0 }
}

export function updatePmr(s: PmrSession, action: Action): PmrSession {
  switch (action.type) {
    case 'finish':
      return finish(s)
    case 'return':
      return s.previous ? { ...s, stage: s.previous, previous: undefined, paused: s.previous !== 'scan' } : s
    case 'pause':
      return { ...s, paused: true, countdown: 0 }
    case 'resume':
      return { ...s, paused: false, countdown: 3 }
    case 'repeat':
      return enter(s, 'prepare')
    case 'select':
      if (action.index === s.index && s.stage !== 'scan') return s
      return enter({ ...s, index: action.index, extra: s.stage === 'scan' }, 'prepare')
    case 'wave':
      return enter(s, 'wave')
    case 'skip':
      if (s.stage === 'intro') return enter(s, 'prepare')
      if (s.stage === 'prepare') return enter(s, 'active')
      if (s.stage === 'wave') return enter(s, 'reflect')
      return advance(s, true)
    case 'tick': {
      if (s.paused || s.stage === 'scan' || s.stage === 'reflect') return s
      if (s.countdown > 0) return { ...s, countdown: Math.max(0, s.countdown - action.dt) }
      const region = getPmrSequence(s.mode)[s.index]
      const duration = {
        intro: INTRO_SEC,
        prepare: PREP_SEC,
        wave: CLOSING_WAVE_SEC,
        active: s.mode === 'active' ? region.tenseSec + region.releaseSec : PASSIVE_STEP_SEC,
      }[s.stage]
      // Never count time past the boundary as time spent on the completed step.
      const dt = Math.min(action.dt, duration - s.elapsed)
      const next = { ...s, elapsed: s.elapsed + dt, total: s.total + dt }
      if (next.elapsed + 1e-8 < duration) return next
      if (s.stage === 'intro') return enter(next, 'prepare')
      if (s.stage === 'prepare') return enter(next, 'active')
      if (s.stage === 'wave') return enter(next, 'reflect')
      if (!next.completed.includes(region.id)) next.completed = [...next.completed, region.id]
      return advance(next, false)
    }
  }
}
