import { beforeEach, describe, expect, it } from 'vitest'
import { clearThoughtDraft, loadThoughtDraft, saveThoughtDraft, type ThoughtDraftFields } from '../drafts'

const emptyDraft: ThoughtDraftFields = {
  situation: '',
  thought: '',
  beliefBefore: 50,
  anxietyBefore: 5,
  distortionIds: [],
  innerVoice: undefined,
  evidenceFor: '',
  evidenceAgainst: '',
  worstCase: '',
  realisticProbability: undefined,
  copingPlan: '',
  balancedThought: '',
  beliefAfter: 50,
  anxietyAfter: 5,
}

describe('thought record local draft persistence', () => {
  beforeEach(() => {
    clearThoughtDraft()
  })

  it('does not persist an untouched empty draft', () => {
    saveThoughtDraft(0, emptyDraft)
    expect(loadThoughtDraft()).toBeNull()
  })

  it('persists mid-wizard draft and clears cleanly on discard or save', () => {
    const partial = { ...emptyDraft, situation: '明天要发言', thought: '肯定会忘词', beliefBefore: 80 }
    saveThoughtDraft(1, partial)
    const loaded = loadThoughtDraft()
    expect(loaded).not.toBeNull()
    expect(loaded?.step).toBe(1)
    expect(loaded?.draft.situation).toBe('明天要发言')
    expect(loaded?.draft.thought).toBe('肯定会忘词')

    clearThoughtDraft()
    expect(loadThoughtDraft()).toBeNull()
  })
})
