import type { InnerVoiceId } from '../domain/types'

export interface ThoughtDraftFields {
  situation: string
  thought: string
  beliefBefore: number
  anxietyBefore: number
  distortionIds: string[]
  innerVoice: InnerVoiceId | undefined
  evidenceFor: string
  evidenceAgainst: string
  worstCase: string
  realisticProbability: number | undefined
  copingPlan: string
  balancedThought: string
  beliefAfter: number
  anxietyAfter: number
}

export interface StoredThoughtDraft {
  step: number
  draft: ThoughtDraftFields
  updatedAt: number
}

const KEY = 'anchorlab-thought-draft-v1'

export function hasThoughtDraftContent(step: number, draft: ThoughtDraftFields): boolean {
  return (
    step > 0 ||
    !!draft.situation.trim() ||
    !!draft.thought.trim() ||
    !!draft.evidenceFor.trim() ||
    !!draft.evidenceAgainst.trim() ||
    !!draft.worstCase.trim() ||
    !!draft.copingPlan.trim() ||
    !!draft.balancedThought.trim() ||
    draft.distortionIds.length > 0 ||
    draft.innerVoice !== undefined
  )
}

export function saveThoughtDraft(step: number, draft: ThoughtDraftFields): void {
  try {
    if (!hasThoughtDraftContent(step, draft)) {
      localStorage.removeItem(KEY)
      return
    }
    const payload: StoredThoughtDraft = {
      step: Math.min(4, Math.max(0, step)),
      draft,
      updatedAt: Date.now(),
    }
    localStorage.setItem(KEY, JSON.stringify(payload))
  } catch {
    /* ignore storage quota / private mode errors */
  }
}

export function loadThoughtDraft(): StoredThoughtDraft | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredThoughtDraft>
    if (
      typeof parsed?.step !== 'number' ||
      !parsed.draft ||
      typeof parsed.draft.situation !== 'string' ||
      typeof parsed.draft.thought !== 'string'
    ) {
      return null
    }
    if (!hasThoughtDraftContent(parsed.step, parsed.draft)) return null
    return {
      step: Math.min(4, Math.max(0, parsed.step)),
      draft: parsed.draft,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    }
  } catch {
    return null
  }
}

export function clearThoughtDraft(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}
