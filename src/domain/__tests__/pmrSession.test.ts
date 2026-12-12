import { describe, it, expect } from 'vitest'
import { computeEvidenceSummary, EMPTY_EVIDENCE, generateTherapistReportMarkdown } from '../evidence'
import { startPmr, updatePmr, PREP_SEC, INTRO_SEC, type PmrSession } from '../pmrSession'
import { CLOSING_WAVE_SEC, getPmrSequence } from '../pmr'
import type { EvidenceData } from '../types'

const tick = (s: PmrSession, dt: number) => updatePmr(s, { type: 'tick', dt })

describe('guided relaxation', () => {
  it.each(['active', 'passive'] as const)('guides the full %s sequence', (mode) => {
    const items = getPmrSequence(mode)
    let s = tick(tick(startPmr(mode, false, 4), INTRO_SEC), PREP_SEC)
    for (const [index, item] of items.entries()) {
      expect(s).toMatchObject({ stage: 'active', index, elapsed: 0 })
      s = tick(s, mode === 'active' ? 30 : 15)
      expect(s.completed).toContain(item.id)
    }
    if (mode === 'active') {
      expect(s.stage).toBe('scan')
      s = updatePmr(s, { type: 'select', index: 3 })
      s = tick(tick(s, PREP_SEC), 30)
      expect(s).toMatchObject({ stage: 'scan', extra: false })
      s = updatePmr(s, { type: 'wave' })
    }
    expect(s.completed).toHaveLength(items.length)
    expect(tick(s, CLOSING_WAVE_SEC).stage).toBe('reflect')
  })
  it('resets pause when skipping into the closing wave', () => {
    let s = updatePmr(startPmr('passive', false, 0), { type: 'select', index: 11 })
    s = tick(s, PREP_SEC)
    s = updatePmr(s, { type: 'pause' })
    s = updatePmr(s, { type: 'skip' })
    expect(s).toMatchObject({ stage: 'wave', paused: false, completed: [] })
    expect(tick(s, 15).stage).toBe('reflect')
  })
  it('does not reset the current region and excludes paused time and countdowns', () => {
    const s = tick(tick(startPmr('active', true, 2), PREP_SEC), 8)
    expect(updatePmr(s, { type: 'select', index: 2 })).toBe(s)
    const paused = updatePmr(s, { type: 'pause' })
    expect(tick(paused, 42)).toBe(paused)
    const resumed = tick(updatePmr(paused, { type: 'resume' }), 3)
    expect(resumed).toEqual(s)
    expect(tick(resumed, 22)).toMatchObject({ stage: 'reflect', completed: ['triceps'], total: PREP_SEC + 30 })
  })
  it('returns from early review without assuming completion', () => {
    const s = tick(startPmr('active', false, 0), 4)
    const early = updatePmr(s, { type: 'finish' })
    expect(early.completed).toHaveLength(0)
    expect(updatePmr(early, { type: 'return' })).toEqual({ ...s, paused: true })
  })
  it('keeps legacy sessions and shows attempts without counting them', () => {
    const sample = { type: 'pmr' as const, createdAt: Date.now(), durationSec: 4 }
    const data: EvidenceData = {
      ...EMPTY_EVIDENCE,
      baselineSessions: [
        { ...sample, id: 'legacy' },
        { ...sample, id: 'zero', pmr: { mode: 'passive', status: 'attempt', completed: [] } },
        {
          ...sample,
          id: 'partial',
          preTension: 6,
          postTension: 0,
          pmr: { mode: 'active', status: 'partial', completed: ['eyes'] },
        },
      ],
    }
    expect(computeEvidenceSummary(data)).toMatchObject({ relaxationCount: 2, weeklyRelaxationCount: 2 })
    const report = generateTherapistReportMarkdown(data)
    expect(report).toContain('尝试记录')
    expect(report).toContain('完成 1 / 16 组')
    expect(report).toContain('紧绷度 6 → 0')
  })
})
