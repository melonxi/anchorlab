export type AnxietyProfileId =
  | 'panic'
  | 'agoraphobia'
  | 'social'
  | 'phobia'
  | 'worry'
  | 'ocd'
  | 'general'

export type PlanAction =
  | 'panic'
  | 'exposure'
  | 'safety'
  | 'thought'
  | 'accept'
  | 'worry'
  | 'cycle'
  | 'cards'
  | 'relax'

export type PlanTone = 'sage' | 'mist' | 'sand'
export type PlanArt = 'path' | 'wave' | 'steps' | 'thought' | 'pause'

export interface AnxietyProfileOption {
  id: AnxietyProfileId
  label: string
  headline: string
  description: string
  insight: string
  professionalNote?: string
  relaxHint?: string
  steps: PlanStep[]
}

export interface PlanStep {
  action: PlanAction
  title: string
  summary: string
  cta: string
  tone: PlanTone
  art: PlanArt
}

export interface RecoveryPlan {
  profiles: AnxietyProfileId[]
  label: string
  insight: string
  professionalNote?: string
  relaxHint?: string
  steps: PlanStep[]
}

export interface PanicSignalCard {
  id: string
  short: string
  sensation: string
  fearThought: string
  reality: string
  copingLine: string
}

export const ANXIETY_PROFILE_IDS: readonly AnxietyProfileId[] = [
  'panic',
  'agoraphobia',
  'social',
  'phobia',
  'worry',
  'ocd',
  'general',
]

/**
 * Adapted from Edmund J. Bourne, "The Anxiety and Phobia Workbook" (5th Ed.),
 * Ch. 1 (Anxiety Disorders & Self-Diagnosis) and Ch. 3 (Problem Effectiveness Chart).
 */
export const ANXIETY_PROFILES: readonly AnxietyProfileOption[] = [
  {
    id: 'panic',
    label: '惊恐反应',
    headline: '突然袭来的心慌与失控感',
    description: '心跳突快、胸闷头晕，担心下一刻会出事或晕倒',
    insight: '惊恐发作极其难受，但本身并不危险。最关键的是打破「身体不适＝马上出事」的联想，并用日常放松降低身体的警觉度。',
    professionalNote: '若属于首次或新发的心悸、胸痛、持续头晕，建议先请医生排除身体原因。',
    relaxHint: '身体常处于紧绷状态时，去「此刻」做 3 分钟呼吸或肌肉放松打底',
    steps: [
      {
        action: 'panic',
        title: '解除身体警报',
        summary: '看清心跳、胸闷、头晕背后的真实机制，把安抚句存成随身支持卡',
        cta: '查看身体信号',
        tone: 'mist',
        art: 'wave',
      },
      {
        action: 'relax',
        title: '每日放松打底',
        summary: '在平稳时练习腹式呼吸或渐进肌肉放松，慢慢降下身体的警报阈值',
        cta: '去此刻放松',
        tone: 'sage',
        art: 'pause',
      },
      {
        action: 'thought',
        title: '松动灾难预想',
        summary: '当脑海里又担心「下一次发作怎么办」时，换一个更公平的角度',
        cta: '理一理念头',
        tone: 'sand',
        art: 'thought',
      },
    ],
  },
  {
    id: 'agoraphobia',
    label: '场所回避',
    headline: '怕被困住，开始躲着某些场合',
    description: '担心难受时走不掉，逐渐回避地铁、商场、电梯或独自出门',
    insight: '回避能换来片刻安心，却会让生活半径越来越小。先不再害怕难受本身，再把回避的场合拆成极小的一步步重新走回去。',
    relaxHint: '出发前或回来后，可以去「此刻」做几分钟呼吸稳住身体',
    steps: [
      {
        action: 'exposure',
        title: '搭一座勇气阶梯',
        summary: '把不敢去的场合拆成从轻到重的小步，在自己能承受的范围内逐步接近',
        cta: '进入阶梯',
        tone: 'sand',
        art: 'steps',
      },
      {
        action: 'panic',
        title: '解除身体警报',
        summary: '提前认识惊恐时的身体反应，减少「万一在外面发作」的恐惧',
        cta: '查看身体信号',
        tone: 'mist',
        art: 'wave',
      },
      {
        action: 'thought',
        title: '调整自我对话',
        summary: '把「我会被困死在这里」换成具体、温和、能陪自己走过去的话',
        cta: '理一理念头',
        tone: 'sage',
        art: 'thought',
      },
    ],
  },
  {
    id: 'social',
    label: '社交紧张',
    headline: '在人前怕出丑、说错话或被评价',
    description: '会议发言、聚会或被注视时特别紧张，总想找理由躲开',
    insight: '社交紧张常由回避和过度预想他人评价维持。最有效的是从小步尝试开始，再用真实经历修正脑海里的预测。',
    relaxHint: '上场前心慌手紧，可以先去「此刻」做 1–3 分钟慢呼吸',
    steps: [
      {
        action: 'exposure',
        title: '搭一座勇气阶梯',
        summary: '从最轻的社交小步开始尝试，并在每次结束后核对「预测与现实」',
        cta: '进入阶梯',
        tone: 'sand',
        art: 'steps',
      },
      {
        action: 'thought',
        title: '松动脑海里的预想',
        summary: '写下「别人肯定会笑我」这类想法，核对事实或换一句更公平的话',
        cta: '理一理念头',
        tone: 'mist',
        art: 'thought',
      },
    ],
  },
  {
    id: 'phobia',
    label: '特定恐惧',
    headline: '特别害怕某一个具体事物或场景',
    description: '平时还好，但面对乘机、高处、看牙或某种特定对象时极度害怕',
    insight: '针对特定事物的恐惧，最直接的方法是在放松的基础上，把面对的过程拆成从易到难的阶梯，让大脑重新学会安全。',
    relaxHint: '练习前先去「此刻」让身体松下来，会让接近过程轻松很多',
    steps: [
      {
        action: 'exposure',
        title: '搭一座勇气阶梯',
        summary: '把害怕的场景拆成 4–6 级小台阶，从最轻松的一级开始逐步脱敏',
        cta: '进入阶梯',
        tone: 'sand',
        art: 'steps',
      },
      {
        action: 'thought',
        title: '准备场景支持卡',
        summary: '替换掉面对该场景时最吓人的念头，留下一张随时能翻看的支持卡',
        cta: '理一理念头',
        tone: 'sage',
        art: 'thought',
      },
    ],
  },
  {
    id: 'worry',
    label: '持续担忧',
    headline: '脑子停不下来，反复担心很多事',
    description: '常为工作、健康、关系等反复想「万一……」，紧绷、疲惫或难眠',
    insight: '持续担忧常让人困在反复推演里。最有效的是把担忧集中处理：可控的拆成一小步，不可控的练习放手，并减少反复查证。',
    relaxHint: '思绪绷得太紧时，也可以去「此刻」做肌肉放松把注意力带回身体',
    steps: [
      {
        action: 'worry',
        title: '担忧时间 · 分流处理',
        summary: '在约定时段集中处理担忧：能行动的写下一步，不能控的先放下',
        cta: '打开担忧箱',
        tone: 'mist',
        art: 'path',
      },
      {
        action: 'thought',
        title: '理一理念头',
        summary: '看清「万一……」背后是否高估了风险，或练习与停不下来的念头拉开距离',
        cta: '写下念头',
        tone: 'sage',
        art: 'thought',
      },
      {
        action: 'safety',
        title: '减少反复查证',
        summary: '觉察刷消息、搜症状、反复求安慰的冲动，练习先延迟几分钟再看',
        cta: '去练习延迟',
        tone: 'sand',
        art: 'pause',
      },
    ],
  },
  {
    id: 'ocd',
    label: '反复确认',
    headline: '挥之不去的念头，或忍不住反复检查',
    description: '明知不合理却反复冒出念头，或总想再确认、检查、清洗才安心',
    insight: '反复确认能换来片刻安心，却会让下一次冲动更强。温和练习延迟确认，并把侵入念头当作大脑的随机杂音，不与它争辩。',
    professionalNote: '如果反复念头或检查已明显影响日常生活，建议同时寻求熟悉 ERP（暴露与反应阻止）的专业人员支持。',
    steps: [
      {
        action: 'safety',
        title: '延迟反复确认',
        summary: '当检查或确认的冲动上来时，试着先等几分钟，观察不安自己回落',
        cta: '开始延迟练习',
        tone: 'sand',
        art: 'pause',
      },
      {
        action: 'accept',
        title: '与念头拉开距离',
        summary: '不急着证明念头对错，把它当作飘过的云或大脑杂音，轻轻放它经过',
        cta: '进入接纳练习',
        tone: 'mist',
        art: 'wave',
      },
    ],
  },
  {
    id: 'general',
    label: '日常紧绷',
    headline: '说不清具体哪一种，只是日常比较紧绷',
    description: '最近压力偏大、容易紧张，想慢慢找回平稳与掌控感',
    insight: '不需要给自己贴标签。每天给身体一点松弛，在紧绷时理清一两个念头、看清自己的反应循环，就已经在稳稳向前。',
    relaxHint: '想先让身体松一口气，随时去「此刻」做呼吸或肌肉放松',
    steps: [
      {
        action: 'thought',
        title: '理一理念头',
        summary: '写下最近让你心里发沉的一句话，换个角度看看，或让它轻轻经过',
        cta: '写下念头',
        tone: 'mist',
        art: 'thought',
      },
      {
        action: 'cycle',
        title: '看见自己的紧张循环',
        summary: '挑一次最近的紧张时刻，一步步看清想法、身体和行为是怎么连起来的',
        cta: '画一次循环',
        tone: 'sage',
        art: 'path',
      },
      {
        action: 'cards',
        title: '翻看我的支持卡',
        summary: '读一读陪伴自己的话，或写下一句留给下次紧张时的自己',
        cta: '打开支持卡',
        tone: 'sand',
        art: 'pause',
      },
    ],
  },
]

export const SELECTABLE_PROFILES = ANXIETY_PROFILES.filter(p => p.id !== 'general')

export function getProfile(id: AnxietyProfileId): AnxietyProfileOption {
  return ANXIETY_PROFILES.find(p => p.id === id) ?? ANXIETY_PROFILES[ANXIETY_PROFILES.length - 1]
}

export function buildRecoveryPlan(rawIds: AnxietyProfileId[]): RecoveryPlan {
  const unique = [...new Set(rawIds)].filter((id): id is AnxietyProfileId => ANXIETY_PROFILE_IDS.includes(id))
  const ids: AnxietyProfileId[] = unique.length ? unique.slice(0, 2) : ['general']
  const picked = ids.map(getProfile)

  if (picked.length === 1) {
    const only = picked[0]
    return {
      profiles: ids,
      label: only.label,
      insight: only.insight,
      professionalNote: only.professionalNote,
      relaxHint: only.relaxHint,
      steps: only.steps.slice(0, 3),
    }
  }

  // Combine 2 co-occurring profiles cleanly: take each profile's #1 step first, then fill up to 3 distinct actions
  const seen = new Set<PlanAction>()
  const merged: PlanStep[] = []
  const add = (step: PlanStep) => {
    if (merged.length >= 3 || seen.has(step.action)) return
    seen.add(step.action)
    merged.push(step)
  }

  for (const p of picked) if (p.steps[0]) add(p.steps[0])
  for (const p of picked) for (const s of p.steps.slice(1)) add(s)

  return {
    profiles: ids,
    label: picked.map(p => p.label).join(' · '),
    insight: `你同时面对${picked.map(p => p.label).join('与')}。这里为你合并了最核心的 ${merged.length} 步，每次只需挑最顺手的一步开始。`,
    professionalNote: picked.map(p => p.professionalNote).find(Boolean),
    relaxHint: picked.map(p => p.relaxHint).find(Boolean),
    steps: merged,
  }
}

/**
 * Bourne Ch. 6 ("Deflate the Danger"): Non-catastrophic explanations for familiar panic sensations.
 */
export interface ThoughtGuide {
  placeholder: string
  prompts: readonly string[]
  defusionNote: string
}

/**
 * Bourne Ch. 8 Socratic questioning tailored to each anxiety profile,
 * plus Ch. 1 / Ch. 19 defusion framing (especially important for OCD so users don't debate obsessions).
 */
export function getThoughtGuide(profiles?: AnxietyProfileId[]): ThoughtGuide {
  const primary = profiles?.[0] ?? 'general'
  switch (primary) {
    case 'social':
      return {
        placeholder: '例如：我一紧张就会说错话，大家都会觉得我很蠢',
        prompts: [
          '别人真的在紧盯着我的每一个细节，还是也在忙自己的事？',
          '就算说话时稍微停顿或脸红，别人通常会在意多久？',
          '如果好朋友在发言前这样想，我会怎么安抚他？',
        ],
        defusionNote: '不需要逼自己立刻变得毫无破绽，让评价的念头轻轻经过，再把注意力带回眼前正在说的内容。',
      }
    case 'panic':
    case 'agoraphobia':
      return {
        placeholder: '例如：万一待会儿在外面突然难受、走不掉怎么办',
        prompts: [
          '过去类似难受的时候，我担心的最坏结果真的发生过吗？',
          '如果真的感到不舒服，我具体有哪些办法可以暂歇和稳住自己？',
          '我是不是把「非常难受」当成了「非常危险」？',
        ],
        defusionNote: '身体警报升起时，越对抗越紧绷；先观察这个念头，允许不适像浪潮一样自己见顶、回落。',
      }
    case 'phobia':
      return {
        placeholder: '例如：进了电梯我肯定会喘不过气、彻底撑不住',
        prompts: [
          '这件事实际出意外的概率有多大？有没有被我放大？',
          '如果感到紧张，我可以借助哪些具体的呼吸或暂停方式度过？',
          '我能不能用「我现在有点怕，但可以一步步适应」替代绝对的结论？',
        ],
        defusionNote: '害怕的念头只是条件反射拉响的警报，你可以带着它一起，按自己的节奏慢慢靠近。',
      }
    case 'worry':
      return {
        placeholder: '例如：万一这个决定做错了，后面一切都会搞砸',
        prompts: [
          '这件事真正按最坏情况发生的概率有多大？有哪些证据不支持它？',
          '就算出现小波折，我真的完全无力应对吗？',
          '继续反复推演，能帮我现在解决问题，还是只会让我更累？',
        ],
        defusionNote: '很多「万一……」没有标准答案。看清它只是大脑在反复预警，然后温和地把注意力拉回当下。',
      }
    case 'ocd':
      return {
        placeholder: '例如：脑海里一直冒出「门好像没锁好」的念头',
        prompts: [
          '这个念头是真实危险，还是强迫冲动制造的「大脑杂音」？',
          '我越想证明它「绝对安全」，是不是反而越停不下来？',
          '我愿意先带着一点点不确定，继续做手头的事吗？',
        ],
        defusionNote: '对反复冒出的侵入念头，越辩论、越求证往往越粘人。把它当作大脑的随机杂音，不分析、不赶走，让它自己飘过。',
      }
    default:
      return {
        placeholder: '写下一句此刻在脑海里打转的话',
        prompts: [
          '有哪些事实支持这个想法，又有哪些事实被我忽略了？',
          '如果最要好的朋友这样想，你会怎么回应他？',
          '有没有一句更公平、而且你自己真正相信的说法？',
        ],
        defusionNote: '念头只是脑海里经过的一句话，不等于事实。你可以允许它在场，同时照样过眼前这一刻。',
      }
  }
}

export const PANIC_SIGNALS: readonly PanicSignalCard[] = [
  {
    id: 'heart',
    short: '心跳骤快',
    sensation: '心跳突然加快、砰砰乱跳',
    fearThought: '「心跳这么猛，会不会是心脏出问题了？」',
    reality:
      '这是身体释放肾上腺素、启动保护机制时的自然反应。在医生已排除心脏器质性问题的前提下，健康的心脏完全能承受短时间的心率加快，随着肾上腺素代谢，心跳会自己慢下来。',
    copingLine: '心跳加快只是身体的保护反应，不是心脏出事；我可以先停下来呼吸，等它慢慢回落。',
  },
  {
    id: 'breath',
    short: '胸闷气短',
    sensation: '胸口发紧、感觉吸不进足够的气',
    fearThought: '「我是不是快喘不过气、要窒息了？」',
    reality:
      '紧张时胸廓与肩颈肌肉收紧，加上呼吸变浅变快，会带来「气不够」的错觉。其实肺部和气道都在正常工作，大脑也有自动呼吸反射，不会因为焦虑而停止呼吸。放慢呼气会让胸口慢慢松开。',
    copingLine: '胸口发紧是紧张带来的肌肉收紧，不是窒息；把呼气放长一点，呼吸会自然顺畅起来。',
  },
  {
    id: 'dizzy',
    short: '头晕发飘',
    sensation: '头晕目眩、脚下像踩在棉花上',
    fearThought: '「我天旋地转的，马上就要晕倒了。」',
    reality:
      '快速呼吸会让脑部血管轻微收缩，带来一阵发飘或头重脚轻的感觉。真正晕倒通常伴随血压骤降，而焦虑时血压往往略有上升，因此单纯因惊恐发作而晕倒其实非常少见。',
    copingLine: '一阵头晕只是呼吸偏快引起的暂时变化，并不代表我会晕倒；我可以让双脚稳稳踩实地面。',
  },
  {
    id: 'legs',
    short: '腿软发抖',
    sensation: '双腿发软、手脚发麻或微微颤抖',
    fearThought: '「我的腿软得像面条，马上就要站不住了。」',
    reality:
      '肾上腺素会让血液迅速涌向大肌肉群，同时肌肉进入高度预备状态，这会让人感到发软、发麻或微抖。这只是感受上的变化，你的双腿其实依然有力气支撑自己走动。',
    copingLine: '腿软和发抖只是肾上腺素带来的感觉，我的双腿依然稳固，可以陪我慢慢走过这一刻。',
  },
  {
    id: 'unreal',
    short: '不真实感',
    sensation: '周围像隔着一层雾、感觉「不太真实」',
    fearThought: '「这种感觉太怪了，我是不是快发疯了？」',
    reality:
      '高度紧张和急促呼吸会让大脑短暂进入类似「抽离保护」的状态，让人觉得自己或周围有点疏离。它虽然诡异难受，但只是暂时的应激反应，从来不会把人变成精神失常。',
    copingLine: '这种不真实感只是过度紧张时的暂时保护反应，并不代表失常，等身体平静下来它就会散去。',
  },
  {
    id: 'control',
    short: '怕失控',
    sensation: '全身紧绷、脑中一片空白，只想立刻逃走',
    fearThought: '「我撑不住了，我会彻底失控做出奇怪的事。」',
    reality:
      '惊恐时你的大脑把所有注意力都集中在「保护自己、尽快离开」上，感官反而格外警觉，并不会做出失控伤人或疯狂的举动。允许自己暂停、放缓节奏，这股浪潮通常在几分钟内就会见顶回落。',
    copingLine: '想逃走只是警报拉响的冲动，不代表我会失控；我可以先停在原地呼吸，看着这阵浪潮慢慢过去。',
  },
]
