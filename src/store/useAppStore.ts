import { create } from 'zustand'

export type Tab = 'home' | 'practice' | 'evidence'
export type HomeSection = 'breath' | 'pmr' | 'grounding'
export type PracticeSection =
  | 'overview'
  | 'panic'
  | 'safety'
  | 'accept'
  | 'cycle'
  | 'cards'
  | 'worry'
  | 'thought'
  | 'exposure'
export type AcuteMode = 'breath' | 'grounding' | null

interface State {
  tab: Tab
  homeSection: HomeSection
  practiceSection: PracticeSection
  cycleId?: string
  acuteMode: AcuteMode
  modal: 'settings' | 'quick-worry' | null
  immersive: boolean
  go: (tab: Tab, practiceSection?: PracticeSection, cycleId?: string) => void
  setHomeSection: (section: HomeSection) => void
  openAcute: (mode?: 'breath' | 'grounding') => void
  closeAcute: () => void
  setModal: (modal: State['modal']) => void
  setImmersive: (immersive: boolean) => void
}

export const useAppStore = create<State>(set => ({
  tab: 'home',
  homeSection: 'breath',
  practiceSection: 'overview',
  acuteMode: null,
  modal: null,
  immersive: false,
  go: (tab, practiceSection, cycleId) =>
    set(s => ({
      tab,
      cycleId,
      practiceSection: practiceSection ?? (tab === 'practice' ? 'overview' : s.practiceSection),
      acuteMode: null,
      immersive: false,
    })),
  setHomeSection: section =>
    set({
      tab: 'home',
      homeSection: section === 'grounding' ? 'breath' : section,
      acuteMode: section === 'grounding' ? 'grounding' : null,
      immersive: false,
    }),
  openAcute: (mode = 'breath') => set({ acuteMode: mode, modal: null }),
  closeAcute: () => set({ acuteMode: null, immersive: false }),
  setModal: modal => set({ modal }),
  setImmersive: immersive => set({ immersive }),
}))
