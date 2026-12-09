import type { InnerVoiceId } from './types'

/**
 * Bourne Ch. 6 / Ch. 7 Anxiety Scale (0–10).
 * Level 4 is the early-intervention threshold before feeling out of control.
 */
export const ANXIETY_SCALE: readonly { level: number; label: string; hint: string }[] = [
  { level: 0, label: '完全平静', hint: '身体松弛，呼吸自然' },
  { level: 1, label: '几乎无感', hint: '平和安稳' },
  { level: 2, label: '轻微留意', hint: '略有一点思绪，不影响当下' },
  { level: 3, label: '轻度紧张', hint: '开始发紧，仍能自如应对' },
  { level: 4, label: '第 4 级 · 早期信号', hint: '适合开始呼吸或应对语的临界点' },
  { level: 5, label: '明显不适', hint: '心跳或思绪加快，暴露中可暂歇' },
  { level: 6, label: '较强焦虑', hint: '身体反应明显，想逃离或求安' },
  { level: 7, label: '高度紧张', hint: '注意力变窄，需要放慢节奏' },
  { level: 8, label: '接近惊恐', hint: '强烈躯体唤醒，先稳住呼吸' },
  { level: 9, label: '惊恐高峰', hint: '海浪顶点，允许它流过' },
  { level: 10, label: '极度恐慌', hint: '暂停一切要求，只陪自己度过' },
]

/** Bourne Ch. 8: Four Inner Voices behind negative self-talk */
export const INNER_VOICES: readonly { id: InnerVoiceId; name: string; signature: string; trait: string }[] = [
  { id: 'worrier', name: '担忧者', signature: '“万一……”', trait: '反复推演最坏结果，高估危险' },
  { id: 'critic', name: '批评者', signature: '“我真没用”', trait: '习惯自我指责、放大失误' },
  { id: 'victim', name: '受害者', signature: '“我无能为力”', trait: '觉得改变不了现状、低估自己能力' },
  { id: 'perfectionist', name: '完美主义者', signature: '“我必须做到最好”', trait: '用严苛标准逼迫自己，容不得一点差错' },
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
export const DEFAULT_COPING_CARDS = [
  '如果这是我熟悉的焦虑反应，我可以先陪自己观察它慢慢过去，不必立刻对抗。',
  '我可以感到焦虑，同时照样应付眼前的事。',
  '不要和焦虑对抗——像观察海浪一样，允许它升起、回落。',
  '感到紧张不代表立刻有危险；我可以先停下来呼吸，再做决定。',
  '我以前度过过类似的紧张时刻，这一次也可以一步一步慢慢来。',
  '先做一个长长的呼气，把注意力放回脚底与周围。',
  '如果现在太吃力，我可以暂时退一步，稳住后再回来。',
].map((text, i) => ({ id: `default-${i + 1}`, text, createdAt: i }))

/** Starter exposure ladders using unified 0–10 Bourne Anxiety Scale */
export const EXPOSURE_TEMPLATES = [
  {
    id: 'social',
    title: '社交表达阶梯',
    guided: false,
    steps: [
      { text: '向熟悉的人打声招呼', targetSuds: 3 },
      { text: '向熟悉的人问一个小问题', targetSuds: 4 },
      { text: '在低风险对话中表达一个偏好', targetSuds: 5 },
      { text: '在熟悉的小组里补充一句话', targetSuds: 7 },
      { text: '在常去的小组里分享一个简短意见', targetSuds: 8 },
    ],
  },
  {
    id: 'transit',
    title: '地铁与公共空间阶梯',
    guided: false,
    steps: [
      { text: '在熟悉车站的入口附近待一会儿', targetSuds: 3 },
      { text: '在非高峰时段进站后按计划离开', targetSuds: 4 },
      { text: '在非高峰时段坐一站', targetSuds: 5 },
      { text: '在熟悉的路线坐两站', targetSuds: 7 },
      { text: '试一段短程换乘，并按日常节奏出行', targetSuds: 8 },
    ],
  },
  {
    id: 'sensations',
    title: '躯体感觉 · 专业陪同规划',
    guided: true,
    steps: [
      { text: '写下担心的身体感觉', targetSuds: 2 },
      { text: '记录它自然出现时的情境，不刻意诱发', targetSuds: 4 },
      { text: '和专业人员讨论这些感觉及是否需要检查', targetSuds: 5 },
      { text: '请专业人员评估是否适合做内感受暴露', targetSuds: 6 },
      { text: '与专业人员共同拟定练习与停止条件', targetSuds: 8 },
    ],
  },
]

export const COMMON_SAFETY_BEHAVIORS = [
  '对已评估过、无变化的躯体感觉重复搜索',
  '为同一件小事反复向熟人求确认',
  '只因紧张而反复查看低风险消息',
  '在非重要发言前反复背稿超过三遍',
  '对已完成的日常小事反复回头检查',
  '发消息后频繁刷新看对方是否回复',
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
    cue: '握紧双拳，感受手指与前臂张力汇聚',
    releaseCue: '突然松开，体会双掌变软、温热散开',
    passiveCue: '让双手与前臂自然摊开，松软下来',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'biceps',
    region: '肱二头肌',
    cue: '前臂向肩部弯曲，像展示肌肉般收紧上臂前侧',
    releaseCue: '骤然放下双臂，对比收紧与松弛的落差',
    passiveCue: '感受上臂前侧一点点变沉、松弛',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'triceps',
    region: '肱三头肌',
    cue: '伸直双臂并轻锁手肘，收紧上臂后侧',
    releaseCue: '彻底松开肘部，让整条手臂沉回支撑面',
    passiveCue: '让上臂后侧与肘关节彻底放松',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
  },
  {
    id: 'forehead',
    region: '额头',
    cue: '尽量抬高双眉，感受前额拉紧',
    releaseCue: '立刻松开，想象额头变得平滑松软',
    passiveCue: '想象额头皮肤展开，平滑舒展',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'eyes',
    region: '眼周',
    cue: '紧紧闭上双眼，感受眼周肌群收缩',
    releaseCue: '轻柔松开眼睑，想象深层放松在眼周漫开',
    passiveCue: '让眼皮与眼眶周围彻底卸下力气',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'jaw',
    region: '下颌',
    cue: '大大张开嘴，拉伸下颌关节两侧肌肉',
    releaseCue: '松开并微张双唇，让下巴自然松垂',
    passiveCue: '双唇微松，让下颌顺着重力自然垂下',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'neck',
    region: '后颈',
    cue: '轻缓向后仰头，只专注颈后肌群（动作务必温和）',
    releaseCue: '回正松开，感受头部重量沉入支撑面',
    passiveCue: '让后颈与头部的重量完全交给靠背或枕头',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
    suggestRepeat: true,
    caution: '颈部敏感请轻柔用力，常紧绷可再练一轮',
  },
  {
    id: 'shoulders',
    region: '双肩',
    cue: '耸起双肩，尽量向耳朵方向贴近',
    releaseCue: '瞬间松肩，任双肩顺着重力彻底下沉',
    passiveCue: '让双肩慢慢向下沉落，远离耳朵',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'shoulder_blades',
    region: '肩胛骨',
    cue: '双肩向后收拢，像要把两块肩胛骨贴在一起',
    releaseCue: '骤然松开上背，感受肩胛间紧绷散去',
    passiveCue: '想象上背与肩胛之间的紧绷缓缓化开',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
    suggestRepeat: true,
    caution: '此区域最易堆积压力，可再练一轮',
  },
  {
    id: 'chest',
    region: '胸部',
    cue: '深吸一口气，轻柔屏住感受胸廓扩张',
    releaseCue: '缓缓呼气，想象胸口多余紧绷随呼气流出',
    passiveCue: '随每次自然呼气，让胸口渐渐松软敞开',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'stomach',
    region: '腹部',
    cue: '向内收紧腹部肌肉，保持稳定',
    releaseCue: '彻底松开，想象放松的浪潮漫过腹部',
    passiveCue: '让腹部彻底回软，随呼吸安稳起伏',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'lower_back',
    region: '下背部',
    cue: '轻柔向上微弓下背（如有腰痛请直接跳过）',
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
    passiveCue: '感受髋部与臀部彻底放松、下沉',
    tenseSec: 12,
    releaseSec: 18,
    posterior: true,
  },
  {
    id: 'thighs',
    region: '大腿',
    cue: '从髋部到大腿一直收紧至膝盖',
    releaseCue: '骤然释放，感受大腿肌肉彻底展平松弛',
    passiveCue: '让双腿大腿肌肉变暖、变沉、展平',
    tenseSec: 12,
    releaseSec: 18,
  },
  {
    id: 'calves',
    region: '小腿',
    cue: '脚尖向自己方向回勾，收紧小腿（轻柔防抽筋）',
    releaseCue: '松开脚踝，留意小腿肚松下来的轻松感',
    passiveCue: '想象小腿肚的酸紧一点点松解流走',
    tenseSec: 12,
    releaseSec: 18,
    caution: '回勾力度适中，避免小腿抽筋',
  },
  {
    id: 'feet',
    region: '双脚',
    cue: '脚趾向下蜷曲收紧脚掌',
    releaseCue: '彻底舒展脚趾，感受双脚安稳落地',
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
