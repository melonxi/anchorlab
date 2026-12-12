import type { InnerVoiceId } from '../domain/types'

export interface ThoughtDraftFields {
  worryId?: string
  situation: string
  thought: string
  beliefBefore?: number
  anxietyBefore?: number
  distortionIds: string[]
  innerVoice: InnerVoiceId | undefined
  evidenceFor: string
  evidenceAgainst: string
  worstCase: string
  realisticProbability: number | undefined
  copingPlan: string
  balancedThought: string
  beliefAfter?: number
  anxietyAfter?: number
}

export interface StoredThoughtDraft {
  step: number
  draft: ThoughtDraftFields
  updatedAt: number
}

const KEY = 'anchorlab-thought-draft-v1'
export type DraftScope = 'general' | `worry:${string}` | `cycle:${string}`
function draftKey(scope: DraftScope) {
  return scope === 'general' ? KEY : `${KEY}:${scope}`
}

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

export function saveThoughtDraft(step: number, draft: ThoughtDraftFields, scope: DraftScope = 'general'): void {
  try {
    if (!hasThoughtDraftContent(step, draft)) {
      localStorage.removeItem(draftKey(scope))
      return
    }
    const payload: StoredThoughtDraft = {
      step: Math.min(4, Math.max(0, step)),
      draft,
      updatedAt: Date.now(),
    }
    localStorage.setItem(draftKey(scope), JSON.stringify(payload))
  } catch {
    /* ignore storage quota / private mode errors */
  }
}

export function loadThoughtDraft(scope: DraftScope = 'general'): StoredThoughtDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(scope))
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

export function clearThoughtDraft(scope: DraftScope = 'general'): void {
  try {
    localStorage.removeItem(draftKey(scope))
  } catch {
    /* ignore */
  }
}

export function clearAllThoughtDrafts() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key === KEY || key.startsWith(KEY + ':')) localStorage.removeItem(key)
    }
  } catch {
    /* Local storage may be unavailable. */
  }
}
