// @vitest-environment node
import { afterEach,beforeEach,describe,expect,it } from 'vitest'
import { AnchorLabDB,ensureInitialSeed,resetLocalData } from '../db'
import { decryptString,encryptString,exportAllData,importAllData } from '../backup'
let database:AnchorLabDB
beforeEach(()=>{database=new AnchorLabDB(`backup-${crypto.randomUUID()}`)})
afterEach(async()=>{await database.delete()})
describe('local data and backups',()=>{
  it('seeds once and supports CRUD without resurrecting removed cards',async()=>{
    await Promise.all([ensureInitialSeed(database),ensureInitialSeed(database)]);expect(await database.copingCards.count()).toBe(7)
    await database.copingCards.delete('default-1');await ensureInitialSeed(database);expect(await database.copingCards.count()).toBe(6)
    await database.worries.add({id:'1',createdAt:42,text:'明天的讨论',status:'parked'});await database.worries.update('1',{status:'defused'});expect((await database.worries.get('1'))?.status).toBe('defused')
  })
  it('exports encrypted JSON and restores an exact data snapshot',async()=>{
    await ensureInitialSeed(database);await database.worries.add({id:'1',createdAt:42,text:'私密文字',status:'parked'})
    const plain=await exportAllData(database),pass='unique passphrase 24 ✦',encrypted=await encryptString(plain,pass)
    expect(encrypted).not.toContain('私密文字');expect(await encryptString(plain,pass)).not.toEqual(encrypted)
    await database.worries.clear();await expect(decryptString(encrypted,'wrong passphrase')).rejects.toThrow('无法解密')
    await importAllData(await decryptString(encrypted,pass),database)
    expect(JSON.parse(await exportAllData(database)).data).toEqual(JSON.parse(plain).data)
  })
  it('rejects malformed backups before replacing current records',async()=>{
    await ensureInitialSeed(database);const parsed=JSON.parse(await exportAllData(database));parsed.data.waveSessions.push({id:'bad',samples:'invalid'})
    await expect(importAllData(parsed,database)).rejects.toThrow('备份数据不完整');expect(await database.copingCards.count()).toBe(7)
  })
  it('accepts both ambience-enabled and legacy v1 settings backups without newer tables',async()=>{
    await ensureInitialSeed(database);await database.settings.update('app',{ambience:'snow',level4Cue:'胸口发紧'})
    const snapshot=JSON.parse(await exportAllData(database))
    expect(snapshot.data.settings[0].ambience).toBe('snow')
    delete snapshot.data.settings[0].ambience
    delete snapshot.data.dailyCheckins
    delete snapshot.data.directions
    delete snapshot.data.dailySteps
    delete snapshot.data.reflections
    await importAllData(snapshot,database)
    expect((await database.settings.get('app'))?.worryTime).toBe('20:00')
  })
})
it('clears personal entries and restores only default settings and cards', async () => {
  await ensureInitialSeed(database)
  await database.settings.update('app', { level4Cue: 'private', worryNotifyEnabled: true })
  await database.copingCards.add({ id: 'custom', createdAt: 42, text: 'private' })
  await database.worries.add({ id: '1', createdAt: 42, text: 'private', status: 'parked' })
  await resetLocalData(database)
  expect(await database.worries.count()).toBe(0)
  expect(await database.copingCards.count()).toBe(7)
  expect(await database.settings.get('app')).toMatchObject({ level4Cue: '', worryNotifyEnabled: false })
  expect(await exportAllData(database)).not.toContain('private')
})

it('restores PMR detail and rejects a completed session without groups', async () => {
  await ensureInitialSeed(database)
  const snapshot = JSON.parse(await exportAllData(database))
  const pmr = { mode: 'active', region: 'eyes', status: 'complete', completed: ['eyes'] }
  snapshot.data.baselineSessions = [{ type: 'pmr', id: 'eyes', createdAt: 100, durationSec: 35, pmr }]
  await importAllData(snapshot, database)
  expect((await database.baselineSessions.get('eyes'))?.pmr).toEqual(pmr)
  snapshot.data.baselineSessions[0].pmr.completed = []
  await expect(importAllData(snapshot, database)).rejects.toThrow('备份数据不完整')
})

it('restores a grounding session and rejects invalid sense counts', async () => {
  await ensureInitialSeed(database)
  const snapshot = JSON.parse(await exportAllData(database))
  const row = { type: 'grounding', id: 'g', createdAt: 100, durationSec: 32, sensesNoticed: 3 }
  snapshot.data.baselineSessions = [row]
  await importAllData(snapshot, database)
  expect(await database.baselineSessions.get('g')).toEqual(row)
  for (const count of [0, 6, 1.5]) {
    row.sensesNoticed = count
    await expect(importAllData(snapshot, database)).rejects.toThrow('备份数据不完整')
  }
})
