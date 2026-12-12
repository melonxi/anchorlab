export type BreathPhase = 'inhale' | 'inhale2' | 'hold' | 'exhale' | 'rest'
export type BreathPattern = 'calm-426' | 'calm-436' | 'calm-4364' | 'calm-555' | 'box-4444' | 'exhale-46' | 'sigh'

const patterns: Record<BreathPattern, readonly (readonly [BreathPhase, number])[]> = {
  'calm-426': [
    ['inhale', 4],
    ['hold', 2],
    ['exhale', 6],
  ],
  'calm-436': [
    ['inhale', 4],
    ['hold', 3],
    ['exhale', 6],
  ],
  'calm-4364': [
    ['inhale', 4],
    ['hold', 3],
    ['exhale', 6],
    ['rest', 4],
  ],
  /** Bourne Ch. 4 Calm Breathing: inhale 5s, hold 5s, exhale 5s, then 2 natural breaths (~6s) */
  'calm-555': [
    ['inhale', 5],
    ['hold', 5],
    ['exhale', 5],
    ['rest', 6],
  ],
  'box-4444': [
    ['inhale', 4],
    ['hold', 4],
    ['exhale', 4],
    ['rest', 4],
  ],
  'exhale-46': [
    ['inhale', 4],
    ['exhale', 6],
  ],
  sigh: [
    ['inhale', 2.5],
    ['inhale2', 1],
    ['exhale', 6.5],
  ],
}

const names: Record<BreathPhase, string> = {
  inhale: '轻轻吸气',
  inhale2: '再轻吸一口',
  hold: '稍停（可跳过）',
  exhale: '舒适地呼气',
  rest: '自然停顿',
}

export function breathingCycle(elapsed: number, pattern: BreathPattern = 'calm-426') {
  const phases = patterns[pattern]
  const total = phases.reduce((n, [, d]) => n + d, 0)
  let t = Math.max(0, Number.isFinite(elapsed) ? elapsed : 0) % total
  for (const [phase, duration] of phases) {
    if (t < duration) {
      return {
        phase,
        label: names[phase],
        duration,
        phaseProgress: t / duration,
        remainingInPhaseSec: duration - t,
      }
    }
    t -= duration
  }
  return { phase: 'inhale' as const, label: names.inhale, duration: 4, phaseProgress: 0, remainingInPhaseSec: 4 }
}
