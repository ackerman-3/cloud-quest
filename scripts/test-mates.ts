// 동료 3명(성격·외모·이름), 기존 기록 이어받기, 공동 기념품, 선물 검사
import assert from 'node:assert/strict'
import { ALTS, castProject, lineKey, seatOf, type SeatId } from '../src/data/cast'
import { CHARS } from '../src/data/characters'
import { charsOf, cleanLook, defaultMate, HAIRS, mateFrom, OUTFITS, outfitOf, PERSONAS, PROPS, randomLook, SEAT_IDS, withGender, withOutfit } from '../src/data/mates'
import { FURNITURE, MEMENTOS } from '../src/data/office'
import { ART } from '../src/data/officeArt'
import { EXTRA_LIKES, PRESENT_TASTES } from '../src/data/presents'
import { PROJECTS } from '../src/data/projects'
import { FRIENDS, friend, GIFTS, giftPoints, giftReplies, wishOf } from '../src/data/rewards'
import { mergeProgress } from '../src/merge'
import { drawLook, W, H } from '../src/pixel'
import { earnedMementos, emptyProgress, giveGift, importJson, layoutOf, loadProgress, logTalk, matesOf, ownedTitles, PROGRESS_KEY, rankStats, setMates, setPlacement, teamwork, type Progress } from '../src/store'

const storage = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
})
const personas = (p: Progress) => SEAT_IDS.map((s) => matesOf(p)[s].persona)
const names = (p: Progress) => SEAT_IDS.map((s) => matesOf(p)[s].name)

const faces = new Set<string>()
for (const c of Object.values(CHARS)) {
  const moods = new Set<string>()
  for (const mood of ['neutral', 'happy', 'surprised', 'proud', 'worried'] as const) {
    const grid = drawLook(c, false, false, mood)
    assert.ok(grid.length === H && grid.every((row) => row.length === W), c.name)
    const pixels = JSON.stringify(grid)
    if (mood === 'neutral') faces.add(pixels)
    moods.add(pixels)
  }
  assert.equal(moods.size, 5, c.name + ' 표정 구분')
}
assert.equal(faces.size, Object.keys(CHARS).length, '기본 캐릭터 외형 중복')
console.log('OK 기본 외형과 표정 5종', faces.size, '명')

// ── 처음 모습과 기존 기록 ──
assert.deepEqual(personas(loadProgress()), ['boan', 'server', 'coding'], '신규 시작')
const legacy: Progress = { version: 1, completions: [], dailyGoal: 2 }
storage.set(PROGRESS_KEY, JSON.stringify(legacy))
assert.deepEqual(personas(loadProgress()), ['boan', 'server', 'coding'], '팀 선택이 없던 옛 기록도 새 기본 동료')
const old: Progress = {
  ...legacy,
  team: ['yeager', 'bahee', 'jiae'],
  gifts: [
    { ts: 1, to: 'bahee', item: 'tea', cost: 100, points: 20 },
    { ts: 2, to: 'lead', item: 'beans', cost: 450, points: 55 },
    { ts: 3, to: 'sunwoo', item: 'tea', cost: 100, points: 20 },
  ],
  talks: [
    { ts: 1, to: 'boan', date: '2026-12-01' },
    { ts: 2, to: 'jake', date: '2026-12-01' },
    { ts: 3, to: 'jake', date: '2026-12-02' },
  ],
  seenEpisodes: ['lead-1', 'bahee-2'],
  layout: { 'mate:bahee': { x: 30, y: 60 }, 'mate:lead': { x: 80, y: 80 }, ep_lead1: { host: 'shelf_basic', spot: 0 }, r_lead: { host: 'shelf_basic', spot: 1 }, shelf_basic: { x: 48, y: 5 } },
  layoutVer: 2,
}
assert.deepEqual(names(importJson(JSON.stringify({ progress: old }))!), ['차보안', '한서버', '이코딩'], '예전 팀을 골랐어도 새 기본 동료로 시작')
assert.equal(teamwork(old, 'lead'), 75 + 2 * 3, '같은 자리 간식·대화를 합침(같은 날 대화는 1번)')
assert.equal(teamwork(old, 'peer'), 20)
const lay = layoutOf(old)
assert.deepEqual(lay['mate:lead'], { x: 30, y: 60 }, '팀에 있던 사람 위치만 이어짐')
assert.ok(!lay.ep_lead1 && !lay.r_lead && lay.shelf_basic, '없앤 기념품은 빠지고 가구는 남음')
const moved = setPlacement(old, 'mate:lead', { x: 40, y: 70 })
assert.deepEqual(layoutOf(moved)['mate:lead'], { x: 40, y: 70 }, '옮긴 위치 저장')
assert.equal(rankStats(old).teamwork, 81 + 20)
console.log('OK 처음 모습·옛 팀·팀워크·배치 이어받기')

assert.equal(matesOf(old).lead.gender, 'f', '기본 팀장은 여자')

// ── 꾸미기 저장·합치기·망가진 값 ──
const mine = setMates(old, { lead: { ...matesOf(old).lead, name: '김팀장', persona: 'jake' } })
assert.deepEqual([names(mine)[0], personas(mine)[0]], ['김팀장', 'jake'])
assert.equal(teamwork(mine, 'lead'), teamwork(old, 'lead'), '성격을 바꿔도 팀워크 유지')
assert.deepEqual(matesOf(loadProgressWith(mine)), matesOf(mine), '저장 후 다시 읽기')
function loadProgressWith(p: Progress) {
  storage.set(PROGRESS_KEY, JSON.stringify(p))
  return loadProgress()
}
const at = (p: Progress, seat: SeatId, t: number): Progress => ({ ...p, mates: { ...p.mates, [seat]: { ...p.mates![seat]!, at: t } } })
const a = at(setMates(old, { lead: { ...defaultMate('lead'), name: '먼저' } }), 'lead', 10)
const b = at(setMates(old, { lead: { ...defaultMate('lead'), name: '나중' } }), 'lead', 20)
assert.equal(matesOf(mergeProgress(a, b)).lead.name, '나중')
assert.equal(matesOf(mergeProgress(b, a)).lead.name, '나중', '나중에 꾸민 쪽이 남음')
const broken = { ...old, mates: { lead: { name: '  ', gender: 'x', persona: 'coding', look: { hair: 'red', hairStyle: 'none', top: '#12' } }, senior: 3 } } as unknown as Progress
assert.deepEqual(personas(broken), ['boan', 'server', 'coding'], '망가진 값은 기본으로')
for (const s of SEAT_IDS) drawLook(matesOf(broken)[s].look)
console.log('OK 꾸미기 저장·두 기기 합치기·망가진 값')

// ── 외형: 모든 머리 × 옷이 24×38로 그려짐 ──
assert.equal(new Set(HAIRS.map((h) => h.id)).size, 19)
for (const h of HAIRS)
  for (const o of OUTFITS) {
    let l = withOutfit({ ...defaultMate('lead').look, hairStyle: h.id }, o.id)
    assert.equal(outfitOf(l), o.id)
    for (const x of PROPS) l = { ...l, ...x.set }
    for (const skirt of [true, undefined]) {
      const g = drawLook({ ...l, skirt })
      assert.ok(g.length === 38 && g.every((r) => r.length === 24))
    }
  }
for (let i = 0; i < 300; i++) {
  const l = randomLook(i % 2 ? 'f' : 'm')
  assert.deepEqual(cleanLook(JSON.parse(JSON.stringify(l)), CHARS.boan), l, '랜덤 모습도 그대로 저장됨')
}
const skirted = { ...defaultMate('lead'), look: { ...defaultMate('lead').look, skirt: true } }
assert.ok(!withGender(skirted, 'm').look.skirt)
console.log('OK 머리 19종 · 옷 9종 · 소품 · 랜덤')

// ── 성격 12가지 × 프로젝트 ──
assert.equal(PERSONAS.length, FRIENDS.length)
const before = JSON.stringify(PROJECTS)
for (const x of PERSONAS) {
  assert.equal(seatOf(x.id), x.seat)
  assert.ok(friend(x.id) && mateFrom(x.id).name)
  const mates = { ...matesOf(emptyProgress()), [x.seat]: { ...mateFrom(x.id), name: '홍길동' } }
  const voice = ALTS.find((v) => v.id === x.id)?.voice ?? {}
  const keys = new Set<string>()
  for (const p of PROJECTS)
    castProject(p, mates).steps.forEach((st, i) => {
      const src = p.steps[i]
      if (st.t === 'talk' && src.t === 'talk')
        st.lines.forEach((l, j) => {
          assert.equal(l.who, src.lines[j].who)
          keys.add(lineKey(p.id, i, j))
          assert.ok(!/변의주|니콜라스/.test(l.text), `옛 이름이 남음: ${l.text}`)
        })
      if (st.t === 'quiz' && src.t === 'quiz') {
        keys.add(lineKey(p.id, i, 'q'))
        assert.deepEqual({ ...st.quiz, prompt: '' }, { ...src.quiz, prompt: '' }, '보기·정답·해설 보존')
      }
    })
  for (const k of Object.keys(voice)) assert.ok(keys.has(k), `${x.id} 없는 대사 키 ${k}`)
}
assert.equal(JSON.stringify(PROJECTS), before, '원본 프로젝트 불변')
const t = castProject({ ...PROJECTS[0], id: 'test', steps: [{ t: 'talk', scene: 'office', lines: [{ who: 'lead', text: '케이가 변의주를 부르고 니콜라스는 기다린다.' }] }] }, matesOf(emptyProgress())).steps[0]
assert.ok(t.t === 'talk')
assert.equal(t.lines[0].text, '차보안이 한서버를 부르고 이코딩은 기다린다.')
assert.equal(charsOf(matesOf(mine)).lead.name, '김팀장')
// 기본 성격의 퀴즈는 원문 그대로, 수치 보존
for (const id of ['boan', 'server', 'coding']) {
  const voice = ALTS.find((v) => v.id === id)!.voice
  for (const p of PROJECTS)
    p.steps.forEach((st, i) => {
      const src: [string, string][] = st.t === 'talk' ? st.lines.flatMap((l, j) => (l.who === seatOf(id) ? [[lineKey(p.id, i, j), l.text] as [string, string]] : [])) : st.t === 'quiz' && st.quiz.who === seatOf(id) ? [[lineKey(p.id, i, 'q'), st.quiz.prompt]] : []
      for (const [k, text] of src) {
        assert.ok(voice[k], `${id} 대사 빠짐 ${k}`)
        if (k.endsWith('/q')) assert.equal(voice[k], text)
        assert.deepEqual(voice[k].match(/\d[\d,.~/-]*/g), text.match(/\d[\d,.~/-]*/g), `${k} 수치`)
      }
    })
}
console.log(`OK 성격 ${PERSONAS.length}가지 × 프로젝트 ${PROJECTS.length}개 · 이름·조사`)

// ── 선물 ──
const ids = new Set(GIFTS.map((g) => g.id))
assert.equal(ids.size, GIFTS.length)
for (const f of FRIENDS) {
  for (const id of [...f.likes, ...f.dislikes, ...Object.keys(f.special ?? {}), ...Object.keys(EXTRA_LIKES[f.id]), ...PRESENT_TASTES[f.id].likes]) assert.ok(ids.has(id), `${f.id} ${id}`)
  for (const g of GIFTS) {
    assert.ok(giftReplies(f, g).length > 0 && giftReplies(f, g).every(Boolean), `${f.id} ${g.id} 반응`)
    assert.ok(giftPoints(f, g) >= g.points, '어떤 선물도 깎이지 않음')
  }
  const w = wishOf(f, '2026-12-16')
  assert.equal(w.id, wishOf(f, '2026-12-16').id)
  assert.ok(!w.gift && !f.dislikes.includes(w.id))
  assert.equal(giftPoints(f, w, true), w.points + 10)
  for (const l of f.talks.flat()) assert.ok(l.who === 'me' || l.who === f.id)
}
console.log(`OK 간식·선물 ${GIFTS.length}종 × 성격 ${FRIENDS.length}가지 반응`)

// ── 공동 기념품 ──
for (const m of MEMENTOS) assert.ok(ART[m.art], `${m.id} 그림`)
assert.ok(MEMENTOS.length <= 11, '서버 꾸미기 점수 상한(기념품 11개)을 넘지 않음')
assert.ok(!Object.keys(ART).some((k) => k.startsWith('ep_')))
let p = emptyProgress()
const team = () => [...earnedMementos(p)].filter((id) => MEMENTOS.find((m) => m.id === id)!.team)
for (const s of SEAT_IDS) p = giveGift(p, s, 'tea', 100, 50)
assert.deepEqual(team(), ['t_drip'])
for (const g of GIFTS.slice(0, 8)) p = giveGift(p, 'lead', g.id, g.price, 100)
assert.deepEqual(team(), ['t_drip', 't_plant'])
for (const s of SEAT_IDS) p = giveGift(p, s, 'tea', 100, 100)
assert.deepEqual(team(), ['t_drip', 't_plant', 'team_photo'])
assert.ok(ownedTitles(p).has('team_player'))
for (const s of SEAT_IDS) p = giveGift(p, s, 'tea', 100, 150)
assert.equal(team().length, 4)
assert.ok(!earnedMementos({ ...emptyProgress(), seenEpisodes: ['lead-1'] }).size, '에피소드 기록으로는 기념품이 생기지 않음')
assert.equal(logTalk(logTalk(p, 'lead').next, 'lead').gained, 0)
assert.ok(FURNITURE.length > 0)
console.log('OK 공동 기념품 4개')
