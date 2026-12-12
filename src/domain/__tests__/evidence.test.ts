import { expect,it,describe } from 'vitest'
import { computeEvidenceSummary,EMPTY_EVIDENCE,generateTherapistReportMarkdown } from '../evidence'
import type { EvidenceData,ExposureTrial,ThoughtRecord } from '../types'
const trial:ExposureTrial={id:'t1',createdAt:20,kind:'exposure',task:'打招呼',prediction:'被嘲笑',predictedProbability:70,durationSec:30,startLevel:6,peakLevel:7,endLevel:6,actualOutcome:'回了一声你好',outcomeResult:'did_not_happen',takeaway:'我可以先问候'}
const thought:ThoughtRecord={id:'r1',createdAt:50,situation:'会前',thought:'我会忘词',beliefBefore:60,anxietyBefore:5,distortionIds:['catastrophe','catastrophe'],evidenceFor:'',evidenceAgainst:'',balancedThought:'我可以看笔记',beliefAfter:40,anxietyAfter:5}
const data:EvidenceData={...EMPTY_EVIDENCE,exposureTrials:[trial,{...trial,id:'t2',predictedProbability:50,outcomeResult:'happened_coped'},{...trial,id:'t3',predictedProbability:90,outcomeResult:'unclear'}],thoughtRecords:[thought],waveSessions:[{id:'w',createdAt:10,durationSec:120,samples:[],startLevel:7,peakLevel:8,endLevel:6,prediction:'例',outcomeResult:'milder'}]}
describe('practice evidence',()=>{
  it('leaves empty averages undefined for display rather than implying zero risk',()=>{
    const s=computeEvidenceSummary(EMPTY_EVIDENCE);expect(s.totalPredictions).toBe(0);expect(s.pairedOccurrenceRate).toBeNull();expect(s.avgWaveDurationMin).toBeNull();expect(s.courageMilestones).toHaveLength(0)
  })
  it('uses the same sample for both comparison bars and excludes unclear observations',()=>{
    const s=computeEvidenceSummary(data)
    expect(s).toMatchObject({totalPredictions:4,milderCount:1,happenedCopedCount:1,unclearCount:1,avgPredictedProbability:70,pairedCount:2,pairedPredictedProbability:60,pairedOccurrenceRate:50,avgWaveDurationMin:2,avgWaveDrop:2})
    expect(s.actualCatastropheRate).toBeCloseTo(100/3);expect(s.topDistortions[0].count).toBe(1);expect(s.courageMilestones.some(x=>x.type==='思维')).toBe(true)
  })
  it('does not treat waves without a named prediction as tested outcomes',()=>{
    const s=computeEvidenceSummary({...EMPTY_EVIDENCE,waveSessions:[{...data.waveSessions[0],prediction:undefined}]});expect(s.totalPredictions).toBe(0);expect(s.wavesRiddenCount).toBe(1)
  })
  it('generates a transparent local report with observation and uncertainty',()=>{
    const report=generateTherapistReportMarkdown(data);expect(report).toContain('还不能判断 1');expect(report).toContain('练习时长不是症状消退时间');expect(report).toContain('我可以看笔记');expect(report).toContain('回了一声你好')
  })
})

it('reports reassessment of the original thought and the latest worry status', () => {
  const entries: EvidenceData = {
    ...EMPTY_EVIDENCE,
    thoughtRecords: [thought],
    worries: [{ id: '1', text: '项目', createdAt: 1, processedAt: 2, status: 'resolved' }],
  }
  expect(generateTherapistReportMarkdown(entries)).toContain('对原想法的相信程度变为 40%')
  expect(computeEvidenceSummary(entries).courageMilestones).toContainEqual(
    expect.objectContaining({ date: 2, text: '完成一项行动' }),
  )
})
