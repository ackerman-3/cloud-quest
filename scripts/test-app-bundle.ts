// 화면을 앱 안에 담은 아이폰 앱: 자동 새로고침 끄기, 초기화 알림, iCloud 자동 백업 보호
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const storage = new Map<string, string>()
const sent: Record<string, unknown>[] = []
let cloud: string | undefined // iCloud에 있는 백업
let cloudOk = true
let fetched = 0
const win = new EventTarget()
Object.assign(globalThis, {
  __BUILD__: 'now',
  location: { pathname: '/cloud-quest/', protocol: 'https:' },
  window: win,
  fetch: async () => {
    fetched++
    return { ok: true, json: async () => ({ v: 'newer' }) }
  },
  localStorage: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, String(v)),
    removeItem: (k: string) => void storage.delete(k),
  },
  CQ_APP: { icloud: true, bundled: true },
  ReactNativeWebView: {
    postMessage: (t: string) => {
      const m = JSON.parse(t) as { type: string; id: number; op: string; text?: string }
      sent.push(m)
      if (m.type !== 'native') return
      if (cloudOk && m.op === 'icloud-save') cloud = m.text
      const detail = cloudOk ? { id: m.id, ok: true, at: 1, text: m.op === 'icloud-load' ? cloud : undefined } : { id: m.id, ok: false, error: 'failed' }
      setTimeout(() => win.dispatchEvent(Object.assign(new Event('cq-native'), { detail })))
    },
  },
})
const { checkUpdate } = await import('../src/update')
const { appVersion, noteReset } = await import('../src/env')
const { DEVICE_KEY } = await import('../src/boardDevice')
const I = await import('../src/icloud')
const S = await import('../src/store')

assert.equal(await checkUpdate(), null)
assert.equal(fetched, 0)
console.log('OK 담은 앱에서는 새 버전을 찾지도, 옮겨 가지도 않음')

noteReset()
assert.deepEqual(sent.splice(0), [{ type: 'reset' }])
Object.assign(globalThis, { CQ_APP: { icloud: true } })
noteReset()
assert.equal(sent.length, 0, '예전 방식의 앱에는 보내지 않음')
Object.assign(globalThis, { CQ_APP: { icloud: true, bundled: true } })
console.log('OK 초기화는 담은 앱에만 알림')

for (const [version, want] of [['1.0.0', '1.0.0'], ['1.2', '1.2'], [undefined, null], ['<b>1</b>', null], [1, null]]) {
  Object.assign(globalThis, { CQ_APP: { icloud: true, bundled: true, version } })
  assert.equal(appVersion(), want)
}
const rn = (globalThis as { ReactNativeWebView?: unknown }).ReactNativeWebView
Object.assign(globalThis, { CQ_APP: { version: '1.0.0' }, ReactNativeWebView: undefined })
assert.equal(appVersion(), null, '앱이 아니면 앱 버전이 없음')
Object.assign(globalThis, { CQ_APP: { icloud: true, bundled: true }, ReactNativeWebView: rn })
console.log('OK 버전은 앱이 알려 준 값만 보여 줌')

// ── AWS 아이콘 안내: 소유자가 정한 글이 이용 방법 맨 아래에 있고 따로 있던 줄은 없음 ──
{
  const src = readFileSync(new URL('../src/components/AppInfo.tsx', import.meta.url), 'utf8')
  assert.ok(src.includes('AWS 서비스 아이콘은 AWS 공식 Architecture Icons를 사용하며, 저작권과 상표권은 Amazon Web Services, Inc. 또는 그 계열사에 있습니다.'))
  const guide = src.slice(src.indexOf('function Guide()'), src.indexOf('const fill'))
  assert.ok(guide.indexOf('{AWS_NOTICE}') > guide.lastIndexOf('</ul>') && !src.includes('상표 안내'))
  console.log('OK AWS 아이콘 안내')
}

// ── 앱 정보의 줄 순서(소유자가 정함). 학습 알림은 알림을 지원하는 아이폰 앱에서만 맨 위에 나온다 ──
{
  const src = readFileSync(new URL('../src/components/AppInfo.tsx', import.meta.url), 'utf8')
  const rows = src.slice(src.indexOf('<div className="dt-rows">'), src.indexOf("{open === 'time'"))
  const order = ['<ReminderSettings', '<SoundSettings', '이용 방법', '문제 신고 및 피드백', '개인정보 처리방침', '버전'].map((x) => rows.indexOf(x))
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? -1)), '앱 정보의 순서가 다름')
  console.log('OK 앱 정보 순서')
}

const SECRET = 'ab'.repeat(32)
storage.set(DEVICE_KEY, SECRET)
const some = (n: number) => {
  let p = S.emptyProgress()
  for (let i = 0; i < n; i++) p = S.recordCompletion(p, 'flower', 3, false).next
  return S.exportJson(p)
}
const empty = S.exportJson({ ...S.emptyProgress(), attendance: ['2026-12-26'] }) // 빈 기록에 출석만 새로 찍힌 상태
I.setICloudAuto(true)
assert.equal(await I.icloudAutoSave(some(5)), 'saved', '첫 백업')
const good = cloud
assert.equal(await I.icloudAutoSave(empty), 'held')
assert.equal(await I.icloudAutoSave(some(2)), 'held')
assert.equal(cloud, good, '좋은 백업이 그대로 있음')
assert.ok(I.icloudHeld())
assert.equal(await I.icloudAutoSave(some(6)), 'saved', '기록이 늘면 다시 백업')
assert.ok(!I.icloudHeld())
cloudOk = false
assert.equal(await I.icloudAutoSave(some(7)), 'failed')
assert.ok(!sent.some((m) => m.op === 'icloud-save' && m.text === some(7)), '무엇이 있는지 모르면 쓰지 않음')
cloudOk = true
cloud = JSON.stringify({ version: 1, completions: [1, 2, 3], dailyGoal: 2 }) // 감싸지 않은 옛 백업 모양
assert.equal(await I.icloudAutoSave(empty), 'held')
console.log('OK 기록이 갑자기 비거나 줄면 iCloud의 백업을 덮지 않음')

I.allowLessBackup()
assert.equal(await I.icloudAutoSave(empty), 'saved')
assert.equal(cloud, empty)
cloud = good
assert.equal(await I.icloudAutoSave(empty), 'held', '허락은 한 번만')
assert.ok((await I.icloudSave(empty)).ok, '직접 누른 백업은 막지 않음')
assert.ok(!I.icloudHeld())
I.setICloudAuto(false)
I.allowLessBackup()
I.setICloudAuto(true)
cloud = good
assert.equal(await I.icloudAutoSave(empty), 'held', '자동 백업이 꺼져 있을 때의 초기화는 허락으로 남지 않음')
console.log('OK 직접 초기화하거나 불러온 기록만 한 번 덮음')

{
  // 이상한 기록이 든 백업을 불러오면 그 기록이 빠져 수가 줄어든다(backupCheck.ts). 직접 불러온 것이므로 한 번 올린다
  const b = JSON.parse(some(5)) as { progress: { completions: { stars: number }[] } }
  b.progress.completions[1].stars = 1000
  b.progress.completions[2].stars = 0
  cloud = JSON.stringify(b)
  const r = S.readBackup(cloud)
  assert.ok('p' in r && r.odd >= 2 && r.p.completions.length === 3)
  const cleaned = S.exportJson(r.p)
  assert.equal(await I.icloudAutoSave(cleaned), 'held', '불러오기를 거치지 않으면 덮지 않음')
  I.allowLessBackup()
  assert.ok(!I.icloudHeld(), '불러온 뒤에는 멈췄다는 안내가 바로 사라짐')
  cloudOk = false
  assert.equal(await I.icloudAutoSave(cleaned), 'failed')
  cloudOk = true
  assert.equal(await I.icloudAutoSave(cleaned), 'saved', '저장에 실패하면 허락이 남아 다음에 올라감')
  assert.equal(cloud, cleaned)
  assert.equal(await I.icloudAutoSave(some(2)), 'held', '그 뒤에 또 줄면 다시 막음')
  // 예전 기록을 저장하는 사이에 불러왔으면, 그 저장이 허락을 써 버리지 않는다
  const slow = I.icloudSave(some(5))
  I.allowLessBackup()
  await slow
  assert.equal(await I.icloudAutoSave(cleaned), 'saved')
  assert.equal(await I.icloudAutoSave(some(1)), 'held')
}
console.log('OK 이상한 기록이 빠져 줄어든 백업도 직접 불러왔을 때만 한 번 덮음')

assert.ok(!sent.some((m) => JSON.stringify(m).includes(SECRET)))
console.log('OK 기기 값은 백업에 들어가지 않음')
