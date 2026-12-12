import { afterEach, expect, it, vi } from 'vitest'
import { guideCue } from './pmrGuide'

afterEach(() => vi.unstubAllGlobals())

it('uses local Mandarin and cancels speech without flagging a failure', () => {
  const onUnavailable = vi.fn()
  const voice = { lang: 'zh-CN', localService: true }
  const synth = { getVoices: () => [voice], speak: vi.fn(), cancel: vi.fn() }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(public text: string) {}
    },
  )
  const stop = guideCue('voice', '下一组，双肩', undefined, onUnavailable)
  const utterance = synth.speak.mock.calls[0][0]
  expect(utterance).toMatchObject({ voice, text: '下一组，双肩', lang: 'zh-CN' })
  stop?.()
  expect(synth.cancel).toHaveBeenCalledOnce()
  expect(utterance.onerror).toBeNull()
  expect(onUnavailable).not.toHaveBeenCalled()
})

it('does not try speech when muted, and handles a missing speech engine', () => {
  vi.stubGlobal('speechSynthesis', undefined)
  const unavailable = vi.fn()
  guideCue('silent', '双肩', undefined, unavailable)
  expect(unavailable).not.toHaveBeenCalled()
  guideCue('voice', '双肩', undefined, unavailable)
  expect(unavailable).toHaveBeenCalledOnce()
})
