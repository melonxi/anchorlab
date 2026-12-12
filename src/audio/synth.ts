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

// Shape the airflow once per phase. Resuming mid-breath keeps the original envelope.
export function playAirflow(phase: 'inhale' | 'inhale2' | 'exhale', duration: number, progress: number) {
  let cancelled = false
  let stop: (() => void) | undefined
  withAudio(true, ctx => {
    const remaining = duration * (1 - progress)
    if (cancelled || remaining < 0.05) return

    const out = phase === 'exhale'
    const buffer = ctx.createBuffer(1, Math.ceil(remaining * ctx.sampleRate), ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    // Exhalation peaks early and trails off. A little unevenness avoids a steady hiss.
    let flutter = 1
    let target = 1
    const interval = Math.round(ctx.sampleRate / 14)
    for (let i = 0; i < samples.length; i++) {
      const t = progress + i / (ctx.sampleRate * duration)
      const flow = out ? Math.sin(Math.PI * Math.pow(t, 0.52)) : Math.sin(Math.PI * Math.pow(t, 1.22))
      if (i % interval === 0) target = 0.89 + Math.random() * 0.22
      flutter += (target - flutter) * 4 / interval
      const fadeIn = Math.min(1, i / (ctx.sampleRate * 0.08))
      samples[i] = (Math.random() * 2 - 1) * flow * flutter * fadeIn
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.value = phase === 'inhale2' ? 0.75 : 1
    gain.connect(ctx.destination)
    const start = ctx.currentTime
    // Blend a low throat resonance with brighter nasal or softer mouth airflow.
    function band(from: number, to: number, q: number, level: number) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      filter.frequency.setValueAtTime(from + (to - from) * progress, start)
      filter.frequency.linearRampToValueAtTime(to, start + remaining)
      const mix = ctx.createGain()
      mix.gain.value = level
      source.connect(filter).connect(mix).connect(gain)
    }
    if (out) {
      band(560, 310, 2.6, 0.19)
      band(1280, 820, 2, 0.075)
    } else {
      band(620, 920, 2.4, 0.12)
      band(1650, 2370, 3.2, 0.075)
    }
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
    source.start(start)
    stop = () => {
      const now = ctx.currentTime
      gain.gain.setTargetAtTime(0, now, 0.008)
      source.stop(now + 0.04)
    }
  })
  return () => {
    cancelled = true
    stop?.()
  }
}

export function playMuscleCue(phase: 'tense' | 'release', enabled: boolean) {
  withAudio(enabled, ctx => {
    if (phase === 'tense') {
      scheduleNote(ctx, 293.66, 0, 0.55, 0.032)
      scheduleNote(ctx, 392, 0.14, 0.65, 0.026)
    } else {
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
