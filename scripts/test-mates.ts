// 동료 3명(성격·외모·이름), 기존 기록 이어받기, 공동 기념품, 선물 검사
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { ALTS, castProject, lineKey } from '../src/data/cast'
import { CHARS } from '../src/data/characters'
import { CHEERS, HOME_CHEERS, pickCheer } from '../src/data/cheers'
import { BROWS, charsOf, cleanLook, defaultMate, EYE_COLORS, EYES, eyeOf, HAIR_COLORS, HAIRS, OUTFITS, outfitOf, PERSONAS, PROPS, randomLook, SEAT_IDS, withGender, withOutfit } from '../src/data/mates'
import { FURNITURE, MEMENTOS, recommendFurniture, rollDice } from '../src/data/office'
import { ART } from '../src/data/officeArt'
import { EXTRA_LIKES, PRESENT_TASTES } from '../src/data/presents'
import { seatOf } from '../src/data/personaSeats'
import { PROJECTS } from '../src/data/projects'
import { FRIENDS, friend, GIFTS, giftPoints, giftReplies, wishOf } from '../src/data/rewards'
import type { Look } from '../src/pixel'
import { drawAvatar, HEIGHT, WIDTH } from '../src/art/avatar'
import { earnedMementos, emptyProgress, giveGift, importJson, layoutOf, loadProgress, logTalk, matesOf, ownedTitles, PROGRESS_KEY, readBackup, setMates, setPlacement, teamwork, type Progress } from '../src/store'

const storage = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) },
})
const personas = (p: Progress) => SEAT_IDS.map((s) => matesOf(p)[s].persona)
const names = (p: Progress) => SEAT_IDS.map((s) => matesOf(p)[s].name)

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
console.log('OK 처음 모습·옛 팀·팀워크·배치 이어받기')

assert.equal(matesOf(old).lead.gender, 'f', '기본 팀장은 여자')

// ── 꾸미기 저장·망가진 값 ──
const mine = setMates(old, { lead: { ...matesOf(old).lead, name: '김팀장', persona: 'jake' } })
assert.deepEqual([names(mine)[0], personas(mine)[0]], ['김팀장', 'jake'])
assert.equal(teamwork(mine, 'lead'), teamwork(old, 'lead'), '성격을 바꿔도 팀워크 유지')
assert.deepEqual(matesOf(loadProgressWith(mine)), matesOf(mine), '저장 후 다시 읽기')
function loadProgressWith(p: Progress) {
  storage.set(PROGRESS_KEY, JSON.stringify(p))
  return loadProgress()
}
const broken = { ...old, mates: { lead: { name: '  ', gender: 'x', persona: 'coding', look: { hair: 'red', hairStyle: 'none', top: '#12' } }, senior: 3 } } as unknown as Progress
assert.deepEqual(personas(broken), ['boan', 'server', 'coding'], '망가진 값은 기본으로')
for (const s of SEAT_IDS) drawAvatar(matesOf(broken)[s].look)
console.log('OK 꾸미기 저장·망가진 값')

// 입이 움직여도 다른 부위는 바뀌지 않는다. 별은 안광과 별도로 저장한다.
for (const c of Object.values(CHARS)) {
  const resting = drawAvatar(c).data
  const talking = drawAvatar(c, false, true).data
  assert.notDeepEqual(resting, talking, c.name)
  assert.notDeepEqual(resting, drawAvatar(c, true).data, c.name)
  for (let i = 0; i < resting.length; i++) {
    if (resting[i] !== talking[i]) assert.ok(i % WIDTH >= 27 && i % WIDTH < 33 && Math.floor(i / WIDTH) >= 37 && Math.floor(i / WIDTH) <= 41)
  }
}
for (const seat of SEAT_IDS) {
  const mate = defaultMate(seat)
  assert.ok(mate.look.starEyes)
  const plain = { ...mate.look, starEyes: undefined }
  const stored = setMates(old, { [seat]: { ...mate, look: plain } })
  const restored = matesOf(loadProgressWith(stored))[seat].look
  assert.ok(!restored.starEyes)
  const normal = drawAvatar(restored).data
  const star = drawAvatar(mate.look).data
  assert.equal(normal[31 * WIDTH + 23], 0xffffffff)
  assert.equal(star[31 * WIDTH + 23], 0xffffffff)
  assert.notEqual(normal[34 * WIDTH + 22], star[34 * WIDTH + 22])
  assert.deepEqual(drawAvatar(plain, true).data, drawAvatar(mate.look, true).data)
  assert.deepEqual(cleanLook(JSON.parse(JSON.stringify(mate.look)), plain), mate.look)
}
assert.equal(new Set(HAIRS.map((h) => h.id)).size, 34)
assert.equal(HAIRS.filter(h => h.gender === 'f').length, 17)
assert.equal(HAIRS.filter(h => h.gender === 'm').length, 16)
const template = defaultMate('lead').look
for (const [oldStyle, current] of Object.entries({
  bob: 'bob-1', perm: 'puff-curls', shag: 'wolf-1', braid: 'half-up',
  'soft-crop': 'twoblock', parted: 'side', curtain: 'volume-part',
})) {
  assert.ok(!HAIRS.some(h => h.id === oldStyle))
  const restored = cleanLook({ ...template, hairStyle: oldStyle, hair: '#b97752' }, template)
  assert.deepEqual(restored, { ...template, hairStyle: current, hair: '#b97752' })
}
assert.ok(HAIRS.some(h => h.id === 'twin-braids'))
assert.ok(HAIRS.some(h => h.id === 'petal-bob'))
assert.equal(withGender(defaultMate('senior'), 'f').look.hairStyle, 'bob-1')
const uniqueFrames = (looks: typeof template[]) => new Set(looks.map(look => Buffer.from(drawAvatar(look).data.buffer).toString('base64'))).size
assert.equal(uniqueFrames(HAIRS.map(h => ({ ...template, hairStyle: h.id }))), HAIRS.length)
assert.equal(uniqueFrames(BROWS.map(b => ({ ...template, browStyle: b.id }))), BROWS.length)
for (const hairStyle of ['see-through', 'volume-part', 'wolf-1', 'wolf-2'] as const) {
  assert.equal(uniqueFrames(BROWS.map(b => ({ ...template, hairStyle, browStyle: b.id }))), BROWS.length)
}
// 커튼 가르마(2026-12-31): 새 머리를 더해도 예전 33개의 이름, 순서, 그림은 그대로여야 한다. 지문은 405b247(더하기 전)과 승인된 시안에서 뽑았다
{
  const plain = { skin: '#f7d7bd', hair: '#5b3a28', eye: '#754638', top: '#f7f7f9', vneck: '#384c65', bottom: '#cbb595', shoes: '#fff7de', small: true, blush: true, smirk: true, browStyle: 'soft' as const }
  const print = (looks: Look[]) => {
    const h = createHash('sha256')
    for (const l of looks) for (const [blink, talk] of [[false, false], [true, false], [false, true]]) h.update(new Uint8Array(drawAvatar(l, blink, talk).data.buffer))
    return h.digest('hex').slice(0, 16)
  }
  const before = HAIRS.filter((h) => h.id !== 'curtain-part')
  assert.equal(before.map((h) => h.id).join(), 'bob-1,bob-2,hippie,puff-curls,half-up,twin-buns,flower-wave,ribbon-pony,ribbon-tails,petal-bob,twin-braids,long,wave,pony,lowpony,bun,short-f,see-through,volume-part,wolf-1,wolf-2,comma,quiff,top-knot,swept,side,center,messy,twoblock,curly,slick,buzz,bald')
  assert.equal(print(before.map((h) => ({ ...plain, hairStyle: h.id }))), '55eb46eed7ea4be7', '예전 머리의 그림은 그대로')
  const at = HAIRS.findIndex((h) => h.id === 'curtain-part')
  assert.deepEqual([HAIRS[at - 1].id, HAIRS[at]], ['center', { id: 'curtain-part', label: '커튼 가르마', gender: 'm' }])
  const glasses = [{}, { glasses: '#6f777c', softGlasses: true }, { glasses: '#6b4a2a' }, { headset: true }]
  assert.equal(print(HAIR_COLORS.flatMap((hair) => glasses.map((g) => ({ ...plain, ...g, hair, hairStyle: 'curtain-part' as const })))), 'a1f7a1922372b5fb', '승인된 시안과 같은 도트')
  // 남녀 모두 고르고, 저장과 백업을 거쳐도 그대로다. 예전에 없앤 curtain은 여전히 볼륨 가르마로 읽는다
  for (const gender of ['f', 'm'] as const) {
    const mate = { ...defaultMate('peer'), gender, look: { ...defaultMate('peer').look, hairStyle: 'curtain-part' as const } }
    const saved = setMates(old, { peer: mate })
    assert.deepEqual(matesOf(loadProgressWith(saved)).peer.look, mate.look)
    const back = readBackup(JSON.stringify({ app: 'cloud-quest', progress: saved }))
    assert.ok('p' in back)
    assert.deepEqual(matesOf(back.p).peer.look, mate.look, '백업에서도 그대로')
  }
  assert.ok(SEAT_IDS.every((s) => defaultMate(s).look.hairStyle !== 'curtain-part'), '기본 동료는 그대로')
  console.log('OK 커튼 가르마: 시안과 같은 도트, 예전 머리 33개 그대로, 저장과 백업')
}
// 미소는 입꼬리만 바뀌고, 말할 때는 같은 입 모양을 사용한다.
const neutral = { ...template, smirk: false }
const smiling = { ...template, smirk: true }
const calmPixels = drawAvatar(neutral).data
const smilePixels = drawAvatar(smiling).data
assert.deepEqual(Array.from(smilePixels.keys()).filter(i => smilePixels[i] !== calmPixels[i]),
  [37 * WIDTH + 27, 37 * WIDTH + 32, 38 * WIDTH + 27, 38 * WIDTH + 32])
assert.deepEqual(drawAvatar(neutral, false, true).data, drawAvatar(smiling, false, true).data)
// 한쪽 미소: 저장되고, 기본 입·양쪽 미소와 다르며, 좌우가 다르다. 두 미소는 함께 켜지지 않는다.
const side = { ...template, smirk: undefined, sideSmile: true }
assert.equal(uniqueFrames([neutral, smiling, side]), 3)
assert.equal(cleanLook(side, template).sideSmile, true)
assert.deepEqual(drawAvatar(neutral, false, true).data, drawAvatar(side, false, true).data)
const prop = (id: string) => PROPS.find((x) => x.id === id)!
assert.equal({ ...smiling, ...prop('sideSmile').set }.smirk, undefined)
assert.equal({ ...side, ...prop('smirk').set }.sideSmile, undefined)
assert.equal(uniqueFrames(EYE_COLORS.map(eye => ({ ...template, eye }))), EYE_COLORS.length)
assert.equal(cleanLook({ ...template, browStyle: 'unknown' }, template).browStyle, undefined)
assert.equal(eyeOf({ ...template, sharp: true, narrow: false }), 'sharp')
for (const h of HAIRS) {
  const look = { ...template, hairStyle: h.id, browStyle: 'arch' as const, eye: '#298581', smirk: true, beard: true }
  const edited = setMates(old, { lead: { ...defaultMate('lead'), look } })
  assert.deepEqual(matesOf(loadProgressWith(edited)).lead.look, look)
  assert.notDeepEqual(drawAvatar(look).data, drawAvatar(look, false, true).data)
  for (const e of EYES) {
    const styled = cleanLook({ ...look, ...e.set }, template)
    assert.equal(eyeOf(styled), e.id)
    const eyes = drawAvatar(styled).data
    assert.equal(eyes[32 * WIDTH + 23], 0xffffffff)
    assert.notDeepEqual(eyes, drawAvatar(styled, true).data)
    assert.notDeepEqual(eyes, drawAvatar({ ...styled, starEyes: false }).data)
  }
}
console.log(`OK 눈매 ${EYES.length}종 · 눈썹 ${BROWS.length}종 · 눈동자 ${EYE_COLORS.length}색 · 미소와 수염 저장`)
for (const h of HAIRS)
  for (const o of OUTFITS) {
    let l = withOutfit({ ...defaultMate('lead').look, hairStyle: h.id }, o.id)
    assert.equal(outfitOf(l), o.id)
    for (const x of PROPS) l = { ...l, ...x.set }
    for (const skirt of [true, undefined]) {
      const g = drawAvatar({ ...l, skirt })
      assert.equal(g.data.length, WIDTH * HEIGHT)
      assert.ok(g.data.some(Boolean))
    }
  }
for (let i = 0; i < 300; i++) {
  const l = randomLook(i % 2 ? 'f' : 'm')
  assert.deepEqual(cleanLook(JSON.parse(JSON.stringify(l)), CHARS.boan), l, '랜덤 모습도 그대로 저장됨')
}
const skirted = { ...defaultMate('lead'), look: { ...defaultMate('lead').look, skirt: true } }
assert.ok(!withGender(skirted, 'm').look.skirt)
console.log(`OK 머리 ${HAIRS.length}종 · 옷 ${OUTFITS.length}종 · 소품 · 랜덤 · 말하기 · 눈 깜빡임 · 별 저장`)

// ── 성격 12가지 × 프로젝트 ──
assert.equal(PERSONAS.length, FRIENDS.length)
const before = JSON.stringify(PROJECTS)
for (const x of PERSONAS) {
  assert.equal(seatOf(x.id), x.seat)
  assert.ok(friend(x.id))
  const mates = { ...matesOf(emptyProgress()), [x.seat]: { ...defaultMate(x.seat), persona: x.id, name: '홍길동' } }
  const voice = ALTS.find((v) => v.id === x.id)?.voice ?? {}
  const keys = new Set<string>()
  for (const p of PROJECTS)
    castProject(p, mates).steps.forEach((st, i) => {
      const src = p.steps[i]
      if (st.t === 'talk' && src.t === 'talk')
        st.lines.forEach((l, j) => {
          assert.equal(l.who, src.lines[j].who)
          keys.add(lineKey(p.id, i, j))
          assert.ok(!/[{}]|변의주|니콜라스/.test(l.text), `이름이 바뀌지 않음: ${l.text}`)
        })
      if (st.t === 'quiz' && src.t === 'quiz') {
        keys.add(lineKey(p.id, i, 'q'))
        assert.deepEqual({ ...st.quiz, prompt: '' }, { ...src.quiz, prompt: '' }, '보기·정답·해설 보존')
      }
    })
  for (const k of Object.keys(voice)) assert.ok(keys.has(k), `${x.id} 없는 대사 키 ${k}`)
}
assert.equal(JSON.stringify(PROJECTS), before, '원본 프로젝트 불변')
const t = castProject({ ...PROJECTS[0], id: 'test', steps: [{ t: 'talk', scene: 'office', lines: [{ who: 'lead', text: '{lead}가 {senior}를 부르고 {peer}는 기다린다.' }] }] }, matesOf(emptyProgress())).steps[0]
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
assert.ok(ownedTitles(p).has('team-3'))
for (const s of SEAT_IDS) p = giveGift(p, s, 'tea', 100, 150)
assert.equal(team().length, 4)
assert.ok(!earnedMementos({ ...emptyProgress(), seenEpisodes: ['lead-1'] }).size, '에피소드 기록으로는 기념품이 생기지 않음')
assert.equal(logTalk(logTalk(p, 'lead').next, 'lead').gained, 0)
assert.ok(FURNITURE.length > 0)
console.log('OK 공동 기념품 4개')

// ── 추천 가구: 없는 상품만, 가격대별 하나씩 ──
{
  const paid = FURNITURE.filter((x) => x.price > 0)
  const seen = new Set<string>()
  for (let i = 0; i < 200; i++) {
    const owned = new Set(paid.filter(() => Math.random() < (i % 10) / 10).map((x) => x.id))
    const r = recommendFurniture((id) => owned.has(id), rollDice())
    assert.equal(r.length, Math.min(3, paid.length - owned.size), '남은 상품이 있으면 3개')
    assert.equal(new Set(r.map((x) => x.id)).size, r.length, '겹치지 않음')
    assert.ok(r.every((x) => x.price > 0 && !owned.has(x.id)), '산 가구·기본 가구는 안 나옴')
    if (!owned.size) {
      assert.ok(r[0].price <= 180 && r[1].price > 180 && r[1].price <= 300 && r[2].price > 300, '가격대마다 하나씩')
      r.forEach((x) => seen.add(x.id))
    }
  }
  assert.ok(seen.size > 6, '매번 다른 상품이 나옴')
  console.log('OK 추천 가구')
}

// ── 격려 한마디: 성격마다 3개, 같은 말이 잇달아 나오지 않음 ──
{
  assert.deepEqual(Object.keys(CHEERS).sort(), PERSONAS.map((x) => x.id).sort())
  for (const { id, seat } of PERSONAS) {
    assert.equal(new Set(CHEERS[id]).size, 3, id)
    if (seat === 'peer') assert.ok(CHEERS[id].every((t) => t.length <= 14), `${id} 한 줄`)
    const seen = new Set<string>()
    let prev = ''
    for (let i = 0; i < 100; i++) {
      const t = pickCheer(id)
      assert.ok(CHEERS[id].includes(t) && t !== prev, id)
      seen.add((prev = t))
    }
    assert.equal(seen.size, 3, `${id} 문구가 모두 나옴`)
  }
  console.log('OK 격려 한마디')
}

// ── 성격 글에 예전 인물의 이름·개인 소재가 남지 않음 ──
{
  const texts = [
    JSON.stringify(PERSONAS),
    JSON.stringify([CHEERS, HOME_CHEERS]),
    JSON.stringify(FRIENDS),
    ...FRIENDS.flatMap((f) => GIFTS.flatMap((g) => giftReplies(f, g))),
    JSON.stringify(PRESENT_TASTES),
    JSON.stringify(EXTRA_LIKES),
    JSON.stringify(ALTS),
    JSON.stringify(PROJECTS.flatMap((x) => x.steps.map((s) => (s.t === 'talk' ? s.lines : '')))),
  ].join('\n')
  const OLD = /케이 팀장|케이가|변의주|니콜라스|리바희|한지애|이예거|제이크|양정원|김선우|스티커|다육이|오로라|Glacier|먹보|헬스장|스쿼트|탁구|테니스|체스|힙합|피아노|민트초코|히비스커스|신메뉴|나이는 어려도|결승골|수비 라인|MVP|[A-Z][a-z’]+ (job|it|point|goes|done|me|work|round|timing|way)\b|Let’s|Honestly|Okay/
  assert.equal(texts.match(OLD)?.[0], undefined)
  console.log('OK 옛 인물 소재 없음')
}
