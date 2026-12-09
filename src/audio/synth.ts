type Cue = 'inhale' | 'inhale2' | 'hold' | 'exhale'
let context: AudioContext | undefined

function getContext(): AudioContext | undefined {
  try {
    if (!context && typeof AudioContext !== 'undefined') context = new AudioContext()
    return context
  } catch {
    return undefined
  }
}

export function enableAudio() {
  const ctx = getContext()
  if (ctx?.state === 'suspended') void ctx.resume().catch(() => {})
}

function scheduleNote(ctx: AudioContext, freq: number, delaySec: number, durationSec: number, peakGain: number) {
  const start = ctx.currentTime + delaySec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, start)

  // Crisp 20ms soft attack so audio locks tightly onto the visual beat without click
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(peakGain, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + durationSec + 0.03)
  osc.onended = () => {
    osc.disconnect()
    gain.disconnect()
  }
}

function withAudio(enabled: boolean, fn: (ctx: AudioContext) => void) {
  if (!enabled) return
  const ctx = getContext()
  if (!ctx) return
  if (ctx.state === 'running') {
    fn(ctx)
  } else if (ctx.state === 'suspended') {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') fn(ctx)
      })
      .catch(() => {})
  }
}

export function playBreathCue(phase: Cue, enabled = true) {
  withAudio(enabled, ctx => {
    if (phase === 'inhale') {
      // Gentle rising two-note swell (D4 -> G4)
      scheduleNote(ctx, 293.66, 0, 0.55, 0.032)
      scheduleNote(ctx, 392.0, 0.14, 0.65, 0.026)
    } else if (phase === 'inhale2') {
      // Soft lift (A4)
      scheduleNote(ctx, 440.0, 0, 0.42, 0.026)
    } else if (phase === 'hold') {
      // Delicate still crest (G4)
      scheduleNote(ctx, 392.0, 0, 0.5, 0.022)
    } else if (phase === 'exhale') {
      // Warm descending release (F4 -> C4)
      scheduleNote(ctx, 349.23, 0, 0.6, 0.03)
      scheduleNote(ctx, 261.63, 0.16, 0.95, 0.032)
    }
  })
}

export function playSoftChime(enabled = true) {
  withAudio(enabled, ctx => {
    scheduleNote(ctx, 440, 0, 0.36, 0.022)
  })
}
