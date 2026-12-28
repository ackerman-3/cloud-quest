// 홈에서 동료를 눌렀을 때: 문구 10개씩, 되풀이하지 않는 순서, 몸짓이 겹치지 않음, 표정, 기록을 건드리지 않음
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { drawAvatar, WIDTH } from '../src/art/avatar'
import { CHEERS, HOME_CHEERS, pickHomeCheer } from '../src/data/cheers'
import { HABITS, MOODS, moodLook, movePicker, MOVES, PACES, type Mood, type Move } from '../src/data/homeReact'
import { BROWS, cleanLook, defaultMate, EYES, eyeOf, HAIRS, PERSONAS, SEAT_IDS } from '../src/data/mates'
import type { Look } from '../src/pixel'

const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const ids = PERSONAS.map((x) => x.id)
const moods = Object.keys(MOODS) as Mood[]
const moves = Object.keys(MOVES) as Move[]

// ── 문구 ──
{
  assert.deepEqual(Object.keys(HOME_CHEERS).sort(), [...ids].sort())
  const every = Object.values(HOME_CHEERS).flat().map(([t]) => t)
  assert.equal(every.length, 120)
  assert.equal(new Set([...every, ...Object.values(CHEERS).flat()]).size, 156, '다른 성격이나 다른 탭과 겹치는 문구 없음')
  for (const t of every) {
    assert.ok(t.length <= 16, `16자까지: ${t}`)
    assert.ok(!/[—–\n]/.test(t), t)
    assert.ok(!/오늘도|아침|점심|저녁|밤|새벽|퇴근 시간|출근|어제|지난번|벌써|꾸준|또 왔/.test(t), `시간이나 지난 기록에 기대는 말: ${t}`)
  }
  // 말투: 존댓말 성격은 모두 존댓말, 반말 성격은 모두 반말
  const polite = new Set(['boan', 'lead', 'jake', 'server', 'senior', 'jungwon'])
  const isPolite = (t: string) => /요[?!., ]|요$|시죠|있죠|맞죠|나요/.test(t)
  for (const id of ids) for (const [t] of HOME_CHEERS[id]) assert.equal(isPolite(t), polite.has(id), `${id} 말투: ${t}`)
  for (const id of ids) {
    assert.equal(HOME_CHEERS[id].length, 10, id)
    assert.ok(new Set(HOME_CHEERS[id].map(([, m]) => m)).size >= 4, `${id} 기분이 네 가지 이상`)
    let prev = ''
    for (let round = 0; round < 200; round++) {
      const seen = new Set<string>()
      for (let i = 0; i < 10; i++) {
        const { text, mood } = pickHomeCheer(id)
        assert.ok(HOME_CHEERS[id].some(([t, m]) => t === text && m === mood))
        assert.notEqual(text, prev, '다시 섞어도 잇달아 같은 말 없음')
        seen.add((prev = text))
      }
      assert.equal(seen.size, 10, `${id} 10개를 다 보여 준 뒤에 되풀이`)
    }
  }
  console.log('OK 홈 문구 120개 · 되풀이하지 않는 순서')
}

// ── 몸짓 ──
{
  assert.deepEqual(Object.keys(HABITS).sort(), [...ids].sort())
  assert.ok(moves.length >= 8)
  for (const id of ids) {
    const own = HABITS[id].moves
    assert.ok(own.length >= 5 && new Set(own).size === own.length, id)
    for (const [t, m] of HOME_CHEERS[id]) assert.ok(own.filter((x) => MOODS[m].moves.includes(x)).length >= 2, `${id} 기분에 맞는 몸짓: ${t}`)
  }
  const seatIds = (seat: string) => PERSONAS.filter((x) => x.seat === seat).map((x) => x.id)
  for (const a of seatIds('lead')) for (const b of seatIds('senior')) for (const c of seatIds('peer')) {
    const who = { lead: a, senior: b, peer: c }
    const pick = movePicker()
    const last: Partial<Record<string, Move>> = {}
    const used = new Set<Move>()
    const recent: Move[] = []
    for (let i = 0; i < 600; i++) {
      const seat = i < 300 ? SEAT_IDS[i % 3] : SEAT_IDS[Math.floor(Math.random() * 3)]
      const m = pick(seat, who[seat], moods[Math.floor(Math.random() * moods.length)])
      assert.ok(HABITS[who[seat]].moves.includes(m))
      assert.notEqual(m, last[seat], '같은 동료가 같은 몸짓을 잇달아 하지 않음')
      last[seat] = m
      used.add(m)
      recent.push(m)
      if (i < 300 && i >= 2) assert.equal(new Set(recent.slice(-3)).size, 3, '셋을 차례로 누르면 모두 다른 몸짓')
    }
    assert.ok(used.size >= 7)
  }
  const css = read('index.css')
  for (const m of moves) assert.ok(css.includes(`.lm-${m} {`) && css.includes(`@keyframes lm-${m} {`), `${m} 모양`)
  assert.ok(/prefers-reduced-motion: reduce\) \{\s*\.lobby-sprite\[class\*=' lm-'\], \.lobby-say \{ animation: none !important; \}/.test(css), '동작 줄이기')
  for (const p of Object.values(PACES)) assert.ok(p.ms < 2400, '말풍선보다 먼저 끝남')
  console.log(`OK 몸짓 ${moves.length}가지 · 잇달아 겹치지 않음`)
}

// ── 표정 ──
{
  const frame = (l: Look) => Buffer.from(drawAvatar(l).data.buffer).toString('base64')
  const base = defaultMate('lead').look
  const bare: Look = { ...base, blush: undefined, starEyes: undefined, lashes: undefined }
  for (const h of HAIRS) for (const e of EYES) for (const from of [base, bare]) {
    const look = { ...from, ...e.set, hairStyle: h.id }
    const before = JSON.stringify(look)
    const drawn = new Set([frame(look)])
    for (const m of moods) {
      const on = moodLook(look, m)
      drawn.add(frame(on))
      assert.equal(eyeOf(on), e.id, '눈매는 그대로')
      if (look.blush) assert.ok(on.blush, '고른 볼터치는 꺼지지 않음')
      if (look.starEyes) assert.ok(on.starEyes, '고른 별은 꺼지지 않음')
      assert.ok(!(on.smirk && on.sideSmile), '미소는 하나만')
      for (const k of Object.keys(look) as (keyof Look)[]) if (!['browStyle', 'smirk', 'sideSmile', 'blush', 'starEyes'].includes(k)) assert.equal(on[k], look[k], `${k}는 그대로`)
      // 얼굴 말고는 한 칸도 바뀌지 않는다
      const a = drawAvatar(look).data
      const b = drawAvatar(on).data
      for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) assert.ok(Math.floor(i / WIDTH) >= 22 && Math.floor(i / WIDTH) <= 41, `${h.id} ${m}`)
    }
    assert.equal(JSON.stringify(look), before, '꾸민 모습은 바뀌지 않음')
    assert.equal(drawn.size, moods.length + 1, `${h.id} ${e.id}: 표정마다 다르게 보임`)
  }
  // 이미 미소나 눈썹, 안경을 고른 동료도 누르면 표정이 달라 보인다
  for (const smile of [{}, { smirk: true }, { sideSmile: true }]) for (const b of BROWS) for (const glasses of [{}, { glasses: '#6b4a2a' }, { glasses: '#6f777c', softGlasses: true }]) for (const beard of [undefined, true]) {
    const look: Look = { ...base, ...smile, ...glasses, browStyle: b.id, beard }
    for (const m of moods) assert.notEqual(frame(moodLook(look, m)), frame(look), `${m} ${JSON.stringify([smile, b.id, glasses])}`)
  }
  const cleaned = cleanLook(moodLook(bare, 'excited'), bare)
  assert.ok(!('flush' in cleaned) && !('sparkle' in cleaned), '반응 전용 그림은 저장되지 않음')
  console.log(`OK 표정 ${moods.length}가지 × 머리 ${HAIRS.length}종 × 눈매 ${EYES.length}종`)
}

// ── 기록, 골드, 화면 이동과 이어지지 않고, 눈을 감지 않음 ──
{
  for (const f of ['components/LobbyMates.tsx', 'data/homeReact.ts', 'data/cheers.ts']) assert.ok(!/from '(\.\.?\/)+store'|localStorage|onGift|onTab|earn\(/.test(read(f)), f)
  const src = read('components/LobbyMates.tsx')
  assert.ok(src.includes('awake={me}') && !/blink|closed/.test(src), '반응하는 동안 눈을 감지 않음')
  assert.ok(src.includes('role="status"'), '화면 낭독기 글')
  console.log('OK 홈 동료 반응')
}
