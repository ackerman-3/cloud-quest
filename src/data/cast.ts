import type { Line, Project, Quiz, Step } from '../types'
import { VOICE_BAHEE } from './voice-bahee'
import { VOICE_JIAE } from './voice-jiae'
import { VOICE_YEAGER } from './voice-yeager'
import { VOICE_BOAN } from './voice-boan'
import { VOICE_SERVER } from './voice-server'
import { VOICE_CODING } from './voice-coding'
import { VOICE_JAKE } from './voice-jake'
import { VOICE_JUNGWON } from './voice-jungwon'
import { VOICE_SUNWOO } from './voice-sunwoo'

/**
 * 팀 자리: 팀장·선배·동기 한 명씩. 자리마다 고를 수 있는 성격이 4가지 있고(mates.ts PERSONAS),
 * 프로젝트 대화·퀴즈도 고른 성격의 말투로 나온다. 원년 성격(lead·senior·peer)은 프로젝트 원문을 그대로 쓴다.
 */
export const SEATS = [
  { id: 'lead', label: '팀장' },
  { id: 'senior', label: '선배' },
  { id: 'peer', label: '동기' },
] as const
export type SeatId = (typeof SEATS)[number]['id']
/** 자리별 성격과 이름(mates.ts Mates를 그대로 넘겨도 된다) */
export type Cast = Record<SeatId, { persona: string; name: string }>

export interface Alt {
  id: string // 성격 id(FRIENDS·PERSONAS와 같음)
  seat: SeatId
  /**
   * 프로젝트 대사를 이 사람 말투로 다시 쓴 것. 키는 lineKey() 형식
   * (대화: "<프로젝트id>/<단계>/<줄>", 퀴즈 질문: "<프로젝트id>/<단계>/q").
   * 없는 줄은 원래 대사를 그대로 쓴다.
   */
  voice: Record<string, string>
}

/** 원년 성격 말고 새로 말투를 쓴 성격 목록 */
export const ALTS: Alt[] = [
  { id: 'boan', seat: 'lead', voice: VOICE_BOAN },
  { id: 'server', seat: 'senior', voice: VOICE_SERVER },
  { id: 'coding', seat: 'peer', voice: VOICE_CODING },
  { id: 'bahee', seat: 'lead', voice: VOICE_BAHEE },
  { id: 'jiae', seat: 'senior', voice: VOICE_JIAE },
  { id: 'yeager', seat: 'peer', voice: VOICE_YEAGER },
  { id: 'jake', seat: 'lead', voice: VOICE_JAKE },
  { id: 'jungwon', seat: 'senior', voice: VOICE_JUNGWON },
  { id: 'sunwoo', seat: 'peer', voice: VOICE_SUNWOO },
]

export const seatOf = (charId: string): SeatId | null =>
  SEATS.some((s) => s.id === charId) ? (charId as SeatId) : (ALTS.find((a) => a.id === charId)?.seat ?? null)

export const lineKey = (projectId: string, step: number, line: number | 'q') => `${projectId}/${step}/${line}`

// 대사 원문에 나오는 이름을 지금 그 자리 동료의 이름으로
const ORIGINAL_NAMES: [SeatId, RegExp, string][] = [
  ['lead', /(?<![로리])케이(?![션블크스])/g, '케이'],
  ['senior', /변의주/g, '변의주'],
  ['peer', /니콜라스/g, '니콜라스'],
]
export function renameMates(text: string, cast: Cast) {
  let t = text
  for (const [seat, re, original] of ORIGINAL_NAMES) {
    const name = cast[seat].name
    if (name === original) continue
    const end = name.charCodeAt(name.length - 1) - 0xac00
    const jong = end >= 0 && end <= 11171 ? end % 28 : 0
    const withParticle = new RegExp(`${re.source}(으로|로|이랑|랑|은|는|이|가|을|를|과|와)(?=[\\s,.!?…]|$)`, 'g')
    t = t.replace(withParticle, (_match, particle: string) => {
      const pair = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와'], ['이랑', '랑']].find((p) => p.includes(particle))
      return name + (pair ? pair[jong ? 0 : 1] : jong && jong !== 8 ? '으로' : '로')
    })
    t = t.replace(re, () => name)
  }
  return t
}

const voiceOf = (id: string) => ALTS.find((a) => a.id === id)?.voice

function castLine(l: Line, key: string, cast: Cast): Line {
  const seat = SEATS.find((s) => s.id === l.who)?.id
  const text = (seat ? voiceOf(cast[seat].persona)?.[key] : undefined) ?? l.text
  return { who: l.who, text: renameMates(text, cast) }
}
function castQuiz(q: Quiz, key: string, cast: Cast): Quiz {
  return { ...q, prompt: castLine({ who: q.who, text: q.prompt }, key, cast).text }
}

/** 지금 동료의 성격·이름으로 프로젝트 대화·퀴즈를 바꾼 사본. 화자 id(lead·senior·peer)는 그대로다 */
export function castProject(p: Project, cast: Cast): Project {
  const steps: Step[] = p.steps.map((st, i) => {
    if (st.t === 'talk') return { ...st, lines: st.lines.map((l, j) => castLine(l, lineKey(p.id, i, j), cast)) }
    if (st.t === 'quiz') return { ...st, quiz: castQuiz(st.quiz, lineKey(p.id, i, 'q'), cast) }
    return st
  })
  return { ...p, steps }
}
