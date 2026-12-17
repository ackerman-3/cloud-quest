// 동료 3명(팀장·선배·동기): 성격은 말투·취향만, 외모·성별·이름은 따로 저장한다.
// 어떤 성격에 어떤 모습이든 쓸 수 있고, 모습이나 성격을 바꿔도 팀워크는 자리에 남는다.
import type { BrowStyle, Hair, Look } from '../pixel'
import { SEATS, type SeatId } from './cast'
import { CHARS, type CharCfg } from './characters'
import { DEFAULT_CAST } from './team'

export type Gender = 'f' | 'm'
export interface Mate {
  name: string
  gender: Gender
  /** 성격 id(PERSONAS) */
  persona: string
  look: Look
  /** 마지막으로 꾸민 시각. 두 기기의 기록을 합칠 때 나중 것을 쓴다 */
  at?: number
}
export type Mates = Record<SeatId, Mate>

export const SEAT_IDS = SEATS.map((s) => s.id)
export const seatLabel = (seat: SeatId) => SEATS.find((s) => s.id === seat)!.label
const SEAT_ROLE: Record<SeatId, string> = {
  lead: '클라우드사업팀 팀장',
  senior: '클라우드 아키텍트(선배)',
  peer: '입사 동기',
}

/** 고를 수 있는 성격(자리마다 4가지). 프로젝트 말투는 cast.ts의 voice, 사무실 대화·취향은 FRIENDS */
export const PERSONAS: { id: string; seat: SeatId; emoji: string; label: string; desc: string; gender: Gender }[] = [
  { id: 'boan', seat: 'lead', emoji: '🗂️', label: '차분한 확인형', desc: '믿고 맡기되 마지막 확인은 꼭 하는 존댓말 팀장', gender: 'f' },
  { id: 'lead', seat: 'lead', emoji: '🌟', label: '칭찬 스티커형', desc: '잘한 일을 콕 집어 칭찬하고 스티커까지 붙여 주는 팀장', gender: 'm' },
  { id: 'bahee', seat: 'lead', emoji: '🧹', label: '무뚝뚝한 챙김형', desc: '짧은 반말에 깐깐하지만 은근히 챙겨 주는 팀장', gender: 'm' },
  { id: 'jake', seat: 'lead', emoji: '🏓', label: '밝은 승부사형', desc: '영어를 섞어 쓰고 장난기와 승부욕이 많은 팀장', gender: 'm' },
  { id: 'server', seat: 'senior', emoji: '✏️', label: '그림 설명형', desc: '질문을 반기고 보드에 그려서 알려 주는 선배', gender: 'm' },
  { id: 'senior', seat: 'senior', emoji: '🪴', label: '조곤조곤 다정형', desc: '말수는 적지만 옆에서 챙겨 주는 다육이 집사 선배', gender: 'm' },
  { id: 'jiae', seat: 'senior', emoji: '🔧', label: '털털한 실험가형', desc: '새 기술이라면 일단 만들어 보는 반말 선배', gender: 'f' },
  { id: 'jungwon', seat: 'senior', emoji: '⏱️', label: '영리한 현실파', desc: '평소엔 장난스럽고 업무에선 단호한 존댓말 선배', gender: 'm' },
  { id: 'coding', seat: 'peer', emoji: '✅', label: '체크리스트형', desc: '배운 것을 하나씩 정리하는 친근한 동기', gender: 'f' },
  { id: 'peer', seat: 'peer', emoji: '🍖', label: '활발한 먹보형', desc: '먹는 것과 운동을 좋아하는 에너지 넘치는 동기', gender: 'm' },
  { id: 'yeager', seat: 'peer', emoji: '⚡', label: '직진 행동파', desc: '비효율을 못 참고 바로 움직이는 동기', gender: 'm' },
  { id: 'sunwoo', seat: 'peer', emoji: '🌞', label: '햇살 리액션형', desc: '리액션이 크고 연습할 땐 진지한 동기', gender: 'm' },
]
export const personaOf = (id: string) => PERSONAS.find((x) => x.id === id)

export const HAIRS: { id: Hair; label: string; gender?: Gender }[] = [
  { id: 'bob-1', label: '단발 1', gender: 'f' },
  { id: 'bob-2', label: '단발 2', gender: 'f' },
  { id: 'hippie', label: '히피펌', gender: 'f' },
  { id: 'puff-curls', label: '폭탄머리', gender: 'f' },
  { id: 'half-up', label: '반묶음', gender: 'f' },
  { id: 'twin-buns', label: '방울번', gender: 'f' },
  { id: 'flower-wave', label: '꽃핀 웨이브', gender: 'f' },
  { id: 'ribbon-pony', label: '리본 포니테일', gender: 'f' },
  { id: 'ribbon-tails', label: '리본 양갈래', gender: 'f' },
  { id: 'petal-bob', label: '꽃잎 단발', gender: 'f' },
  { id: 'twin-braids', label: '양갈래', gender: 'f' },
  { id: 'long', label: '긴 생머리', gender: 'f' },
  { id: 'wave', label: '긴 웨이브', gender: 'f' },
  { id: 'pony', label: '포니테일', gender: 'f' },
  { id: 'lowpony', label: '낮은 묶음', gender: 'f' },
  { id: 'bun', label: '올림머리', gender: 'f' },
  { id: 'short-f', label: '숏컷', gender: 'f' },
  { id: 'see-through', label: '시스루 댄디', gender: 'm' },
  { id: 'volume-part', label: '볼륨 가르마', gender: 'm' },
  { id: 'wolf-1', label: '울프컷 1', gender: 'm' },
  { id: 'wolf-2', label: '울프컷 2', gender: 'm' },
  { id: 'comma', label: '쉼표 가르마', gender: 'm' },
  { id: 'quiff', label: '올린 앞머리', gender: 'm' },
  { id: 'top-knot', label: '작은 상투', gender: 'm' },
  { id: 'swept', label: '넘긴 앞머리', gender: 'm' },
  { id: 'side', label: '옆 가르마', gender: 'm' },
  { id: 'center', label: '가운데 가르마', gender: 'm' },
  { id: 'messy', label: '부스스', gender: 'm' },
  { id: 'twoblock', label: '투블럭', gender: 'm' },
  { id: 'curly', label: '곱슬', gender: 'm' },
  { id: 'slick', label: '올백', gender: 'm' },
  { id: 'buzz', label: '짧은 머리', gender: 'm' },
  { id: 'bald', label: '대머리' },
]
export const SKINS = ['#fbe5d8', '#f7d7bd', '#efc19d', '#d6a07a', '#b07a55']
export const HAIR_COLORS = ['#17151a', '#392d2c', '#5b3a28', '#8a6248', '#b2563a', '#e3b862', '#9a9ca2', '#f0a3bd', '#3d5a94', '#8a74b8', '#d8e4f2', '#cab6e8']
export const EYE_COLORS = ['#302637', '#754638', '#b26b36', '#c59b42', '#538753', '#298581', '#3773b8', '#788ba6', '#8951b2', '#be5782']
export const CLOTH_COLORS = ['#f7f7f9', '#262a35', '#384c65', '#3b6fd8', '#a9c6ac', '#2f6e5f', '#f5c84c', '#c0603e', '#a63c3c', '#f4c6d0', '#8f7fe0', '#cbb595']
export const PANTS_COLORS = ['#262a35', '#404b59', '#3a3f4a', '#a9bccf', '#cbb595', '#5b4636', '#f0f0f0', '#6b5a70']

// ── 옷 ──
export type OutfitId = 'tee' | 'print' | 'shirt' | 'rolled' | 'tie' | 'vneck' | 'hoodie' | 'jacket' | 'suit'
export const OUTFITS: { id: OutfitId; label: string }[] = [
  { id: 'tee', label: '티셔츠' },
  { id: 'print', label: '프린트 티' },
  { id: 'shirt', label: '셔츠' },
  { id: 'rolled', label: '걷은 셔츠' },
  { id: 'tie', label: '넥타이' },
  { id: 'vneck', label: '니트' },
  { id: 'hoodie', label: '후드 집업' },
  { id: 'jacket', label: '재킷' },
  { id: 'suit', label: '정장' },
]
export function outfitOf(l: Look): OutfitId {
  if (l.jacket) return l.hoodie ? 'hoodie' : l.tie ? 'suit' : 'jacket'
  if (l.vneck) return 'vneck'
  if (l.tie) return 'tie'
  if (l.shirt) return l.rolled ? 'rolled' : 'shirt'
  return l.print ? 'print' : 'tee'
}
/** 눈에 가장 많이 보이는 옷 색 */
export const mainColor = (l: Look) => l.jacket ?? l.vneck ?? l.top
/** 겉옷 안에 다른 상의가 보이는 옷인지 */
export const hasInner = (l: Look) => !!(l.jacket || l.vneck)

export function withOutfit(l: Look, id: OutfitId, color = mainColor(l)): Look {
  const rest: Look = { ...l }
  for (const k of ['jacket', 'hoodie', 'tie', 'vneck', 'shirt', 'rolled', 'print'] as const) delete rest[k]
  const inner = hasInner(l) ? l.top : '#f7f7f9'
  const tie = l.tie ?? '#2f4f7f'
  switch (id) {
    case 'tee':
      return { ...rest, top: color }
    case 'print':
      return { ...rest, top: color, print: true }
    case 'shirt':
      return { ...rest, top: color, shirt: true }
    case 'rolled':
      return { ...rest, top: color, shirt: true, rolled: true }
    case 'tie':
      return { ...rest, top: color, shirt: true, tie }
    case 'vneck':
      return { ...rest, top: inner, vneck: color }
    case 'hoodie':
      return { ...rest, top: inner, jacket: color, hoodie: true }
    case 'jacket':
      return { ...rest, top: inner, jacket: color }
    case 'suit':
      return { ...rest, top: inner, jacket: color, tie }
  }
}
export const withMainColor = (l: Look, c: string): Look => (l.jacket ? { ...l, jacket: c } : l.vneck ? { ...l, vneck: c } : { ...l, top: c })

// ── 눈매·소품 ──
export const EYES: { id: string; label: string; set: Partial<Look> }[] = [
  { id: 'round', label: '동그란 눈', set: { sharp: undefined, roundFace: undefined, narrow: undefined, lashes: undefined } },
  { id: 'lash', label: '긴 속눈썹', set: { sharp: undefined, roundFace: undefined, narrow: undefined, lashes: true } },
  { id: 'sharp', label: '고양이 눈', set: { sharp: true, roundFace: true, narrow: undefined, lashes: undefined } },
  { id: 'narrow', label: '가는 눈', set: { sharp: true, roundFace: true, narrow: true, lashes: undefined } },
]
export const eyeOf = (l: Look) => (l.narrow ? 'narrow' : l.sharp ? 'sharp' : l.lashes ? 'lash' : 'round')

export const BROWS: { id: BrowStyle; label: string }[] = [
  { id: 'soft', label: '기본' },
  { id: 'straight', label: '일자' },
  { id: 'bold', label: '도톰한 일자' },
  { id: 'arch', label: '아치형' },
  { id: 'gentle', label: '처진 눈썹' },
  { id: 'angled', label: '올라간 눈썹' },
  { id: 'raised', label: '한쪽 올리기' },
]

export const PROPS: { id: string; label: string; on: (l: Look) => boolean; set: Partial<Look>; off: Partial<Look> }[] = [
  { id: 'soft', label: '얇은 안경', on: (l) => !!l.glasses && !!l.softGlasses, set: { glasses: '#6f777c', softGlasses: true }, off: { glasses: undefined, softGlasses: undefined } },
  { id: 'horn', label: '뿔테 안경', on: (l) => !!l.glasses && !l.softGlasses, set: { glasses: '#6b4a2a', softGlasses: undefined }, off: { glasses: undefined } },
  { id: 'earring', label: '귀걸이', on: (l) => !!l.earring, set: { earring: true }, off: { earring: undefined } },
  { id: 'chain', label: '목걸이', on: (l) => !!l.chain, set: { chain: true }, off: { chain: undefined } },
  { id: 'watch', label: '손목시계', on: (l) => !!l.watch, set: { watch: '#141416' }, off: { watch: undefined } },
  { id: 'badge', label: '사원증', on: (l) => !!l.badge, set: { badge: '#3b6fd8' }, off: { badge: undefined } },
  { id: 'headset', label: '헤드셋', on: (l) => !!l.headset, set: { headset: true }, off: { headset: undefined } },
  { id: 'mug', label: '머그컵', on: (l) => !!l.mug, set: { mug: '#26272c' }, off: { mug: undefined } },
  { id: 'smirk', label: '미소', on: (l) => !!l.smirk, set: { smirk: true, sideSmile: undefined }, off: { smirk: undefined } },
  { id: 'sideSmile', label: '한쪽 미소', on: (l) => !!l.sideSmile, set: { sideSmile: true, smirk: undefined }, off: { sideSmile: undefined } },
  { id: 'blush', label: '볼터치', on: (l) => !!l.blush, set: { blush: true }, off: { blush: undefined } },
  { id: 'lips', label: '립 컬러', on: (l) => !!l.lips, set: { lips: '#c4687a' }, off: { lips: undefined } },
  { id: 'beard', label: '수염', on: (l) => !!l.beard, set: { beard: true }, off: { beard: undefined } },
]
/** 얼굴·머리 탭에서 고르는 것(나머지는 소품 탭) */
export const FACE_PROPS = ['blush', 'smirk', 'sideSmile', 'lips', 'beard']

/** 성별 바꾸기: 어울리는 기본 머리로 바꿔 준다. 그 뒤에는 어떤 머리·옷이든 고를 수 있다 */
export function withGender(m: Mate, gender: Gender): Mate {
  if (m.gender === gender) return m
  const look: Look = { ...m.look, hairStyle: gender === 'f' ? 'bob-1' : 'swept' }
  if (gender === 'f') delete look.beard
  else {
    delete look.skirt
    delete look.legs
    delete look.lips
  }
  return { ...m, gender, look }
}

const pick = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]
/** 🎲 랜덤 모습(성별·성격·이름은 그대로) */
export function randomLook(gender: Gender): Look {
  let l: Look = {
    skin: pick(SKINS.slice(0, 4)),
    hair: pick(HAIR_COLORS),
    hairStyle: pick(HAIRS.filter((h) => h.gender === gender)).id,
    eye: pick(EYE_COLORS),
    browStyle: pick(BROWS).id,
    top: pick(CLOTH_COLORS),
    bottom: pick(PANTS_COLORS),
    shoes: pick(['#1d1d22', '#ece9e4', '#4a3428']),
    small: true,
    ...pick(EYES).set,
  }
  l = withOutfit(l, pick(OUTFITS).id, pick(CLOTH_COLORS))
  const props = PROPS.filter((x) => !['beard', 'lips', 'horn'].includes(x.id)).sort(() => Math.random() - 0.5)
  for (const x of props.slice(0, Math.floor(Math.random() * 3))) l = { ...l, ...x.set }
  return cleanLook(l, l)
}

// ── 저장 기록 읽기 ──
export const NAME_MAX = 6
/** 이름: 앞뒤 공백을 빼고 6자까지 */
export const cleanName = (s: unknown) => (typeof s === 'string' ? [...s.replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim() : '')

const COLOR_REQ = ['skin', 'hair', 'eye', 'top', 'bottom', 'shoes'] as const
// 이전에 저장한 머리만 비슷한 스타일로 옮기고 색상과 나머지 외형은 유지한다.
const retiredHair = new Map<string, Hair>([
  ['bob', 'bob-1'], ['perm', 'puff-curls'],
  ['shag', 'wolf-1'],
  ['braid', 'half-up'], ['soft-crop', 'twoblock'], ['parted', 'side'], ['curtain', 'volume-part'],
])
const COLOR_OPT = ['jacket', 'tie', 'legs', 'glasses', 'badge', 'lips', 'watch', 'mug', 'vneck', 'belt'] as const
const FLAGS = ['hoodie', 'skirt', 'beard', 'earring', 'headset', 'blush', 'sharp', 'roundFace', 'small', 'shirt', 'chain', 'print', 'rolled', 'tired', 'brow', 'narrow', 'smirk', 'sideSmile', 'softGlasses', 'starEyes', 'lashes', 'flats'] as const
const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
/** 저장된 외형에서 그릴 수 있는 값만 남긴다(망가진 값은 base로) */
export function cleanLook(raw: unknown, base: Look): Look {
  const r = (raw && typeof raw === 'object' ? raw : base) as Record<string, unknown>
  const out: Look = { skin: base.skin, hair: base.hair, eye: base.eye, top: base.top, bottom: base.bottom, shoes: base.shoes, hairStyle: base.hairStyle }
  for (const k of [...COLOR_REQ, ...COLOR_OPT]) {
    const v = r[k]
    if (isColor(v)) out[k] = v
  }
  for (const k of FLAGS) if (r[k] === true) out[k] = true
  const brow = BROWS.find((b) => b.id === r.browStyle)
  if (brow) out.browStyle = brow.id
  const style = typeof r.hairStyle === 'string' ? retiredHair.get(r.hairStyle) ?? r.hairStyle : undefined
  const h = HAIRS.find((x) => x.id === style)
  if (h) out.hairStyle = h.id
  return out
}

/** 성격 id의 처음 모습으로 만든 동료 */
export function mateFrom(id: string): Mate {
  const c = CHARS[id]
  return { name: c.name, gender: personaOf(id)?.gender ?? 'f', persona: id, look: cleanLook(c, c) }
}
export const defaultMate = (seat: SeatId) => mateFrom(DEFAULT_CAST[seat])

/** 저장된 동료 설정 → 지금 세 동료. 꾸민 적 없는 자리는 차보안·한서버·이코딩 */
export function buildMates(saved: Partial<Record<SeatId, Mate>> | undefined): Mates {
  const one = (seat: SeatId): Mate => {
    const base = defaultMate(seat)
    const m = saved?.[seat]
    if (!m || typeof m !== 'object') return base
    return {
      name: cleanName(m.name) || base.name,
      gender: m.gender === 'f' || m.gender === 'm' ? m.gender : base.gender,
      persona: personaOf(m.persona)?.seat === seat ? m.persona : base.persona,
      look: cleanLook(m.look, base.look),
      at: typeof m.at === 'number' ? m.at : undefined,
    }
  }
  return { lead: one('lead'), senior: one('senior'), peer: one('peer') }
}

/** 화면에서 쓰는 캐릭터 표: 팀장·선배·동기 자리를 지금 동료 모습으로 바꾼 것 */
export function charsOf(mates: Mates): Record<string, CharCfg> {
  const out = { ...CHARS }
  for (const s of SEAT_IDS) out[s] = { ...mates[s].look, name: mates[s].name, role: SEAT_ROLE[s] }
  return out
}
