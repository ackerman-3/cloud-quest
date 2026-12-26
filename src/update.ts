import { inBundledApp, KEY_PREFIX } from './env'
// 새 버전 확인 — 아이폰 홈 화면 앱은 내렸다 다시 열면 예전 화면을 그대로 이어서 보여 준다.
// 앱이 다시 보일 때 서버의 version.json을 확인해, 새 버전이 배포됐으면 알려 준다.

declare const __BUILD__: string
export const BUILD = __BUILD__
/** 이 화면을 만든 날(BUILD는 만든 시각) */
export const BUILT_AT = new Date(parseInt(BUILD, 36))

const TRIED_KEY = KEY_PREFIX + 'cloud-quest-update-tried'

/** 이전 버전이 이 앱에 설치한 메시지 알림 서비스 워커만 정리한다. */
export async function retireMessageWorker() {
  if (!('serviceWorker' in navigator)) return
  try {
    const scope = new URL('./', document.baseURI)
    const registration = await navigator.serviceWorker.getRegistration(scope.href)
    if (!registration || registration.scope !== scope.href) return
    const workerUrls = ['message-push-worker.js', 'push-worker.js'].map((f) => new URL(f, scope).href)
    const workers = [registration.active, registration.waiting, registration.installing].filter((worker) => worker !== null)
    if (!workers.length || !workers.every((worker) => workerUrls.includes(worker.scriptURL))) return
    try {
      const subscription = await registration.pushManager?.getSubscription()
      await subscription?.unsubscribe()
    } finally {
      await registration.unregister()
    }
  } catch {
    // 브라우저에서 이전 등록을 확인하지 못해도 앱은 계속 열린다.
  }
}

/** 서버에 새 버전이 있으면 그 버전 값을, 없거나 확인할 수 없으면 null */
export async function checkUpdate(): Promise<string | null> {
  if (inBundledApp()) return null // 담은 화면은 앱을 새로 올려야 바뀐다
  if (import.meta.env.DEV || !/^https?:$/.test(location.protocol)) return null
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!r.ok) return null
    const { v } = (await r.json()) as { v?: string }
    return v && v !== BUILD ? v : null
  } catch {
    return null
  }
}

/** 새 버전으로 새로고침. 주소에 버전을 붙여 캐시된 예전 페이지를 피하고, 같은 버전으로는 한 번만 시도한다 */
export function applyUpdate(v: string) {
  try {
    if (sessionStorage.getItem(TRIED_KEY) === v) return
    sessionStorage.setItem(TRIED_KEY, v)
  } catch {
    /* noop */
  }
  location.replace(`${location.pathname}?v=${v}`)
}
