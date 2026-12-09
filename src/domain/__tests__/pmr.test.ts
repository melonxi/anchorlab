import { describe, expect, it } from 'vitest'
import { PMR_SEQUENCE } from '../catalogs'
import {
  CLOSING_WAVE_SEC,
  evaluatePmrStep,
  getPmrSequence,
  INTRO_BREATH_COUNT,
  INTRO_BREATH_SEC,
  PASSIVE_STEP_SEC,
  totalPmrDurationSec,
} from '../pmr'

describe('pmr step evaluator (Bourne Ch. 4)', () => {
  const region = PMR_SEQUENCE[0] // 12s tense + 18s release

  it('has 16 active muscle groups and 12 feet-to-head passive groups', () => {
    expect(PMR_SEQUENCE).toHaveLength(16)
    const passive = getPmrSequence('passive')
    expect(passive).toHaveLength(12)
    expect(passive[0].id).toBe('feet')
    expect(passive[passive.length - 1].id).toBe('forehead')
  })

  it('tracks 12s tense and 18s abrupt release boundaries', () => {
    expect(evaluatePmrStep(0, region, 'active')).toEqual({
      phase: 'tense',
      phaseProgress: 0,
      remainingSec: 12,
      completed: false,
    })
    expect(evaluatePmrStep(6, region, 'active')).toEqual({
      phase: 'tense',
      phaseProgress: 0.5,
      remainingSec: 6,
      completed: false,
    })
    expect(evaluatePmrStep(12, region, 'active')).toEqual({
      phase: 'release',
      phaseProgress: 0,
      remainingSec: 18,
      completed: false,
    })
    expect(evaluatePmrStep(30, region, 'active')).toEqual({
      phase: 'release',
      phaseProgress: 1,
      remainingSec: 0,
      completed: true,
    })
  })

  it('supports effortless passive relaxation steps without tensing', () => {
    expect(evaluatePmrStep(0, region, 'passive')).toEqual({
      phase: 'release',
      phaseProgress: 0,
      remainingSec: PASSIVE_STEP_SEC,
      completed: false,
    })
    expect(evaluatePmrStep(PASSIVE_STEP_SEC, region, 'passive').completed).toBe(true)
  })

  it('handles invalid input and computes full-protocol total duration', () => {
    expect(evaluatePmrStep(-2, region).phase).toBe('tense')
    expect(evaluatePmrStep(NaN, region).remainingSec).toBe(12)
    expect(totalPmrDurationSec('active')).toBe(
      INTRO_BREATH_COUNT * INTRO_BREATH_SEC + 16 * 30 + CLOSING_WAVE_SEC,
    )
    expect(totalPmrDurationSec('passive')).toBe(
      INTRO_BREATH_COUNT * INTRO_BREATH_SEC + 12 * PASSIVE_STEP_SEC + CLOSING_WAVE_SEC,
    )
  })
})
