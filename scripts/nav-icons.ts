// 하단 메뉴·랭킹 아이콘 만들기(사무실 가구와 같은 그림 방식)
// 실행: npx tsx scripts/nav-icons.ts → src/assets/nav/*.png
import { mkdirSync, writeFileSync } from 'node:fs'
import { blit, crop, png, Scene, type Sheet, type Tex } from './office/engine'
import { C } from './office/furniture'

const SIZE = 44
/** 모양을 f배로 줄여 그리는 붓(무늬 좌표도 함께) */
const small = (s: Scene, f: number) => {
  const t = (tex?: Tex): Tex | undefined => tex && ((x, y, z, n) => tex(x / f, y / f, z / f, n))
  return {
    merge: (draw: () => void) => s.merge(draw),
    box: (x: number, y: number, z: number, a: number, b: number, h: number, c: string, o: { r?: number; tex?: Tex } = {}) => s.box(x * f, y * f, z * f, a * f, b * f, h * f, c, { r: (o.r ?? 0.3) * f, tex: t(o.tex) }),
    cyl: (x: number, y: number, z: number, r: number, h: number, c: string) => s.cyl(x * f, y * f, z * f, r * f, h * f, c),
  }
}
const ICONS: Record<string, (s: Scene) => void> = {
  // 의뢰서 클립보드
  projects: (s) => {
    s.plate(0, 0, 8, [[-3.1, -3.6], [3.1, -3.6], [3.1, 3.6], [-3.1, 3.6]], 1.1, C.wood, (u, v) => {
      if (Math.abs(u) > 2.4 || v < -3 || v > 2.7) return null
      const row = Math.floor((v + 2.7) / 1.25)
      const y = v + 2.7 - row * 1.25
      if (row < 0 || row > 3 || y > 0.5) return { flat: C.paper }
      return { flat: u < -1.2 ? (u < -1.8 ? (row > 1 ? C.mint : C.coral) : C.paper) : u < (row % 2 ? 1.4 : 2) ? '#b9aeb8' : C.paper }
    })
    s.rod([-0.1, 1.5, 15.3], [1.5, -0.1, 15.3], 0.5, C.metal)
    s.ball(0.7, 0.7, 16.2, 0.5, 0.5, 0.5, C.metal)
  },
  // 쌓아 둔 책
  study: (scene) => {
    const s = small(scene, 0.72)
    const book = (x: number, y: number, z: number, a: number, b: number, h: number, c: string) => {
      s.box(x + 0.3, y + 0.3, z + 0.5, a - 0.5, b - 0.5, h - 1, C.paper, { r: 0.1 })
      s.merge(() => {
        s.box(x, y, z, a, b, 0.6, c, { r: 0.1 })
        s.box(x, y, z + h - 0.6, a, b, 0.7, c, { r: 0.15 })
        s.box(x, y, z, 0.6, b, h, c, { r: 0.15 })
      })
    }
    book(-3, -4, 0, 6.4, 8.4, 2.9, C.navy)
    book(-2.7, -3.6, 3, 6, 7.6, 2.8, C.mint)
    book(-3, -3.6, 6, 5.6, 7.2, 2.8, C.coral)
  },
  // 집
  home: (scene) => {
    const s = small(scene, 0.68)
    s.box(-3, -3, 0, 6, 6, 9.6, C.cream, { r: 0.1, tex: (x, y, z, n) => {
      if (n[0] > 0.8 && y > -1.1 && y < 1.3 && z < 6) return C.wood
      if (n[1] > 0.8 && Math.abs(x) < 1.4 && z > 3 && z < 6.4) return { flat: Math.abs(x) < 0.2 ? C.paper : C.sky }
      return null
    } })
    s.merge(() => {
      for (let i = 0; i < 9; i++) s.box(-3.8, -4 + i * 0.45, 9.2 + i * 0.8, 7.6, 8 - i * 0.9, 1, C.coral, { r: 0.05 })
    })
    s.box(-2.4, 1, 11, 1.4, 1.4, 5, C.cream, { r: 0.1 })
  },
  // 책상과 모니터
  office: (scene) => {
    const s = small(scene, 0.68)
    s.box(-2.6, -4.6, 0, 5, 0.9, 4.4, C.cream)
    s.box(-2.6, 3.7, 0, 5, 0.9, 4.4, C.cream)
    s.box(-3, -5, 4.4, 5.8, 10, 1.2, C.wood, { r: 0.2 })
    s.box(-1.4, -0.8, 5.6, 0.8, 1.6, 2.4, C.metal)
    s.box(-1.6, -3.7, 7.4, 1, 7.4, 8, C.white, { r: 0.25, tex: (_x, y, z, n) => (n[0] > 0.8 && Math.abs(y) < 3 && z > 8.3 && z < 14.5 ? { flat: z > 13.3 ? C.sky : y > -2.2 && y < -0.3 && z > 9.6 && z < 12 ? C.yellow : y > 0.5 && y < 2.3 && z > 9.6 && z < 12 ? C.mint : '#54638f' } : null) })
    s.cyl(1.6, -3.4, 5.6, 0.6, 1.8, C.coral)
  },
  // 공지 종(홈 라운지)
  notice: (s) => {
    const gold = '#ffd65c'
    // 동글동글한 몸통 + 도톰한 테두리 + 빨간 리본
    s.ball(0.6, 0.6, -0.6, 1.15, 1.15, 1.15, '#d98f35')
    s.ball(0, 0, 5.2, 2.3, 2.3, 2.4, gold, { cutZ: 2.4 })
    s.cyl(0, 0, 1.6, 3.05, 1.7, '#ffc94a', { round: 0.3 })
    for (const k of [-1, 1]) s.ball(0.95 * k, -0.95 * k, 11.8, 0.95, 0.95, 0.75, C.coral)
    s.ball(0.4, 0.4, 11.9, 0.6, 0.6, 0.6, '#ffb3a4')
  },
  // 랭킹 트로피(홈 라운지)
  rank: (s) => {
    const gold = '#ffd65c'
    s.box(-1.8, -1.8, 0, 3.6, 3.6, 2.4, C.navy, { r: 0.3 })
    s.cyl(0, 0, 2.4, 1.3, 0.9, gold, { round: 0.3 })
    s.cyl(0, 0, 3.2, 0.5, 3, gold)
    for (const k of [-1, 1]) {
      s.rod([1.5 * k, -1.5 * k, 14.6], [2.45 * k, -2.45 * k, 13.6], 0.34, gold)
      s.rod([2.45 * k, -2.45 * k, 13.6], [2.2 * k, -2.2 * k, 10.6], 0.34, gold)
      s.rod([2.2 * k, -2.2 * k, 10.6], [0.9 * k, -0.9 * k, 8.4], 0.34, gold)
    }
    // 컵 앞면의 별
    const star: Tex = (x, y, z, n) => {
      if (n[2] > 0.8) return '#d99a3c'
      const u = (x - y) / 1.414
      const v = (z - 11.4) / 2.83
      const a = Math.atan2(u, v)
      const t = Math.abs(((((a / 1.2566) % 1) + 1.5) % 1) - 0.5) * 2
      return x + y > 0 && Math.hypot(u, v) < 0.5 + 0.75 * (1 - t) ? { flat: '#fff6d8' } : null
    }
    s.cyl(0, 0, 6, 1, 9.8, gold, { r2: 2.5, round: 0.4, tex: star })
  },
  // 달력
  records: (s) => {
    s.plate(0, 0, 7, [[-3.4, -3.2], [3.4, -3.2], [3.4, 3.2], [-3.4, 3.2]], 1.4, C.paper, (u, v) => {
      if (v > 1.6) return C.coral
      const a = Math.floor((u + 2.9) / 1.2)
      const b = Math.floor((v + 2.7) / 1.3)
      const on = u + 2.9 - a * 1.2 < 0.8 && v + 2.7 - b * 1.3 < 0.8 && a >= 0 && a < 5 && b >= 0 && b < 3
      return on ? { flat: a === 3 && b === 1 ? C.yellow : (a + b) % 3 ? C.mint : '#c9bec6' } : null
    })
    for (const k of [-1.3, 1.3]) s.rod([k, -k, 12.4], [k, -k, 15], 0.36, C.metal)
  },
}

mkdirSync('src/assets/nav', { recursive: true })
for (const [name, draw] of Object.entries(ICONS)) {
  const s = new Scene()
  draw(s)
  const art = crop(s.render({ shadow: false, silhouette: true }))
  const out: Sheet = { w: SIZE, h: SIZE, data: new Uint32Array(SIZE * SIZE), cx: 0, cy: 0 }
  if (art.w > SIZE || art.h > SIZE) throw new Error(`${name} 그림이 ${SIZE}도트보다 커요: ${art.w}×${art.h}`)
  blit(out, art, Math.floor((SIZE - art.w) / 2), Math.floor((SIZE - art.h) / 2))
  writeFileSync(`src/assets/nav/${name}.png`, png(out, 3))
  console.log(name, art.w, art.h)
}
