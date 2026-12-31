// 홈에서 동료를 눌렀을 때의 표정과 몸짓. 화면에서 잠깐만 쓰고 기록에는 아무것도 적지 않는다.
// 문구마다 기분(Mood)이 있고, 기분에 맞는 몸짓 가운데 성격에 어울리는 것을 고른다
import type { Look } from '../pixel'
import type { SeatId } from './cast'

export type Mood = 'calm' | 'happy' | 'shy' | 'proud' | 'excited' | 'playful' | 'steady'
export type Move = 'nod' | 'tilt' | 'sway' | 'lean' | 'stretch' | 'turn' | 'wiggle' | 'hop' | 'hop2'

/**
 * 기분 → 표정. 이미 있는 눈썹, 입, 볼터치, 금색 별을 섞는다. 눈매는 건드리지 않고,
 * 볼터치와 별은 켜기만 하므로 사용자가 고른 것이 꺼지지 않는다.
 * flush(짙은 볼)와 sparkle(큰 별)은 이미 볼터치와 별을 고른 동료도 표정이 달라 보이게 하는 반응 전용 그림이다.
 * talk는 움직이는 동안 입을 벌렸다 닫는지, open은 그 뒤에도 입을 벌리고 있는지
 */
export const MOODS: Record<Mood, { label: string; face: Partial<Look>; talk?: boolean; open?: boolean; moves: Move[] }> = {
  calm: { label: '차분', face: { browStyle: 'soft', smirk: true }, moves: ['nod', 'tilt', 'sway', 'lean', 'stretch'] },
  happy: { label: '반가움', face: { browStyle: 'arch', smirk: true, blush: true }, talk: true, moves: ['hop', 'wiggle', 'nod', 'sway', 'tilt', 'lean'] },
  shy: { label: '수줍음', face: { browStyle: 'gentle', blush: true, flush: true }, moves: ['sway', 'tilt', 'turn', 'wiggle'] },
  proud: { label: '뿌듯함', face: { browStyle: 'arch', sideSmile: true, starEyes: true, sparkle: true }, moves: ['stretch', 'nod', 'lean', 'turn', 'hop'] },
  excited: { label: '신남', face: { browStyle: 'arch', smirk: true, blush: true, flush: true, starEyes: true, sparkle: true }, talk: true, open: true, moves: ['hop2', 'hop', 'wiggle', 'stretch', 'turn', 'tilt', 'lean'] },
  playful: { label: '장난', face: { browStyle: 'raised', sideSmile: true, blush: true }, moves: ['tilt', 'lean', 'wiggle', 'turn', 'hop'] },
  steady: { label: '든든함', face: { browStyle: 'bold', smirk: true, starEyes: true }, moves: ['nod', 'lean', 'stretch', 'hop', 'tilt'] },
}

/**
 * 기분을 얹은 모습. 받은 모습은 바꾸지 않는다. 평소와 입 모양이 꼭 달라지게, 이미 짓고 있는 미소면 다른 미소를 쓴다.
 * 뿔테 안경은 양쪽 입꼬리를 가려 미소가 보이지 않으므로 한쪽 미소로 바꾼다.
 * 커튼 가르마는 앞머리가 눈썹을 덮으므로, 눈썹으로만 다르던 반가움과 든든함을 짙은 볼과 큰 별로 구분한다
 */
export function moodLook<T extends Look>(look: T, mood: Mood): T {
  const { face } = MOODS[mood]
  const smiles = !!(face.smirk || face.sideSmile)
  const horn = !!look.glasses && !look.softGlasses
  const side = !look.sideSmile && (!!face.sideSmile || !!look.smirk || horn)
  const covered: Partial<Look> = look.hairStyle !== 'curtain-part' ? {} : mood === 'happy' ? { flush: true } : mood === 'steady' ? { sparkle: true } : {}
  return { ...look, ...face, ...covered, smirk: smiles && !side, sideSmile: smiles && side }
}

/** lift: 몸짓에서 머리가 올라가는 높이(px). 말풍선을 그만큼 더 띄운다. 크기는 index.css의 lm-*와 맞춘다 */
export const MOVES: Record<Move, { label: string; lift: number }> = {
  nod: { label: '끄덕끄덕', lift: 0 },
  tilt: { label: '갸웃', lift: 0 },
  sway: { label: '살랑살랑', lift: 0 },
  lean: { label: '다가서기', lift: 10 },
  stretch: { label: '기지개', lift: 14 },
  turn: { label: '돌아보기', lift: 6 },
  wiggle: { label: '들썩들썩', lift: 0 },
  hop: { label: '폴짝', lift: 20 },
  hop2: { label: '두 번 폴짝', lift: 16 },
}

/** 몸짓의 세기(k)와 길이(ms) */
export const PACES = { soft: { k: 0.75, ms: 1350 }, normal: { k: 1, ms: 1150 }, lively: { k: 1.15, ms: 1000 } }

/** 성격마다 잘하는 몸짓. 앞의 두 개가 더 자주 나온다. 셋을 잇달아 눌러도 남는 것이 있게 다섯 개 이상 둔다 */
export const HABITS: Record<string, { pace: keyof typeof PACES; moves: Move[] }> = {
  boan: { pace: 'soft', moves: ['nod', 'lean', 'tilt', 'sway', 'stretch'] },
  lead: { pace: 'normal', moves: ['nod', 'stretch', 'lean', 'sway', 'hop', 'tilt'] },
  bahee: { pace: 'soft', moves: ['tilt', 'nod', 'turn', 'lean', 'sway'] },
  jake: { pace: 'lively', moves: ['hop', 'lean', 'hop2', 'stretch', 'turn', 'nod'] },
  server: { pace: 'normal', moves: ['tilt', 'lean', 'turn', 'sway', 'nod', 'stretch'] },
  senior: { pace: 'soft', moves: ['sway', 'tilt', 'nod', 'turn', 'stretch'] },
  jiae: { pace: 'lively', moves: ['lean', 'wiggle', 'hop', 'tilt', 'turn', 'stretch'] },
  jungwon: { pace: 'normal', moves: ['turn', 'tilt', 'lean', 'nod', 'wiggle', 'stretch'] },
  coding: { pace: 'normal', moves: ['hop', 'wiggle', 'hop2', 'nod', 'stretch', 'tilt'] },
  peer: { pace: 'lively', moves: ['hop2', 'hop', 'wiggle', 'turn', 'stretch', 'lean'] },
  yeager: { pace: 'lively', moves: ['lean', 'hop', 'turn', 'nod', 'stretch', 'tilt'] },
  sunwoo: { pace: 'lively', moves: ['wiggle', 'hop2', 'hop', 'sway', 'tilt', 'turn'] },
}

/**
 * 몸짓 고르기. 세 자리가 마지막에 한 몸짓은 모두 빼므로, 같은 동료가 되풀이하지도 않고 잇달아 누른 셋이 겹치지도 않는다.
 * 기분에 맞는 것이 남지 않으면 그 성격의 다른 몸짓을 쓴다
 */
export function movePicker() {
  const last = new Map<SeatId, Move>()
  return (seat: SeatId, persona: string, mood: Mood): Move => {
    const used = new Set(last.values())
    const habit = HABITS[persona].moves
    const free = habit.filter((m) => !used.has(m))
    const fit = free.filter((m) => MOODS[mood].moves.includes(m))
    const pool = (fit.length ? fit : free).flatMap((m) => (habit.indexOf(m) < 2 ? [m, m] : [m]))
    const move = pool[Math.floor(Math.random() * pool.length)]
    last.set(seat, move)
    return move
  }
}
export const pickMove = movePicker()
