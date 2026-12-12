import { ANXIETY_PROFILE_IDS } from '../domain/anxietyProfile'
import { kinds } from '../domain/forward'
import { getPmrSequence } from '../domain/pmr'
import { db } from './db'

const keys = [
  'directions',
  'dailySteps',
  'reflections',
  'waveSessions',
  'copingCards',
  'worries',
  'thoughtRecords',
  'exposureLadders',
  'exposureTrials',
  'safetyBehaviors',
  'baselineSessions',
  'dailyCheckins',
  'settings',
] as const

type Key = (typeof keys)[number]
type Obj = Record<string, unknown>

const object = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x)
const text = (x: unknown): x is string => typeof x === 'string'
const bool = (x: unknown): x is boolean => typeof x === 'boolean'
const num = (x: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
const level = (x: unknown) => num(x, 0, 10)
const pct = (x: unknown) => num(x, 0, 100)
const optional = (x: unknown, check: (v: unknown) => boolean) => x === undefined || check(x)
const one = (x: unknown, ...values: string[]) => text(x) && values.includes(x)
const arr = (x: unknown, check: (v: unknown) => boolean) => Array.isArray(x) && x.every(check)
const outcome = (x: unknown) => one(x, 'did_not_happen', 'milder', 'happened_coped', 'unclear')

function validPmr(x: unknown) {
  if (!object(x) || (x.mode !== 'active' && x.mode !== 'passive')) return false
  const regions = getPmrSequence(x.mode)
  const valid = (id: unknown) => regions.some(r => r.id === id)
  if (!optional(x.region, valid) || !Array.isArray(x.completed)) return false
  const ids = x.completed
  if (!ids.every(valid) || new Set(ids).size !== ids.length || (x.region && ids.some(id => id !== x.region)))
    return false
  const count = x.region ? 1 : regions.length
  return x.status === (ids.length === 0 ? 'attempt' : ids.length === count ? 'complete' : 'partial')
}

function validate(key: Key, x: unknown): x is Obj {
  if (!object(x) || !text(x.id) || !x.id) return false
  if (key === 'settings') {
    return (
      x.id === 'app' &&
      text(x.worryTime) &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(x.worryTime) &&
      num(x.worryDurationMin, 1, 60) &&
      Number.isInteger(x.worryDurationMin) &&
      bool(x.soundEnabled) &&
      optional(x.ambience, v => one(v, 'mist', 'snow', 'ocean', 'spotlight', 'night')) &&
      optional(x.level4Cue, text) &&
      optional(x.worryNotifyEnabled, bool) &&
      optional(
        x.anxietyProfiles,
        v => Array.isArray(v) && v.length <= 2 && arr(v, item => one(item, ...ANXIETY_PROFILE_IDS)),
      )
    )
  }
  if (!num(x.createdAt)) return false
  if (![x.sourceId, x.worryId, x.directionId, x.direction, x.dayId].every(v => optional(v, text))) return false
  switch (key) {
    case 'directions':
      return [x.title, x.value, x.goal, x.firstStep].every(text) && bool(x.hidden)
    case 'dailySteps':
      return (
        /^\d{4}-\d{2}-\d{2}$/.test(x.id) &&
        one(x.state, 'chosen', 'rest', 'done') &&
        one(x.source, 'custom', 'worry', 'idea', 'goal', 'ladder') &&
        text(x.text) &&
        arr(x.skipped, text) &&
        [x.ladderId, x.stepId, x.resultId].every(v => optional(v, text))
      )
    case 'reflections':
      return (
        one(x.kind, ...Object.keys(kinds)) &&
        text(x.text) &&
        text(x.response) &&
        optional(x.cycle, v => arr(v, text)) &&
        optional(x.innerVoice, v => one(v, 'worrier', 'critic', 'victim', 'perfectionist'))
      )
    case 'waveSessions':
      return (
        num(x.durationSec) &&
        optional(x.startLevel, level) &&
        optional(x.peakLevel, level) &&
        optional(x.endLevel, level) &&
        arr(x.samples, y => object(y) && num(y.offsetSec) && level(y.level)) &&
        optional(x.prediction, text) &&
        optional(x.outcomeResult, outcome)
      )
    case 'copingCards':
      return text(x.text)
    case 'worries':
      return (
        text(x.text) &&
        one(x.status, 'parked', 'actionable', 'defused', 'resolved') &&
        optional(x.nextStep, text) &&
        optional(x.processedAt, num)
      )
    case 'thoughtRecords':
      return (
        [x.situation, x.thought, x.evidenceFor, x.evidenceAgainst, x.balancedThought].every(text) &&
        optional(x.beliefBefore, pct) &&
        optional(x.beliefAfter, pct) &&
        optional(x.anxietyBefore, level) &&
        optional(x.anxietyAfter, level) &&
        arr(x.distortionIds, text) &&
        optional(x.innerVoice, v => one(v, 'worrier', 'critic', 'victim', 'perfectionist')) &&
        optional(x.worstCase, text) &&
        optional(x.realisticProbability, pct) &&
        optional(x.copingPlan, text)
      )
    case 'exposureLadders':
      return (
        text(x.title) &&
        optional(x.guided, bool) &&
        arr(x.steps, y => object(y) && text(y.id) && text(y.text) && pct(y.targetSuds) && num(y.completedCount))
      )
    case 'exposureTrials':
      return (
        one(x.kind, 'exposure', 'behavioral_experiment') &&
        [x.task, x.prediction, x.actualOutcome, x.takeaway].every(text) &&
        pct(x.predictedProbability) &&
        num(x.durationSec) &&
        [x.startLevel, x.endLevel, x.peakLevel].every(level) &&
        optional(x.retreatCount, num) &&
        optional(x.copingNote, text) &&
        outcome(x.outcomeResult) &&
        [x.originalTask, x.ladderId, x.stepId, x.safetyBehavior].every(v => optional(v, text))
      )
    case 'safetyBehaviors':
      return text(x.text) && num(x.delayMin, 1, 60) && num(x.resistedCount) && optional(x.lastResistedAt, num)
    case 'baselineSessions':
      return (
        one(x.type, 'pmr', 'breathing', 'mindfulness', 'grounding') &&
        (x.type === 'grounding'
          ? Number.isInteger(x.sensesNoticed) && num(x.sensesNoticed, 1, 5) && x.pmr === undefined
          : x.sensesNoticed === undefined) &&
        num(x.durationSec) &&
        optional(x.preTension, level) &&
        optional(x.postTension, level) &&
        optional(x.pmr, validPmr)
      )
    case 'dailyCheckins':
      return bool(x.exercise) && bool(x.lowCaffeine) && bool(x.goodSleep)
  }
}

export async function exportAllData(database = db) {
  const tables = keys.map(key => database.table(key))
  const rows = await database.transaction('r', tables, () => Promise.all(tables.map(table => table.toArray())))
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data: Object.fromEntries(keys.map((key, i) => [key, rows[i]])),
    },
    null,
    2,
  )
}

const legacyOptionalKeys = new Set<string>(['dailyCheckins', 'directions', 'dailySteps', 'reflections'])

export async function importAllData(payload: unknown, database = db) {
  const parsed: unknown = typeof payload === 'string' ? JSON.parse(payload) : payload
  if (
    !object(parsed) ||
    parsed.schemaVersion !== 1 ||
    !text(parsed.exportedAt) ||
    !Number.isFinite(Date.parse(parsed.exportedAt)) ||
    !object(parsed.data)
  ) {
    throw new Error('不支持此备份格式。')
  }
  const data = parsed.data
  for (const key of keys) {
    // Allow legacy v1 backups without tables added in later revisions
    const rows = legacyOptionalKeys.has(key) && data[key] === undefined ? [] : data[key]
    if (
      !Array.isArray(rows) ||
      !rows.every(row => validate(key, row)) ||
      new Set(rows.map(row => row.id)).size !== rows.length ||
      (key === 'settings' && rows.length !== 1) ||
      (key === 'directions' && rows.length > 1)
    ) {
      throw new Error('备份数据不完整或格式无效。')
    }
  }
  const tables = keys.map(key => database.table(key))
  await database.transaction('rw', tables, async () => {
    for (const table of tables) {
      const rows =
        legacyOptionalKeys.has(table.name) && data[table.name] === undefined ? [] : (data[table.name] as Obj[])
      await table.clear()
      await table.bulkAdd(rows)
    }
  })
}

const iterations = 100_000
const b64 = (bytes: Uint8Array) => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''))
const unb64 = (encoded: string) => Uint8Array.from(atob(encoded), char => char.charCodeAt(0))

async function derive(passphrase: string, salt: Uint8Array<ArrayBuffer>) {
  if (!passphrase) throw new Error('请输入备份密码。')
  const seed = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    seed,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptString(plaintext: string, passphrase: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const key = await derive(passphrase, salt)
  const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plaintext))
  return JSON.stringify({
    encrypted: true,
    schemaVersion: 1,
    salt: b64(salt),
    iv: b64(iv),
    ciphertext: b64(new Uint8Array(bytes)),
  })
}

export async function decryptString(ciphertextJson: string, passphrase: string) {
  const data: unknown = JSON.parse(ciphertextJson)
  if (
    !object(data) ||
    data.encrypted !== true ||
    data.schemaVersion !== 1 ||
    !text(data.salt) ||
    !text(data.iv) ||
    !text(data.ciphertext)
  ) {
    throw new Error('不是支持的加密备份。')
  }
  const salt = unb64(data.salt)
  const iv = unb64(data.iv)
  if (salt.length !== 16 || iv.length !== 12) throw new Error('加密备份格式无效。')
  const key = await derive(passphrase, salt)
  try {
    return new TextDecoder().decode(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, unb64(data.ciphertext)),
    )
  } catch {
    throw new Error('无法解密，请检查密码或备份文件。')
  }
}
