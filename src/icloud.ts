// iCloud 백업 — Expo 아이폰 앱(cloud-quest-ios)이 iCloud에 파일을 저장·불러오는 기능을 웹 앱에서 쓰는 통로.
// 앱이 window.CQ_APP.icloud를 알려 줄 때만 쓸 수 있다(Safari·PC·예전 앱에서는 버튼을 숨긴다).
import { KEY_PREFIX, inExpoApp } from './env'

type Reply = { ok: boolean; at?: number | null; text?: string; error?: string; permission?: unknown }

/** 이 앱에서 iCloud 백업을 쓸 수 있는지 */
export const hasICloud = () => inExpoApp() && !!(globalThis as { CQ_APP?: { icloud?: boolean } }).CQ_APP?.icloud

let seq = 0
/** 앱에 일을 시키고 답을 기다린다. 학습 알림(reminder.ts)도 이 통로를 쓴다 */
export function callApp(op: string, data: object = {}, wait = 30000): Promise<Reply> {
  const id = ++seq
  return new Promise((resolve) => {
    const done = (r: Reply) => {
      window.removeEventListener('cq-native', on)
      clearTimeout(timer)
      resolve(r)
    }
    const on = (e: Event) => {
      const d = (e as CustomEvent<Reply & { id: number }>).detail
      if (d?.id === id) done(d)
    }
    // iCloud가 느릴 때를 생각해 넉넉히 기다린다
    const timer = setTimeout(() => done({ ok: false, error: 'timeout' }), wait)
    window.addEventListener('cq-native', on)
    ;(globalThis as { ReactNativeWebView?: { postMessage: (m: string) => void } }).ReactNativeWebView?.postMessage(
      JSON.stringify({ type: 'native', id, op, ...data }),
    )
  })
}

/** iCloud에 있는 백업의 저장 시각(없으면 at: null) */
export const icloudInfo = () => callApp('icloud-info')
export async function icloudSave(text: string) {
  const used = lessOk() // 저장하는 사이에 새로 받은 허락은 다음 백업에 쓰도록 남긴다
  const r = await callApp('icloud-save', { text })
  if (r.ok) {
    held = false
    try {
      if (used !== null && lessOk() === used) localStorage.removeItem(LESS_KEY)
    } catch {
      /* noop */
    }
  }
  return r
}
export const icloudLoad = () => callApp('icloud-load')

/** 실패 이유를 화면 문구로 */
export const icloudError = (r: Reply) =>
  r.error === 'unavailable'
    ? 'iCloud를 쓸 수 없어요. 아이폰 설정 → 내 이름 → iCloud에서 iCloud Drive를 켜 주세요.'
    : r.error === 'timeout'
      ? 'iCloud 응답이 늦어요. 잠시 뒤 다시 시도해 주세요.'
      : 'iCloud 백업을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.'

// 자동 백업 보호: 기록이 갑자기 비거나 줄면 iCloud의 더 많은 백업을 덮지 않는다.
// 사용자가 직접 초기화하거나 다른 기록을 불러왔을 때만 줄어든 기록도 올린다
const LESS_KEY = KEY_PREFIX + 'cloud-quest-icloud-less-ok-v1'
let held = false
/** 지금 기록이 iCloud 백업보다 적어서 자동 백업이 멈춰 있는지 */
export const icloudHeld = () => held
/** 초기화하거나 기록을 불러왔을 때: 다음 자동 백업은 줄어든 기록이어도 올린다 */
export function allowLessBackup() {
  held = false
  try {
    if (icloudAuto()) localStorage.setItem(LESS_KEY, String(Date.now()))
  } catch {
    /* 표시를 못 남기면 자동 백업이 멈출 뿐이다 */
  }
}
const lessOk = () => {
  try {
    return localStorage.getItem(LESS_KEY)
  } catch {
    return null
  }
}
/** 백업에 든 기록 수. 줄어드는 일이 없는 완료, 다시 하기, 출석만 센다 */
function amount(text: string) {
  try {
    const b = JSON.parse(text) as { progress?: Record<string, unknown> }
    const p = b.progress ?? (b as Record<string, unknown>)
    return ['completions', 'practices', 'attendance'].reduce((n, k) => n + (Array.isArray(p[k]) ? p[k].length : 0), 0)
  } catch {
    return 0
  }
}
export async function icloudAutoSave(text: string): Promise<'saved' | 'held' | 'failed'> {
  if (!lessOk()) {
    const old = await icloudLoad()
    if (!old.ok) return 'failed' // 무엇이 있는지 모르면 덮지 않는다
    held = !!old.text && amount(old.text) > amount(text)
    if (held) return 'held'
  }
  return (await icloudSave(text)).ok ? 'saved' : 'failed'
}

// 자동 백업 켜기/끄기 — 이 기기에만 저장한다(새 기기에서는 꺼진 채 시작해 iCloud 백업을 덮어쓰지 않음)
const AUTO_KEY = KEY_PREFIX + 'cloud-quest-icloud-auto-v1'
export const icloudAuto = () => {
  try {
    return localStorage.getItem(AUTO_KEY) === '1'
  } catch {
    return false
  }
}
export const setICloudAuto = (on: boolean) => {
  try {
    if (on) localStorage.setItem(AUTO_KEY, '1')
    else localStorage.removeItem(AUTO_KEY)
  } catch {
    /* 저장 공간을 못 쓰면 이번 실행 동안만 */
  }
}
