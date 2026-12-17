// 프로필 캐릭터 얼굴: 외형을 짧은 글자로 바꿔 동물 id와 같은 자리(프로필 avatar)에 저장한다.
// 서버는 영문 소문자·숫자·_ 24자까지만 받으므로, 모양은 목록의 순번(36진수 한 글자), 색은 세 글자로 줄여 적는다(딱 24자).
// 주의: 아래에서 쓰는 목록(HAIRS·SKINS·EYES·BROWS·OUTFITS)은 뒤에만 추가할 것. 순서가 바뀌면 저장된 얼굴이 달라진다.
import type { Look } from '../pixel'
import { BROWS, CLOTH_COLORS, EYE_COLORS, EYES, eyeOf, HAIR_COLORS, HAIRS, hasInner, mainColor, OUTFITS, outfitOf, SKINS, withOutfit } from './mates'

const PREFIX = 'f1_'
const FACE_FLAGS = ['starEyes', 'blush', 'smirk', 'sideSmile'] as const
const ITEM_FLAGS = ['earring', 'headset', 'beard', 'chain'] as const
const LIPS = '#c4687a'

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
/** 목록에서 가장 가까운 색의 순번 */
function near(list: readonly string[], color: string) {
  const a = rgb(color)
  const gap = (c: string) => rgb(c).reduce((sum, v, i) => sum + (v - a[i]) ** 2, 0)
  return list.reduce((best, c, i) => (gap(c) < gap(list[best]) ? i : best), 0)
}
/** 색을 빨강·초록·파랑 32단계씩으로 줄인 세 글자 */
const short = (c: string) => rgb(c).reduce((n, v) => n * 32 + Math.round((v * 31) / 255), 0).toString(36).padStart(3, '0')
/** 세 글자를 색으로. 고를 수 있는 색이면 그 색 그대로 돌려준다 */
function long(s: string, list: readonly string[]) {
  const n = parseInt(s, 36)
  if (n > 32767) return null
  const hex = [n >> 10, (n >> 5) & 31, n & 31].map((v) => Math.round((v * 255) / 31).toString(16).padStart(2, '0')).join('')
  return list.find((c) => short(c) === s) ?? `#${hex}`
}
const at = (list: readonly { id: string }[], id: string | undefined) => Math.max(0, list.findIndex((x) => x.id === id))
const bits = (l: Look, keys: readonly (keyof Look)[]) => keys.reduce((n, k, i) => n + (l[k] ? 1 << i : 0), 0)

export function encodeFace(l: Look): string {
  const hair = at(HAIRS, l.hairStyle)
  const n = [
    near(SKINS, l.skin),
    Math.floor(hair / 36),
    hair % 36,
    at(EYES, eyeOf(l)),
    at(BROWS, l.browStyle ?? (l.brow ? 'raised' : 'soft')),
    at(OUTFITS, outfitOf(l)),
    bits(l, FACE_FLAGS) + (l.lips ? 16 : 0),
    bits(l, ITEM_FLAGS),
    l.glasses ? (l.softGlasses ? 1 : 2) : 0,
  ]
  const colors = [l.hair, l.eye, mainColor(l), hasInner(l) ? l.top : '#f7f7f9']
  return PREFIX + n.map((v) => v.toString(36)).join('') + colors.map(short).join('')
}

/** 얼굴 글자를 외형으로. 동물 id이거나 읽을 수 없는 값이면 null */
export function decodeFace(code?: string | null): Look | null {
  if (!code || !/^f1_[0-9a-z]{21}$/.test(code)) return null
  const body = code.slice(PREFIX.length)
  const [skin, hairHi, hairLo, eyes, brow, outfit, face, items, glasses] = [...body.slice(0, 9)].map((c) => parseInt(c, 36))
  const [hair, eye, color, inner] = [HAIR_COLORS, EYE_COLORS, CLOTH_COLORS, CLOTH_COLORS].map((list, i) => long(body.slice(9 + i * 3, 12 + i * 3), list))
  const style = HAIRS[hairHi * 36 + hairLo]
  if (!style || !SKINS[skin] || !EYES[eyes] || !BROWS[brow] || !OUTFITS[outfit] || !hair || !eye || !color || !inner) return null
  let l: Look = {
    skin: SKINS[skin],
    hair,
    hairStyle: style.id,
    eye,
    browStyle: BROWS[brow].id,
    top: color,
    bottom: '#262a35',
    shoes: '#1d1d22',
    small: true,
    ...EYES[eyes].set,
  }
  l = withOutfit(l, OUTFITS[outfit].id, color)
  if (hasInner(l)) l.top = inner
  FACE_FLAGS.forEach((k, i) => face & (1 << i) && (l[k] = true))
  ITEM_FLAGS.forEach((k, i) => items & (1 << i) && (l[k] = true))
  if (face & 16) l.lips = LIPS
  if (glasses) l.glasses = glasses === 1 ? '#6f777c' : '#6b4a2a'
  if (glasses === 1) l.softGlasses = true
  return l
}
