// 개인정보 처리방침 검사: npx tsx scripts/check-privacy.ts
// 소유자가 정할 빈칸(src/data/privacy.ts OWNER_BLANKS)이 남아 있으면 목록을 보여 준다.
// must(시행일): 테스트 저장소와 이 컴퓨터에서는 알리기만 하고, 실제 앱 저장소의 배포(GitHub Actions)에서는 실패해 배포를 멈춘다. --release를 붙이면 어디서든 실패한다.
// later(운영자, 보호책임자, 이메일): App Store 심사 전 할 일로 알리기만 한다.
import assert from 'node:assert/strict'
import { openBlanks, OWNER_BLANKS, PRIVACY, privacySections, type Blanks } from '../src/data/privacy'

const all = JSON.stringify(PRIVACY)
const used = [...new Set([...all.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
assert.deepEqual(used, Object.keys(OWNER_BLANKS).sort(), '글의 빈칸 자리와 목록이 같아야 함')
assert.ok(!/[—–]|TODO|예:|아래 연락처/.test(all), '긴 줄표, 임시 글, 없는 연락처 안내가 남음')

const later = ['operator', 'officer', 'email'] as const
assert.deepEqual(Object.values(OWNER_BLANKS).filter((b) => b.need === 'must').map((b) => b.label), ['시행일'], '배포를 막는 빈칸은 시행일 하나')
const withLater = (value: string): Blanks => ({ ...OWNER_BLANKS, ...Object.fromEntries(later.map((id) => [id, { ...OWNER_BLANKS[id], value }])) })
const empty = privacySections(withLater('')), filled = privacySections(withLater('시험 값'))
for (const id of later) {
  assert.ok(!JSON.stringify(empty).includes(`{${id}}`), `${id}: 비어 있으면 줄이 보이지 않아야 함`)
  assert.ok(JSON.stringify(filled).includes(`{${id}}`), `${id}: 값을 적으면 다시 보여야 함`)
}
assert.ok(JSON.stringify(empty).includes('{effectiveDate}'), '시행일: 비어 있어도 자리가 보여야 함')
assert.ok(all.includes('대한민국 서울'), '서버 지역')
// 서버에 남는 기록은 수집 항목, 처리 목적, 보유 기간에 같은 이름으로 있어야 한다(표 anon_board_events, anon_board_blocks)
for (const name of ['전송 횟수 기록', '차단 기록']) for (const title of ['수집하는 개인정보의 항목', '개인정보의 처리 목적', '개인정보의 보유 및 이용 기간']) assert.ok(PRIVACY.find((s) => s.title === title)?.list?.some(([k]) => k === name), `${title}: ${name}`)
// 글 속의 "n번"은 화면에서 붙는 번호와 맞아야 한다
assert.ok(empty[0].title.endsWith('수집하는 개인정보의 항목') && empty[3].title.endsWith('이전 버전에서 수집한 개인정보') && [...all.matchAll(/(\d+)번/g)].every(([, n]) => n === '1' || n === '4'), '가리키는 번호')
// 처리방침은 '합니다'체로만 쓴다. 앱에서 없앤 공지를 말하지 않는다
for (const s of PRIVACY) for (const t of [...(s.text ?? []), ...(s.list ?? []).map(([, d]) => d)]) assert.ok(!/[가-힣]요(?=[.\s]|$)|공지/.test(t.replace(/‘[^’]*’/g, '')), `문체나 없앤 기능: ${t}`)
for (const t of PRIVACY.flatMap((s) => s.text ?? [])) assert.ok(/(니다\.|^\{effectiveDate\})$/.test(t), `문장 끝: ${t}`)
for (const list of [empty, filled]) list.forEach((s, i) => assert.ok(s.title.startsWith(`${i + 1}. `) && (s.text?.length || s.list?.length), '번호가 차례대로여야 함'))
assert.ok(JSON.stringify(empty.find((s) => s.title.endsWith('개인정보 관련 문의'))).includes('문제 신고 및 피드백'), '문의 방법 안내')
console.log(`OK 개인정보 처리방침 ${privacySections().length}개 항목, 빈칸 자리 ${used.length}개`)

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
