// 개인정보 처리방침 검사: npx tsx scripts/check-privacy.ts
// 소유자가 정할 빈칸(src/data/privacy.ts OWNER_BLANKS)이 남아 있으면 목록을 보여 준다.
// 테스트 저장소와 이 컴퓨터에서는 알리기만 하고, 실제 앱 저장소의 배포(GitHub Actions)에서는 실패해 배포를 멈춘다. --release를 붙이면 어디서든 실패한다.
import assert from 'node:assert/strict'
import { openBlanks, OWNER_BLANKS, PRIVACY } from '../src/data/privacy'

const all = JSON.stringify(PRIVACY)
const used = [...new Set([...all.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
assert.deepEqual(used, Object.keys(OWNER_BLANKS).sort(), '글의 빈칸 자리와 목록이 같아야 함')
assert.ok(!/[—–]|TODO|예:/.test(all), '긴 줄표나 임시 글이 남음')
console.log(`OK 개인정보 처리방침 ${PRIVACY.length}개 항목, 빈칸 자리 ${used.length}개`)

const blanks = openBlanks()
if (blanks.length) {
  const repo = process.env.GITHUB_REPOSITORY
  const stop = process.argv.includes('--release') || (!!repo && !repo.endsWith('-test'))
  console.log(`${stop ? '실패' : '주의'} 개인정보 처리방침의 빈칸 ${blanks.length}개: ${blanks.join(', ')}`)
  console.log('src/data/privacy.ts의 OWNER_BLANKS에 소유자가 정한 값을 적어 주세요. 실제 앱에는 모두 채운 뒤에만 올라갑니다.')
  if (stop) process.exit(1)
}
