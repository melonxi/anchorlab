import type { AnxietyProfileId } from './anxietyProfile'
import type { InnerVoiceId } from './types'

export const ANXIETY_SCALE: readonly { level: number; label: string; hint: string }[] = [
  { level: 0, label: '完全平静', hint: '身体松弛，呼吸自然' },
  { level: 1, label: '几乎无感', hint: '平和安稳' },
  { level: 2, label: '轻微留意', hint: '略有一点思绪，不影响当下' },
  { level: 3, label: '轻度紧张', hint: '开始发紧，仍能自如应对' },
  { level: 4, label: '有些焦虑', hint: '能感觉到紧张，仍能做手头的事' },
  { level: 5, label: '中等焦虑', hint: '紧张开始分散注意力' },
  { level: 6, label: '明显焦虑', hint: '集中注意力需要一些努力' },
  { level: 7, label: '较强焦虑', hint: '很难专注于手头的事' },
  { level: 8, label: '强烈焦虑', hint: '很想离开当前情境' },
  { level: 9, label: '非常强烈', hint: '很难把注意力移开' },
  { level: 10, label: '极度焦虑', hint: '自己能想象的最强焦虑' },
]

/** Bourne Ch. 8: Four Inner Voices behind negative self-talk */
export const INNER_VOICES: readonly { id: InnerVoiceId; name: string; signature: string; trait: string }[] = [
  { id: 'worrier', name: '担心后果', signature: '“万一……”', trait: '反复推演最坏结果，高估危险' },
  { id: 'critic', name: '自我批评', signature: '“我真没用”', trait: '习惯自我指责、放大失误' },
  { id: 'victim', name: '感到无力', signature: '“我无能为力”', trait: '觉得改变不了现状、低估自己能力' },
  { id: 'perfectionist', name: '追求完美', signature: '“我必须做到最好”', trait: '用严苛标准逼迫自己，容不得一点差错' },
]

export const COGNITIVE_DISTORTIONS = [
  ['catastrophe', '灾难化', 'Catastrophizing', '把一件事直接推演到最坏结果。', '说错一句话，整个汇报就完了。'],
  ['probability', '高估概率', 'Probability overestimation', '把「有可能」当成「很可能」。', '对方还没回消息，肯定出了事。'],
  ['emotion', '情绪推理', 'Emotional reasoning', '把当下的感受当成已发生的事实。', '我感觉尴尬，所以一定表现很糟。'],
  ['mind', '读心术', 'Mind reading', '没核实就认定别人的想法。', '她没笑，一定不喜欢我。'],
  ['black-white', '非黑即白', 'All-or-nothing thinking', '只允许最好或最差两种结果。', '做不到完美，就不值得做。'],
  ['generalize', '以偏概全', 'Overgeneralization', '用一次经历预测所有将来。', '这次不顺，下次也不可能顺。'],
  ['should', '应该陈述', 'Should statements', '把期待变成不可违反的规则。', '我应该随时都表现得从容。'],
  ['cope', '低估应对能力', 'Underestimating coping', '忽略自己可以做的事或可以寻求的帮助。', '如果忘词，我就没办法继续。'],
  ['filter', '过滤正面', 'Mental filter', '只看见不顺利的部分。', '十个人说听懂了，我只记得那个皱眉的人。'],
  ['personal', '个人化', 'Personalization', '在证据不足时，把事情归咎于自己。', '大家都不说话，肯定是我搞砸了。'],
].map(([id, name, en, summary, example]) => ({ id, name, en, summary, example }))

/** Grounded coping statements adapted from Bourne Ch. 6 (without diagnosing bodily causes) */
export const SUPPORT_CARD_LINES = [
  ['如果这是我熟悉的', '焦虑反应，', '我可以先陪自己', '观察它慢慢过去，', '不必立刻对抗。'],
  ['我可以感到焦虑，', '同时照样应付眼前的事。'],
  ['不要和焦虑对抗——', '像观察海浪一样，', '允许它升起、回落。'],
  ['感到紧张', '不代表立刻有危险；', '我可以先停下来呼吸，', '再做决定。'],
  ['我以前度过过', '类似的紧张时刻，', '这一次也可以', '一步一步慢慢来。'],
  ['先做一个长长的呼气，', '把注意力放回', '脚底与周围。'],
  ['如果现在太吃力，', '我可以暂时退一步，', '稳住后再回来。'],
]

export const DEFAULT_COPING_CARDS = SUPPORT_CARD_LINES.map((lines, i) => ({
  id: `default-${i + 1}`,
  text: lines.join(''),
  createdAt: i,
}))

/** Starter exposure ladders using unified 0–10 Bourne Anxiety Scale (Ch. 3 & Ch. 7) */
export interface ExposureTemplate {
  id: string
  title: string
  guided: boolean
  profiles: readonly AnxietyProfileId[]
  steps: readonly { text: string; targetSuds: number }[]
}

export const EXPOSURE_TEMPLATES: readonly ExposureTemplate[] = [
  {
    id: 'social',
    title: '社交表达阶梯',
    guided: false,
    profiles: ['social', 'general'],
    steps: [
      { text: '向熟悉的人微笑并打声招呼', targetSuds: 2 },
      { text: '向熟悉的人问一个小问题', targetSuds: 3 },
      { text: '在轻松对话中表达一个个人偏好', targetSuds: 5 },
      { text: '在熟悉的小组里补充一句简短意见', targetSuds: 6 },
      { text: '在常去的小组里做 1–2 分钟分享', targetSuds: 8 },
    ],
  },
  {
    id: 'meeting',
    title: '会议与当众发言阶梯',
    guided: false,
    profiles: ['social'],
    steps: [
      { text: '在小会里先专注听完 15 分钟，不提前退场', targetSuds: 2 },
      { text: '提前写好一句要点，在 5 人以内的小会里说出来', targetSuds: 4 },
      { text: '在熟悉同事的会议中主动提出一个问题', targetSuds: 6 },
      { text: '对着熟悉的小组做 3 分钟简短汇报', targetSuds: 7 },
      { text: '在较大场合按要点完成一次 5 分钟发言', targetSuds: 9 },
    ],
  },
  {
    id: 'transit',
    title: '地铁与公共空间阶梯',
    guided: false,
    profiles: ['agoraphobia', 'phobia'],
    steps: [
      { text: '在熟悉车站入口附近停留 2 分钟', targetSuds: 2 },
      { text: '在非高峰时段进站后停留 3 分钟再离开', targetSuds: 4 },
      { text: '在非高峰时段坐一站熟悉路线', targetSuds: 5 },
      { text: '在熟悉路线独自坐两到三站', targetSuds: 7 },
      { text: '完成一次短程换乘并按日常节奏出行', targetSuds: 8 },
    ],
  },
  {
    id: 'store',
    title: '超市与独自外出阶梯',
    guided: false,
    profiles: ['agoraphobia'],
    steps: [
      { text: '走到家附近便利店门口停留 1 分钟', targetSuds: 2 },
      { text: '走进店内停留 2 分钟，不买东西也允许离开', targetSuds: 3 },
      { text: '独自挑 1 件小商品并走自助/快捷结账', targetSuds: 5 },
      { text: '在超市逛 5 分钟并买 2–3 件日用品', targetSuds: 7 },
      { text: '在人稍多时独自排队完成一次完整购物', targetSuds: 8 },
    ],
  },
  {
    id: 'elevator',
    title: '电梯与密闭空间阶梯',
    guided: false,
    profiles: ['phobia', 'agoraphobia'],
    steps: [
      { text: '站在电梯门外观察几趟电梯起落', targetSuds: 2 },
      { text: '走进静止的电梯停留 15 秒再走出来', targetSuds: 3 },
      { text: '在有人陪伴下乘电梯上下 1–2 层', targetSuds: 5 },
      { text: '独自乘电梯上下 2 层，出口处可先约好熟人', targetSuds: 7 },
      { text: '按日常需要独自乘电梯到达目标楼层', targetSuds: 8 },
    ],
  },
  {
    id: 'sensations',
    title: '躯体感觉 · 专业陪同规划',
    guided: true,
    profiles: ['panic', 'agoraphobia'],
    steps: [
      { text: '写下担心的身体感觉', targetSuds: 2 },
      { text: '记录它自然出现时的情境，不刻意诱发', targetSuds: 4 },
      { text: '和专业人员讨论这些感觉及是否需要检查', targetSuds: 5 },
      { text: '请专业人员评估是否适合做内感受暴露', targetSuds: 6 },
      { text: '与专业人员共同拟定练习与停止条件', targetSuds: 8 },
    ],
  },
]

export const SAFETY_BEHAVIORS_BY_PROFILE: Record<'ocd' | 'worry', readonly string[]> = {
  ocd: [
    '出门前反复回头检查门锁、电源或燃气',
    '已经洗干净后仍忍不住再洗一次手',
    '反复回忆刚才有没有做错或遗漏某件小事',
    '为了彻底放心，把同一段文字/数字反复核对多遍',
    '把已确认过的日常事务再次向家人求证',
  ],
  worry: [
    '对已评估过、无变化的身体感觉反复搜索症状',
    '为同一件小事反复向熟人或伴侣求安慰',
    '因焦虑而频繁刷新消息看对方是否回复',
    '在非关键发言前反复背稿超过三遍',
    '反复查看邮件、账单或日程确认有没有出错',
  ],
}

export const COMMON_SAFETY_BEHAVIORS = [
  ...SAFETY_BEHAVIORS_BY_PROFILE.worry.slice(0, 3),
  ...SAFETY_BEHAVIORS_BY_PROFILE.ocd.slice(0, 3),
]

export type PmrRegionId =
  | 'fists'
  | 'biceps'
  | 'triceps'
  | 'forehead'
  | 'eyes'
  | 'jaw'
  | 'neck'
  | 'shoulders'
  | 'shoulder_blades'
  | 'chest'
  | 'stomach'
  | 'lower_back'
  | 'buttocks'
  | 'thighs'
  | 'calves'
  | 'feet'

export interface PmrRegion {
  id: PmrRegionId
  region: string
  cue: string
  releaseCue: string
  passiveCue: string
  tenseSec: number
  releaseSec: number
  posterior?: boolean
  suggestRepeat?: boolean
  caution?: string
}

/**
 * 16 muscle groups from Edmund J. Bourne, "The Anxiety and Phobia Workbook" (5th Ed.), Ch. 4.
 * Tense phase set to 12s (approx. 2s to locate & engage the muscle + 10s hold), abrupt release 18s.
 */
export const PMR_SEQUENCE: readonly PmrRegion[] = [
  {
    id: 'fists',
    region: '双拳',
    cue: '轻轻握拳，留意手指和前臂的感觉',
    releaseCue: '松开手指，感受掌心的变化',
    passiveCue: '让双手与前臂自然摊开，松软下来',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'biceps',
    region: '肱二头肌',
    cue: '上臂保持稳定，掌心朝上，轻轻屈肘靠近肩膀',
    releaseCue: '慢慢放下双臂，对比收紧与松弛的落差',
    passiveCue: '感受上臂前侧一点点变沉、松弛',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'triceps',
    region: '肱三头肌',
    cue: '上臂朝前，缓缓伸肘，保留一点弯曲',
    releaseCue: '松开肘部，让整条手臂沉回支撑面',
    passiveCue: '让上臂后侧与肘关节放松',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
  },
  {
    id: 'forehead',
    region: '额头',
    cue: '轻轻抬起双眉，感受前额拉紧',
    releaseCue: '放下眉毛，让额头放松',
    passiveCue: '想象额头皮肤展开，平滑舒展',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'eyes',
    region: '眼周',
    cue: '轻轻闭上双眼，感受眼周肌群收缩',
    releaseCue: '轻柔松开眼睑，想象深层放松在眼周漫开',
    passiveCue: '让眼皮与眼眶周围卸下力气',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'jaw',
    region: '下颌',
    cue: '微微张口，留意下巴下方的感觉，不咬牙',
    releaseCue: '松开并微张双唇，让下巴自然松垂',
    passiveCue: '双唇微松，让下颌顺着重力自然垂下',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'neck',
    region: '颈部',
    cue: '头部保持正直，像微微点头一样轻收下巴',
    releaseCue: '回正松开，感受头部重量沉入支撑面',
    passiveCue: '让后颈与头部的重量完全交给靠背或枕头',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
    suggestRepeat: true,
    caution: '颈部不适时跳过',
  },
  {
    id: 'shoulders',
    region: '双肩',
    cue: '双肩轻轻向上提',
    releaseCue: '放下双肩，任双肩顺着重力下沉',
    passiveCue: '让双肩慢慢向下沉落，远离耳朵',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'shoulder_blades',
    region: '肩胛骨',
    cue: '双肩向后收拢，像要把两块肩胛骨贴在一起',
    releaseCue: '慢慢松开上背，感受肩胛间紧绷散去',
    passiveCue: '想象上背与肩胛之间的紧绷缓缓化开',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
    suggestRepeat: true,
    caution: '双肩保持下沉',
  },
  {
    id: 'chest',
    region: '胸部',
    cue: '自然呼吸，感受胸廓起伏',
    releaseCue: '缓缓呼气，想象胸口多余紧绷随呼气流出',
    passiveCue: '随每次自然呼气，让胸口渐渐松软敞开',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'stomach',
    region: '腹部',
    cue: '轻轻向内收腹，保持自然呼吸',
    releaseCue: '松开，想象放松的浪潮漫过腹部',
    passiveCue: '让腹部回软，随呼吸安稳起伏',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'lower_back',
    region: '下背部',
    cue: '腰背轻轻向后伸展，幅度要小',
    releaseCue: '放下腰背，感受腰部贴合支撑面变软',
    passiveCue: '想象下背部与腰际的紧张慢慢融化',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
    caution: '有下背痛或腰椎不适可直接跳过此步',
  },
  {
    id: 'buttocks',
    region: '臀部',
    cue: '收紧臀部肌肉向中间夹紧',
    releaseCue: '突然松开，想象髋部与臀肌变得松软无力',
    passiveCue: '感受髋部与臀部放松、下沉',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
  },
  {
    id: 'thighs',
    region: '大腿',
    cue: '轻轻伸膝，感受大腿前侧收紧，不锁死膝盖',
    releaseCue: '松开双腿，感受大腿的变化',
    passiveCue: '感受大腿肌肉慢慢变暖、变沉',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'calves',
    region: '小腿',
    cue: '脚尖轻轻向小腿方向回勾，感受小腿前侧发力',
    releaseCue: '松开脚踝，感受小腿前侧放松',
    passiveCue: '想象小腿肚的酸紧一点点松解流走',
    tenseSec: 12,
    releaseSec: 18,
    caution: '回勾力度适中，避免小腿抽筋',
  },
  {
    id: 'feet',
    region: '双脚',
    cue: '脚趾向下蜷曲收紧脚掌',
    releaseCue: '舒展脚趾，感受双脚安稳落地',
    passiveCue: '从脚底与脚趾开始，让紧绷流向地面',
    tenseSec: 12,
    releaseSec: 18,
  },
]

export const PASSIVE_PMR_ORDER: readonly PmrRegionId[] = [
  'feet',
  'calves',
  'thighs',
  'buttocks',
  'stomach',
  'chest',
  'shoulders',
  'fists',
  'neck',
  'jaw',
  'eyes',
  'forehead',
]
