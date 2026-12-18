// iCloud 백업 — Expo 아이폰 앱(cloud-quest-ios)이 iCloud에 파일을 저장·불러오는 기능을 웹 앱에서 쓰는 통로.
// 앱이 window.CQ_APP.icloud를 알려 줄 때만 쓸 수 있다(Safari·PC·예전 앱에서는 버튼을 숨긴다).
import { KEY_PREFIX, inExpoApp } from './env'

type Reply = { ok: boolean; at?: number | null; text?: string; error?: string }

/** 이 앱에서 iCloud 백업을 쓸 수 있는지 */
export const hasICloud = () => inExpoApp() && !!(globalThis as { CQ_APP?: { icloud?: boolean } }).CQ_APP?.icloud

let seq = 0
function call(op: string, text?: string): Promise<Reply> {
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
    const timer = setTimeout(() => done({ ok: false, error: 'timeout' }), 30000)
    window.addEventListener('cq-native', on)
    ;(globalThis as { ReactNativeWebView?: { postMessage: (m: string) => void } }).ReactNativeWebView?.postMessage(
      JSON.stringify({ type: 'native', id, op, text }),
    )
  })
}

/** iCloud에 있는 백업의 저장 시각(없으면 at: null) */
export const icloudInfo = () => call('icloud-info')
export const icloudSave = (text: string) => call('icloud-save', text)
export const icloudLoad = () => call('icloud-load')

/** 실패 이유를 화면 문구로 */
export const icloudError = (r: Reply) =>
  r.error === 'unavailable'
    ? 'iCloud를 쓸 수 없어요. 아이폰 설정 → 내 이름 → iCloud에서 iCloud Drive를 켜 주세요.'
    : r.error === 'timeout'
      ? 'iCloud 응답이 늦어요. 잠시 뒤 다시 시도해 주세요.'
      : 'iCloud 백업을 처리하지 못했어요. 잠시 뒤 다시 시도해 주세요.'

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
