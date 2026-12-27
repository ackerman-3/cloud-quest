// 개인정보 처리방침 검사: npx tsx scripts/check-privacy.ts
// 소유자가 정할 빈칸(src/data/privacy.ts OWNER_BLANKS)이 남아 있으면 목록을 보여 준다.
// must(시행일): 테스트 저장소와 이 컴퓨터에서는 알리기만 하고, 실제 앱 저장소의 배포(GitHub Actions)에서는 실패해 배포를 멈춘다. --release를 붙이면 어디서든 실패한다.
// later(운영자, 보호책임자, 이메일): App Store 심사 전 할 일로 알리기만 한다.
import assert from 'node:assert/strict'
import { openBlanks, OWNER_BLANKS, PRIVACY, PRIVACY_DATE, privacySections, type Blanks } from '../src/data/privacy'

const all = JSON.stringify([PRIVACY, PRIVACY_DATE])
const used = [...new Set([...all.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
assert.deepEqual(used, Object.keys(OWNER_BLANKS).sort(), '글의 빈칸 자리와 목록이 같아야 함')
assert.ok(!/[—–]|TODO|예:|아래 연락처/.test(all), '긴 줄표, 임시 글, 없는 연락처 안내가 남음')

const later = ['operator', 'officer', 'email'] as const
assert.deepEqual(Object.values(OWNER_BLANKS).filter((b) => b.need === 'must').map((b) => b.label), ['시행일'], '배포를 막는 빈칸은 시행일 하나')
const withLater = (value: string): Blanks => ({ ...OWNER_BLANKS, ...Object.fromEntries(later.map((id) => [id, { ...OWNER_BLANKS[id], value }])) })
const empty = privacySections('app', withLater('')), filled = privacySections('app', withLater('시험 값')), web = privacySections('web', withLater(''))
for (const id of later) {
  assert.ok(!JSON.stringify(empty).includes(`{${id}}`), `${id}: 비어 있으면 줄이 보이지 않아야 함`)
  assert.ok(JSON.stringify(filled).includes(`{${id}}`), `${id}: 값을 적으면 다시 보여야 함`)
}
assert.equal(PRIVACY_DATE, '시행일: {effectiveDate}', '시행일은 비어 있어도 자리가 보여야 함')

const titles = ['수집하는 정보와 이용 목적', '보관 기간', '보관 장소와 외부 서비스', '학습 기록', '열람, 삭제 및 문의']
for (const list of [empty, filled, web]) {
  assert.deepEqual(list.map((s) => s.title), titles.map((t, i) => `${i + 1}. ${t}`), '항목 다섯 개와 번호')
  assert.ok(list.every((s) => s.text?.length || s.list?.length), '빈 항목이 없어야 함')
}
// 서버에 남는 것(표 anon_board_posts, _replies, _events, _blocks)과 앱 업데이트(Expo)가 받는 것은 수집하는 정보와 보관 기간에 모두 있어야 한다
const pairs = empty[0].pairs ?? []
assert.deepEqual(pairs.map(([k]) => k), ['문의 내용', '기기 구분 값', '전송 및 차단 기록', '업데이트 확인 정보'], '수집하는 정보')
assert.ok(pairs.every((p) => p.every((t) => t.trim())), '정보마다 자세한 내용과 이용 목적이 있어야 함')
const kept = (empty[1].list ?? []).map(([k]) => k).join(', ')
for (const name of ['문의 내용', '기기 구분 값', '답변', '전송 기록', '차단 기록', '업데이트 확인 정보']) assert.ok(kept.includes(name), `보관 기간: ${name}`)
// 기본 글은 아이폰 앱 기준이다. 앱과 웹이 다른 것은 GitHub 문장(웹에서만)과 기기 백업 문장(앱에서만)뿐이다
const inApp = JSON.stringify(empty), onWeb = JSON.stringify(web)
assert.ok(!/GitHub|웹 버전/.test(inApp), '앱 기준 글에 웹 이야기가 남음')
const only = (a: typeof web, b: typeof web) => a.flatMap((s) => s.text ?? []).filter((t) => !b.some((s) => s.text?.includes(t)))
assert.ok(only(web, empty).length === 1 && only(web, empty)[0].includes('GitHub'), '웹에서만 보이는 문장은 GitHub 하나')
assert.ok(only(empty, web).length === 1 && only(empty, web)[0].includes('기기 백업'), '앱에서만 보이는 문장은 기기 백업 하나')
for (const t of [inApp, onWeb]) assert.ok(t.includes('"문의로 수집한 정보는 대한민국 서울에 있는 Supabase 서버에 저장합니다.'), '서울의 Supabase에 저장하는 것은 문의로 수집한 정보뿐(업데이트 확인 정보는 Expo)')
for (const t of [inApp, onWeb]) assert.ok(t.includes('업데이트를 확인할 때') && t.includes('IP 주소가 Expo에 전달됩니다.'), '앱 업데이트(Expo) 안내는 앱과 웹에 모두')
assert.ok(!/이전 (버전|게시판|계정)|닉네임|1:1|아이디|공지/.test(inApp + onWeb), '없앤 기능 이야기가 남음')
assert.ok(!/회원 ?가입|로그인|요구하지/.test(inApp + onWeb), '하지 않는 일의 설명은 넣지 않음')
for (const must of ['Supabase', '접속 기록', '국외', 'iCloud', '문제 신고 및 피드백']) assert.ok(inApp.includes(must), `꼭 있어야 하는 말: ${must}`)
// 처리방침은 '합니다'체로만 쓴다
for (const t of [...web, ...filled].flatMap((s) => [...(s.text ?? []), ...(s.list ?? []).map(([, d]) => d)])) assert.ok(!/[가-힣]요(?=[.\s]|$)/.test(t.replace(/‘[^’]*’/g, '')), `문체: ${t}`)
for (const t of [...web, ...filled].flatMap((s) => s.text ?? [])) assert.ok(/니다\.$/.test(t), `문장 끝: ${t}`)
console.log(`OK 개인정보 처리방침 ${empty.length}개 항목, 빈칸 자리 ${used.length}개`)

const todo = openBlanks('later')
if (todo.length) console.log(`할 일(App Store 심사 전): ${todo.join(', ')}. 지금은 화면에 보이지 않고 배포를 막지 않아요. 할 일 목록은 TESTFLIGHT-SETUP.md "App Store 심사 전 할 일"`)

const blanks = openBlanks('must')
if (blanks.length) {
  const repo = process.env.GITHUB_REPOSITORY
  const stop = process.argv.includes('--release') || (!!repo && !repo.endsWith('-test'))
  console.log(`${stop ? '실패' : '주의'} 개인정보 처리방침의 빈칸 ${blanks.length}개: ${blanks.join(', ')}`)
  console.log('src/data/privacy.ts의 OWNER_BLANKS에 소유자가 정한 값을 적어 주세요. 실제 앱에는 이 값을 채운 뒤에만 올라갑니다.')
  if (stop) process.exit(1)
}
