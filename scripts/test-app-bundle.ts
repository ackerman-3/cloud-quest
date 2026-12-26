// 화면을 앱 안에 담은 아이폰 앱: 자동 새로고침 끄기, 초기화 알림, iCloud 자동 백업 보호
import assert from 'node:assert/strict'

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
const { noteReset } = await import('../src/env')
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

assert.ok(!sent.some((m) => JSON.stringify(m).includes(SECRET)))
console.log('OK 기기 값은 백업에 들어가지 않음')
