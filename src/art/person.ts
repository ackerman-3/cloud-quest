// 도트 캐릭터 (48×76칸). 여자·남자 체형 위에 얼굴, 머리, 옷, 소품을 겹쳐 그린다.
import type { Hair, Look } from '../pixel'
import { HAIR_ART, ring } from './hair'
import { HAIR_MAPS } from './hairMaps'
import { mix, Raster } from './raster'

export const PW = 48
export const PH = 76
const CX = 24
const TOP = 4

export type Body = 'f' | 'm'
export type EyeShape = 'round' | 'sharp' | 'narrow' | 'lash' | 'droopy' | 'smile'
/** 새 그림에서만 쓰는 선택 항목 */
export type ArtLook = Look & { body?: Body; eyeShape?: EyeShape; grin?: boolean }

const FEMALE: Hair[] = ['bob', 'long', 'pony', 'lowpony', 'braid', 'bun', 'short-f', 'perm']
export const bodyOf = (c: ArtLook): Body => c.body ?? (c.skirt || FEMALE.includes(c.hairStyle) ? 'f' : 'm')
export const eyeShapeOf = (c: ArtLook): EyeShape => c.eyeShape ?? (c.narrow ? 'narrow' : c.sharp ? 'sharp' : 'round')

interface Pal {
  o: string
  d: string
  c: string
  l: string
}
const cloth = (c: string): Pal => ({ o: mix(c, '#14122a', 0.58), d: mix(c, '#1c1a3c', 0.18), c, l: mix(c, '#ffffff', 0.2) })
const at = (y: number, rows: [number, number][]) => {
  let v = rows[0][1]
  for (const [r, n] of rows) if (y >= r) v = n
  return v
}

/** 왼쪽 눈(바깥쪽이 왼쪽). K=속눈썹 D=눈동자 I·i=홍채 W=흰자 H=반짝임 */
const EYES: Record<EyeShape, string[]> = {
  round: ['..KKK.', '.KWHDD', '.KHDDD', '..WDDD', '..WIIi'],
  lash: ['K.KKK.', 'KKKKKK', '.KWHDD', 'K.HDDD', '..WDDD', '..WIIi'],
  sharp: ['......', 'KKKKK.', '.KHDDK', '.WHDDD', '..WIIi'],
  narrow: ['......', '.KKKKK', 'K.HDDK', '..WDi.'],
  droopy: ['...KKK', '.KKDDD', 'K.HDDD', 'K.WDDD', '..WIIi'],
  smile: ['......', '..KKK.', '.K...K', 'K.....'],
}
/** 안경 안에 들어가는 작은 눈 */
const EYE_GLASS = ['......', '..KKK.', '..WHD.', '..WDD.', '..WIi.']
const EYE_M = ['..KKK.', '..WHDD', '..HDDD', '..WDDD', '...IIi']
const BLINK = ['......', '......', '......', '.K...K', '..KKK.']

export function drawPerson(c: ArtLook, blink = false, talk = false): Raster {
  const g = new Raster(PW, PH)
  const sex = bodyOf(c)
  const f = sex === 'f'
  const px = (x: number, y: number, col: string, w = 1, h = 1) => g.rect(CX + x, TOP + y, col, w, h)
  const both = (x: number, y: number, col: string, w = 1, h = 1) => {
    px(x, y, col, w, h)
    px(-x - w + 1, y, col, w, h)
  }
  /** 칸 모양을 칠하고 가장자리 한 칸은 테두리 색으로 */
  const shape = (has: (x: number, y: number) => boolean, p: { o: string; c: string }, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = -CX; x < CX; x++)
        if (has(x, y)) px(x, y, has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1) ? p.c : p.o)
  }

  // ── 색 ──
  const sk = c.skin
  const S = { o: mix(sk, '#4a1c2a', 0.6), e: mix(sk, '#7a3438', 0.5), d: mix(sk, '#c8705c', 0.32), c: sk, k: mix(sk, '#f07f84', 0.4) }
  const HR = [mix(c.hair, '#120a14', 0.52), mix(c.hair, '#1a1018', 0.26), c.hair, mix(c.hair, '#ffe6d0', 0.16), mix(c.hair, '#ffe6d0', 0.32)]
  const main = cloth(c.jacket ?? c.vneck ?? c.top)
  const inner = cloth(c.top)
  const pants = cloth(c.bottom)
  const shoe = cloth(c.shoes)

  // ── 머리카락 ──
  const map = HAIR_MAPS[c.hairStyle]
  const art = HAIR_ART[c.hairStyle]
  const half = (d: string) => d.replace(/-?\d*\.?\d+/g, (n) => String(Number(n) / 2))
  const maskOf = (paths: string[]) => {
    const r = new Raster(PW, PH)
    for (const d of paths) r.fill(half(d), '#ffffff')
    return (x: number, y: number) => x >= 0 && y >= 0 && x < PW && y < PH && r.data[y * PW + x] !== 0
  }
  const hairMass = (paths: string[], base: string) => {
    const has = maskOf(paths)
    for (let y = 0; y < PH; y++)
      for (let x = 0; x < PW; x++) if (has(x, y)) g.rect(x, y, has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1) ? base : HR[0])
    return (x: number, y: number) => has(x, y) && has(x - 1, y) && has(x + 1, y) && has(x, y - 1) && has(x, y + 1)
  }
  /** 결: 끝에서 뿌리 쪽으로 조금만 올라가는 어두운 줄 */
  const strand = (inside: (x: number, y: number) => boolean, x0: number, y0: number, x1: number, y1: number, col: string) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n)
      const y = Math.round(y0 + ((y1 - y0) * i) / n)
      if (inside(x, y)) g.rect(x, y, col)
    }
  }
  const tail = () => {
    if (map || !art.tail) return
    const inside = hairMass([art.tail], HR[2])
    if (c.hairStyle === 'braid') {
      for (let y = 31; y < 50; y += 4) {
        strand(inside, 12, y, 14, y + 2, HR[0])
        strand(inside, 17, y, 15, y + 2, HR[0])
        strand(inside, 12, y + 2, 13, y + 2, HR[4])
      }
      g.rect(12, 47, '#d8606a', 3, 1)
    } else {
      for (const [a, b, p, q] of art.tailEnds ?? []) {
        strand(inside, (a + p) / 4 + 1, (b + q) / 4, p / 2 + 1, q / 2, HR[1])
        strand(inside, a / 2 + 2, b / 2 + 3, (a * 2 + p) / 6 + 2, (b * 2 + q) / 6 + 2, HR[4])
      }
    }
    if (art.tie) g.rect(art.tie[0] / 2, art.tie[1] / 2, '#e0b070', 1, 2)
  }
  const back = () => {
    if (map) {
      if (c.hairStyle === 'wave' || c.hairStyle === 'pony')
        map.rows.forEach((r, y) => {
          if (y < 21 || (c.hairStyle === 'pony' && y > 26)) return
          const a = r.search(/\d/)
          if (a >= 0) for (let x = a; x < r.length; x++) if (/\d/.test(r.slice(x))) px(x - map.cx, y, HR[0])
        })
      return
    }
    // 관자놀이에 바탕이 비치지 않게
    both(-10, 9, HR[1], 2, 8)
    if (c.hairStyle === 'bun') tail()
    if (!art.back) return
    const inside = hairMass([art.back], HR[1])
    for (const [a, b, p, q] of art.backEnds ?? []) strand(inside, (a + p) / 4, (b + q) / 4, p / 2, q / 2, HR[2])
  }
  const cap = () => {
    if (map) {
      map.rows.forEach((r, y) => [...r].forEach((ch, x) => ch !== '.' && px(x - map.cx, y, HR[Number(ch)])))
      return
    }
    if (art.under) hairMass([art.under], HR[1])
    const puffs = (art.puffs ?? []).map(([x, y, r]) => [x, y + 1, r + 0.6] as const)
    const inside = hairMass([art.cap, ...puffs.map(([x, y, r]) => ring(x, y, r))], HR[2])
    const [rx, ry] = [art.root[0] / 2, art.root[1] / 2]
    if (puffs.length) {
      for (const [x, y, r] of puffs) {
        const [a, b, k] = [x / 2, y / 2, r / 2]
        strand(inside, a, b + k - 1, a + k - 1, b, HR[1])
        if (y < 20) strand(inside, a - k / 2, b - k / 2, a, b - k / 2, HR[4])
      }
      return
    }
    if (art.flat) {
      for (const [x, y, w] of [[17, 9, 4], [16, 10, 5], [17, 11, 2], [28, 9, 2]]) for (let i = 0; i < w; i++) if (inside(x + i, y)) g.rect(x + i, y, HR[3])
      return
    }
    // 가장자리 쪽 머리는 조금 어둡게, 끝은 갈라지게
    for (const [x, y] of art.ends) {
      const [a, b] = [x / 2 + 2, y / 2]
      strand(inside, a, b, a + (rx - a) * 0.42, b + (ry - b) * 0.42, HR[1])
    }
    // 머리 윤기: 둥근 띠를 덩어리로 끊어서
    const glow = (x: number, dy: number, w: number, col: string) => {
      for (let i = 0; i < w; i++) {
        const y = Math.round(9 + (x + i - 24) ** 2 * 0.014) + dy
        if (Math.abs(x + i - rx) > 1 && inside(x + i, y)) g.rect(x + i, y, col)
      }
    }
    glow(12, 0, 5, HR[3])
    glow(11, 1, 5, HR[3])
    glow(13, 0, 3, HR[4])
    glow(19, 0, 2, HR[3])
    glow(30, 0, 5, HR[3])
    glow(32, 1, 4, HR[3])
    glow(31, 0, 2, HR[4])
  }

  // ── 다리와 신발 ──
  const bare = !!c.skirt
  const legPal = bare ? (c.legs ? cloth(c.legs) : S) : pants
  const isSkinLeg = bare && (!c.legs || parseInt(c.legs.slice(1, 3), 16) > 190)
  const LP = isSkinLeg ? S : legPal
  const legOut = (y: number) => (bare ? at(y, [[0, 5]]) : f ? at(y, [[50, 7], [55, 6], [63, 5]]) : at(y, [[50, 7]]))
  const cuff = bare ? 67 : f ? 66 : 67
  shape((x, y) => y >= 50 && y <= cuff && Math.abs(x) <= legOut(y) && (y < 54 || Math.abs(x) >= (f && y > 62 ? 1 : 1)), LP, 50, cuff)
  px(0, 50, LP.c, 1, 3)
  for (let y = 56; y < cuff - 1; y++) {
    px(-2, y, LP.d)
    px(legOut(y) - 1, y, LP.d)
  }
  if (!bare) {
    both(-5, 54, pants.d, 2)
    px(-4, 57, pants.l, 1, 5)
    px(3, 57, pants.l, 1, 5)
  }
  const light = parseInt(c.shoes.slice(1, 3), 16) > 170
  if (f && !light) {
    for (const m of [false, true]) {
      const P = (x: number, y: number, col: string, w: number) => px(m ? -x - w + 1 : x, y, col, w)
      if (!bare) {
        P(-5, 67, S.d, 4)
        P(-4, 67, S.c, 2)
      }
      P(-6, 68, shoe.o, 6)
      P(-5, 68, LP === pants ? S.c : LP.c, 3)
      P(-7, 69, shoe.o, 6)
      P(-6, 69, shoe.c, 2)
      P(-4, 69, LP === pants ? S.d : LP.d, 1)
      P(-7, 70, shoe.o, 6)
      P(-6, 70, shoe.c, 3)
      P(-6, 71, shoe.o, 3)
      P(-2, 71, shoe.o, 1)
    }
  } else {
    if (f && !bare) both(-5, 67, S.d, 4)
    const w = { o: light ? mix(c.shoes, '#3a3848', 0.6) : shoe.o, h: shoe.l, c: c.shoes, d: light ? mix(c.shoes, '#6a6070', 0.25) : shoe.d }
    const rows = f ? ['..oooo.', '.occdo.', 'ohhcdco', 'occcddo', '.ooooo.'] : ['..ooooo', '.occhco', 'ohhccdo', 'occcddo', 'ooooooo']
    g.map(CX - (f ? 7 : 8), TOP + 67, rows, w)
    g.map(CX + (f ? 1 : 2), TOP + 67, rows, w, true)
  }
  if (c.skirt) {
    const sw = (y: number) => Math.min(9, 7 + Math.floor((y - 50) / 4))
    shape((x, y) => y >= 50 && y <= 60 && Math.abs(x) <= sw(y), pants, 50, 60)
    for (const x of [-4, 0, 4]) px(x, 54, pants.d, 1, 6)
  }

  // ── 뒷머리와 목 ──
  const bodyFront = () => {
    const neck = f ? 2 : 3
    px(-neck - 1, 28, S.o, neck * 2 + 3, 2)
    px(-neck, 29, S.d, neck * 2 + 1, 1)
    px(-neck, 30, S.c, neck * 2 + 1, 4)

    const armOut = (y: number) =>
      f
        ? at(y, [[30, 3], [31, 5], [32, 7], [33, 8], [35, 9], [39, 10], [49, 9]])
        : at(y, [[30, 4], [31, 6], [32, 8], [33, 9], [34, 10], [36, 11], [39, 12], [49, 11]])
    const waist = (y: number) => (f ? at(y, [[30, 7], [38, 6], [46, 7]]) : at(y, [[30, 8]]))
    const sleeveEnd = c.rolled ? 42 : 49
    const armIn = (y: number) => (f ? (y >= 46 ? 7 : 6) : 8)
    const neckHole = (x: number, y: number) => y <= 31 && Math.abs(x) <= (f ? 2 : 3) - (y - 30)
    const has = (x: number, y: number) => {
      const a = Math.abs(x)
      if (y < 30 || neckHole(x, y)) return false
      if (y <= 50 && a <= waist(y) && (y > 36 || a <= armOut(y))) return true
      return y <= sleeveEnd && a <= armOut(y)
    }
    // 걷은 소매 아래 팔과 손
    const hy = 50
    const ho = f ? -10 : -12
    if (c.rolled) shape((x, y) => y >= 42 && y <= 50 && Math.abs(x) <= armOut(y) && Math.abs(x) > armIn(y) - 1, S, 42, 50)
    for (const m of [false, true]) g.map(CX + (m ? -ho - 3 : ho), TOP + hy, ['occo', 'ocdo', 'ocdo', '.oo.'], S, m)

    shape(has, main, 30, 50)
    // 팔과 몸통 사이 선, 소매 주름
    for (let y = 36; y <= sleeveEnd; y++) {
      both(-armIn(y), y, main.o)
    }
    for (let y = 35; y < Math.min(44, sleeveEnd); y++) px(-armOut(y) + 1, y, main.l)
    for (let y = 37; y < sleeveEnd; y++) px(armOut(y) - 1, y, main.d)
    for (let y = sleeveEnd - 2; y < sleeveEnd; y++) both(-armOut(y) + 1, y, main.d, armOut(y) - armIn(y) - 1)
    for (let y = 38; y < 50; y++) px(waist(y) - 1, y, main.d)

    const collar = (p: Pal) => {
      both(-4, 30, p.o, 2)
      both(-4, 31, p.c, 2)
      both(-3, 32, p.c, 2)
      both(-2, 33, p.c)
      both(-5, 31, p.o)
      both(-4, 32, p.o)
      both(-3, 33, p.o)
      both(-2, 34, p.o)
    }
    const tie = (col: string) => {
      const t = cloth(col)
      px(-1, 32, t.o, 3, 2)
      px(0, 32, t.c)
      px(-1, 34, t.c, 3, 9)
      px(1, 34, t.d, 1, 9)
      px(0, 43, t.c)
      for (const y of [36, 39]) px(-1, y, t.l)
    }
    if (c.jacket) {
      const w = f ? 3 : 4
      px(-w, 31, inner.c, w * 2 + 1, 20)
      if (!c.shirt && !c.tie) {
        px(-2, 30, S.c, 5, 2)
        px(-1, 32, S.c, 3)
        both(-3, 31, inner.d)
        both(-2, 32, inner.d)
        px(-1, 33, inner.d, 3)
      }
      px(w - 1, 34, inner.d, 1, 16)
      px(-w, 42, inner.d, 3)
      px(-1, 41, inner.d, 3)
      px(-w, 50, pants.c, w * 2 + 1)
      both(-w - 1, 30, main.o, 1, 21)
      both(-w - 2, 29, main.o, 2)
      both(-w - 2, 30, main.c)
      both(-w - 3, 30, main.o)
      if (c.hoodie) {
        both(-7, 29, main.o, 4)
        both(-6, 30, main.d, 3)
        both(-5, 31, main.c, 2)
        both(-4, 32, main.c)
        both(-w, 33, '#f4f4f4', 1, 5)
        both(-w - 3, 44, main.o, 2)
        both(-w - 2, 45, main.o, 2)
      } else if (c.tie || f) {
        // 정장 깃
        for (const [x, y] of [[-5, 32], [-6, 33], [-6, 34], [-5, 35], [-6, 36], [-5, 37], [-5, 38]]) both(x, y, main.o)
        both(-w - 2, 32, main.l)
        both(-w - 3, 45, main.o, 3)
      } else {
        both(-w - 2, 32, main.o, 1, 2)
        both(-w - 2, 34, main.l, 1, 15)
        both(-w - 3, 49, main.d, 2)
      }
      if (c.shirt || c.tie) collar(inner)
      if (c.tie) tie(c.tie)
      if (c.belt) px(-w, 50, c.belt, w * 2 + 1)
      if (c.print) print(40)
    } else if (c.vneck) {
      for (let i = 0; i < 5; i++) {
        px(-3 + i * 0.6, 31 + i, inner.c, 7 - Math.floor(i * 1.2))
      }
      for (const [x, y] of [[-4, 31], [-3, 32], [-3, 33], [-2, 34], [-1, 35]]) both(x, y, main.o)
      px(0, 36, main.o)
      collar(inner)
      px(-2, 30, S.c, 5, 2)
      px(-1, 32, S.c, 3)
      px(-waist(49) + 1, 49, main.d, waist(49) * 2 - 1)
      for (let x = -5; x < 6; x += 2) px(x, 49, main.o)
      px(-waist(50) + 1, 50, inner.c, waist(50) * 2 - 1)
    } else if (c.shirt) {
      px(0, 34, main.d, 1, 16)
      for (const y of [37, 41, 45]) px(0, y, main.o)
      collar({ ...main, c: main.l })
      px(-1, 30, S.c, 3, 2)
      px(0, 32, S.c)
      if (c.tie) tie(c.tie)
      else {
        px(2, 38, main.o, 3)
        px(2, 39, main.d, 3, 2)
      }
    } else {
      // 둥근 목
      both(-3, 31, main.o)
      px(-2, 32, main.o, 5)
      px(-2, 33, main.d, 5)
      px(-2, 31, S.c, 5)
      px(-waist(49) + 1, 49, main.d, waist(49) * 2 - 1)
      if (c.print) print(39)
    }
    if (c.rolled) for (const y of [41, 42]) both(-armOut(y) + 1, y, y === 41 ? main.o : main.l, armOut(y) - armIn(y) - 1)
    if (c.belt && !c.jacket) {
      px(-6, 51, c.belt, 13)
      px(-1, 51, '#c9ced6', 3)
    }
    if (c.watch) {
      px(ho, 49, c.watch, 4)
      px(ho + 1, 49, '#e8edf2', 2)
    }
    if (c.chain) {
      both(-3, 32, '#7d8798')
      both(-2, 33, '#7d8798')
      px(-1, 34, '#7d8798', 3)
    }
    if (c.badge) {
      const line = c.badge
      for (const [x, y] of [[-4, 31], [-4, 32], [-3, 33], [-3, 34], [-3, 35], [-2, 36], [-2, 37], [-1, 38], [-1, 39]]) both(x, y, line)
      px(0, 39, mix(line, '#2a2020', 0.3))
      px(-2, 40, '#ffffff', 5, 5)
      px(-1, 41, '#8fabdc', 3)
      px(-1, 42, '#5f80bd', 3, 2)
      px(-2, 45, main.o, 5)
    }
    if (c.mug) {
      const m = cloth(c.mug)
      const x = f ? 5 : 6
      px(x, 47, m.o, 6, 6)
      px(x + 1, 48, m.c, 4, 4)
      px(x + 1, 48, '#6b4630', 4)
      px(x + 1, 49, m.l, 1, 3)
      px(x + 6, 49, m.o, 1, 2)
      px(x + 4, 50, S.c, 3, 2)
      px(x + 4, 52, S.o, 3)
    }
  }
  const print = (y: number) => {
    const p = mix(c.top, '#4b7fe0', 0.8)
    g.map(CX - 2, TOP + y - 1, ['..pp.', '.pppp', 'ppppp', 'ppppp'], { p })
  }

  // ── 얼굴 ──
  const head = () => {
    const jaw = (y: number) =>
      f
        ? at(y, [[4, 6], [6, 8], [7, 9], [24, 8], [25, 8], [26, 7], [27, 6], [28, 4]])
        : at(y, [[4, 6], [6, 8], [7, 9], [25, 8], [27, 7], [28, 5]])
    shape((x, y) => y >= 4 && y <= 28 && Math.abs(x) <= jaw(y), { o: S.o, c: S.c }, 4, 28)
    // 턱과 볼 그늘
    for (let y = 23; y < 28; y++) px(jaw(y) - 1, y, S.d)
    px(-3, 27, S.d, 8)
    both(-jaw(26) + 1, 26, S.d)
  }
  const ears = () => {
    for (const m of [false, true]) g.map(CX + (m ? 8 : -11), TOP + 17, ['.oo', 'occ', 'odc', 'occ', '.od', '..o'], S, m)
  }
  const features = () => {
    const shape_ = eyeShapeOf(c)
    const D = mix(c.eye, '#1c0f14', 0.55)
    const col = { K: mix(HR[0], '#1a0f16', 0.5), D, I: mix(c.eye, '#1c0f14', 0.12), i: mix(c.eye, '#ffcf9a', 0.3), W: '#fffaf4', H: '#ffffff' }
    const rows = blink && shape_ !== 'smile' ? BLINK : shape_ === 'round' && c.glasses ? EYE_GLASS : shape_ === 'round' && !f ? EYE_M : EYES[shape_]
    const y = TOP + (shape_ === 'lash' && !blink ? 16 : 17)
    g.map(CX - 8, y, rows, col)
    g.map(CX + 3, y, rows, col, true)
    // 눈썹
    const b = mix(HR[0], sk, 0.12)
    const by = 14
    if (f) {
      both(-6, by, b, 3)
      both(-7, by + 1, b)
    } else both(-7, by, b, 4)
    if (c.brow) {
      px(3, by, S.c, 5, 2)
      px(4, by - 1, b, 4)
    }
    if (c.tired) both(-6, 22, S.d, 3)
    // 코와 볼
    px(0, 22, S.d)
    px(1, 22, S.e)
    const ck = c.blush ? mix(sk, '#f0707c', 0.42) : mix(sk, '#f07f84', f ? 0.26 : 0.14)
    both(-8, 22, ck, 3)
    both(-8, 23, ck, 3)
    if (c.beard) {
      const bd = mix(sk, c.hair, 0.5)
      for (let yy = 23; yy < 28; yy++) {
        const w = at(yy, [[23, 7], [26, 6], [27, 5]])
        const n = yy < 25 ? w - 1 : 0
        both(-w, yy, bd, yy < 25 ? w - n + 1 : w)
        if (yy >= 25) px(0, yy, bd)
      }
      px(-3, 24, bd, 7)
    }
    const lip = c.lips ?? mix(sk, '#b23a4a', f ? 0.58 : 0.48)
    const open = c.grin ? !talk : talk
    if (open) {
      px(-2, 24, mix(lip, '#4a1420', 0.25), 5)
      px(-2, 25, lip, 5)
      px(-1, 25, '#f2a09a', 3)
      px(-1, 26, lip, 3)
    } else if (c.smirk) {
      px(-2, 25, lip, 3)
      px(1, 24, lip, 2)
    } else {
      both(-2, 24, lip)
      px(-1, 25, lip, 3)
    }
    if (c.lips && !open) px(-1, 26, mix(lip, sk, 0.4), 3)
  }
  const glasses = () => {
    if (!c.glasses) return
    const q = c.softGlasses ? mix(c.glasses, '#2c3a52', 0.35) : c.glasses
    const rows = c.softGlasses
      ? ['..qqq..', '.q...q.', 'q.....q', 'q.....q', 'q.....q', '.q...q.', '..qqq..']
      : ['qqqqqqq', 'q.....q', 'q.....q', 'q.....q', 'q.....q', '.qqqqq.']
    g.map(CX - 8, TOP + 16, rows, { q })
    g.map(CX + 2, TOP + 16, rows, { q })
    px(-1, 18, q, 3)
    both(-9, 18, q)
  }
  const extras = () => {
    if (c.earring) both(-10, 23, '#f4c84c', 1, 2)
    if (c.headset) {
      const [a, b] = ['#2b303c', '#59637a']
      for (let x = -10; x <= 10; x++) {
        const y = Math.round(1 + x * x * 0.085) - 1
        px(x, y, a, 1, 2)
      }
      both(-12, 8, a, 2, 9)
      both(-13, 16, a, 4, 7)
      both(-12, 17, b, 2, 5)
      px(-11, 23, a, 1, 2)
      px(-10, 25, a, 4)
      px(-6, 25, b, 2)
    }
  }

  back()
  bodyFront()
  if (!art.tailFront && c.hairStyle !== 'bun') tail()
  ears()
  head()
  ears()
  features()
  cap()
  if (!map && !art.noEars) ears()
  glasses()
  if (art.tailFront) tail()
  extras()
  return g
}
