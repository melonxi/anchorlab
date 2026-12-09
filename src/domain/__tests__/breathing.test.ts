import { expect, it, describe } from 'vitest'
import { breathingCycle } from '../breathing'

describe('breathing cycle', () => {
  it('tracks boundaries in 4–2–6 and wraps without drift', () => {
    expect(breathingCycle(0)).toMatchObject({ phase: 'inhale', phaseProgress: 0, remainingInPhaseSec: 4 })
    expect(breathingCycle(3)).toMatchObject({ phase: 'inhale', phaseProgress: 0.75, remainingInPhaseSec: 1 })
    expect(breathingCycle(4).phase).toBe('hold')
    expect(breathingCycle(6).phase).toBe('exhale')
    expect(breathingCycle(11.5).remainingInPhaseSec).toBe(0.5)
    expect(breathingCycle(24)).toEqual(breathingCycle(0))
  })

  it('supports box patterns and handles invalid elapsed time', () => {
    expect([0, 4, 8, 12, 16].map(n => breathingCycle(n, 'box-4444').phase)).toEqual([
      'inhale',
      'hold',
      'exhale',
      'rest',
      'inhale',
    ])
    expect(breathingCycle(-1)).toEqual(breathingCycle(0))
    expect(breathingCycle(NaN)).toEqual(breathingCycle(0))
  })

  it('supports 4-3-6, hold-free extended exhale (4-6), and physiological sigh (2.5-1-6.5)', () => {
    expect(breathingCycle(0, 'calm-436').phase).toBe('inhale')
    expect(breathingCycle(4, 'calm-436')).toMatchObject({ phase: 'hold', remainingInPhaseSec: 3 })
    expect(breathingCycle(7, 'calm-436')).toMatchObject({ phase: 'exhale', remainingInPhaseSec: 6 })
    expect(breathingCycle(13, 'calm-436').phase).toBe('inhale')

    expect(breathingCycle(0, 'calm-4364').phase).toBe('inhale')
    expect(breathingCycle(4, 'calm-4364')).toMatchObject({ phase: 'hold', remainingInPhaseSec: 3 })
    expect(breathingCycle(7, 'calm-4364')).toMatchObject({ phase: 'exhale', remainingInPhaseSec: 6 })
    expect(breathingCycle(13, 'calm-4364')).toMatchObject({ phase: 'rest', remainingInPhaseSec: 4 })
    expect(breathingCycle(17, 'calm-4364').phase).toBe('inhale')

    expect(breathingCycle(0, 'calm-555')).toMatchObject({ phase: 'inhale', remainingInPhaseSec: 5 })
    expect(breathingCycle(5, 'calm-555')).toMatchObject({ phase: 'hold', remainingInPhaseSec: 5 })
    expect(breathingCycle(10, 'calm-555')).toMatchObject({ phase: 'exhale', remainingInPhaseSec: 5 })
    expect(breathingCycle(15, 'calm-555')).toMatchObject({ phase: 'rest', remainingInPhaseSec: 6 })
    expect(breathingCycle(21, 'calm-555').phase).toBe('inhale')

    expect(breathingCycle(0, 'exhale-46').phase).toBe('inhale')
    expect(breathingCycle(4, 'exhale-46').phase).toBe('exhale')
    expect(breathingCycle(10, 'exhale-46').phase).toBe('inhale')

    expect(breathingCycle(0, 'sigh').phase).toBe('inhale')
    expect(breathingCycle(2.6, 'sigh').phase).toBe('inhale2')
    expect(breathingCycle(3.6, 'sigh').phase).toBe('exhale')
    expect(breathingCycle(10, 'sigh').phase).toBe('inhale')
  })
})
