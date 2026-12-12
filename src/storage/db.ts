import type { Direction, DailyStep, Reflection } from '../domain/forward'
import Dexie, { type Table } from 'dexie'
import type {
  AppSettings,
  BaselineSession,
  CopingCard,
  DailyBodyCheckin,
  EvidenceData,
  ExposureLadder,
  ExposureTrial,
  SafetyBehaviorItem,
  ThoughtRecord,
  WaveSession,
  WorryItem,
} from '../domain/types'
import { DEFAULT_COPING_CARDS } from '../domain/catalogs'

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  worryTime: '20:00',
  worryDurationMin: 15,
  soundEnabled: true,
  ambience: 'mist',
  level4Cue: '',
  worryNotifyEnabled: false,
}

export class AnchorLabDB extends Dexie {
  directions!: Table<Direction, string>
  dailySteps!: Table<DailyStep, string>
  reflections!: Table<Reflection, string>
  waveSessions!: Table<WaveSession, string>
  copingCards!: Table<CopingCard, string>
  worries!: Table<WorryItem, string>
  thoughtRecords!: Table<ThoughtRecord, string>
  exposureLadders!: Table<ExposureLadder, string>
  exposureTrials!: Table<ExposureTrial, string>
  safetyBehaviors!: Table<SafetyBehaviorItem, string>
  baselineSessions!: Table<BaselineSession, string>
  dailyCheckins!: Table<DailyBodyCheckin, string>
  settings!: Table<AppSettings, string>

  constructor(name = 'AnchorLab') {
    super(name)
    this.version(1).stores({
      waveSessions: 'id,createdAt',
      copingCards: 'id,createdAt',
      worries: 'id,status,createdAt',
      thoughtRecords: 'id,createdAt',
      exposureLadders: 'id,createdAt',
      exposureTrials: 'id,ladderId,createdAt',
      safetyBehaviors: 'id,createdAt',
      baselineSessions: 'id,type,createdAt',
      settings: 'id',
    })
    this.version(2).stores({
      waveSessions: 'id,createdAt',
      copingCards: 'id,createdAt',
      worries: 'id,status,createdAt',
      thoughtRecords: 'id,createdAt',
      exposureLadders: 'id,createdAt',
      exposureTrials: 'id,ladderId,createdAt',
      safetyBehaviors: 'id,createdAt',
      baselineSessions: 'id,type,createdAt',
      dailyCheckins: 'id,createdAt',
      settings: 'id',
    })
    this.version(3).stores({
      directions: 'id',
      dailySteps: 'id,createdAt',
      reflections: 'id,createdAt,kind',
    })
  }
}

export const db = new AnchorLabDB()

export function ensureInitialSeed(database = db) {
  return database.transaction('rw', database.settings, database.copingCards, async () => {
    if (await database.settings.get('app')) return
    await database.settings.add(DEFAULT_SETTINGS)
    if (!(await database.copingCards.count())) {
      await database.copingCards.bulkAdd(DEFAULT_COPING_CARDS)
    }
  })
}

export function resetLocalData(database = db) {
  return database.transaction('rw', database.tables, async () => {
    for (const table of database.tables) await table.clear()
    await database.settings.add(DEFAULT_SETTINGS)
    await database.copingCards.bulkAdd(DEFAULT_COPING_CARDS)
  })
}

export function getEvidence(database = db): Promise<EvidenceData> {
  return database.transaction(
    'r',
    [
      database.directions,
      database.dailySteps,
      database.reflections,
      database.waveSessions,
      database.worries,
      database.thoughtRecords,
      database.exposureLadders,
      database.exposureTrials,
      database.safetyBehaviors,
      database.baselineSessions,
      database.dailyCheckins,
    ],
    async () => ({
      directions: await database.directions.toArray(),
      dailySteps: await database.dailySteps.toArray(),
      reflections: await database.reflections.toArray(),
      waveSessions: await database.waveSessions.toArray(),
      worries: await database.worries.toArray(),
      thoughtRecords: await database.thoughtRecords.toArray(),
      exposureLadders: await database.exposureLadders.toArray(),
      exposureTrials: await database.exposureTrials.toArray(),
      safetyBehaviors: await database.safetyBehaviors.toArray(),
      baselineSessions: await database.baselineSessions.toArray(),
      dailyCheckins: await database.dailyCheckins.toArray(),
    }),
  )
}
