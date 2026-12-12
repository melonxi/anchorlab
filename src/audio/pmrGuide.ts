import { playMuscleCue, playSoftChime } from './synth'

export type Guide = 'silent' | 'tones' | 'voice'
export type Tone = 'tense' | 'release' | 'chime'

export function preferredGuide(): Guide {
  try {
    const value = localStorage.getItem('pmr-guide')
    if (value === 'voice' || value === 'tones') return value
  } catch {
    /* Private browsing may block preferences. */
  }
  return 'silent'
}

export function guideCue(guide: Guide, words: string, tone: Tone | undefined, onUnavailable: () => void) {
  if (guide === 'silent' || !words) return
  function chime() {
    if (tone === 'chime') playSoftChime()
    else if (tone) playMuscleCue(tone, true)
  }
  if (guide === 'tones') {
    chime()
    return
  }
  try {
    const synth = window.speechSynthesis
    const voice = synth.getVoices().find((v) => /^zh[-_]CN/i.test(v.lang) && v.localService)
    const utterance = new SpeechSynthesisUtterance(words)
    utterance.lang = 'zh-CN'
    if (voice) utterance.voice = voice
    utterance.rate = 0.94
    utterance.onerror = () => {
      onUnavailable()
      chime()
    }
    synth.speak(utterance)
    return () => {
      utterance.onerror = null
      synth.cancel()
    }
  } catch {
    onUnavailable()
    chime()
  }
}
