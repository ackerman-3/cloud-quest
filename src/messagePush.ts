// 1:1 메시지 푸시 알림(기기 구독). 서버 쪽은 supabase/functions/message-push, supabase/message-push.sql
// VAPID 공개 키는 공개해도 되는 값이라 코드에 둔다(비공개 키는 Supabase Secrets에만 있음).
export const PUSH_PUBLIC_KEY = 'BPmcgGYh_X4zHl8q0wmQXrKEnz2OPWWzLzzWPsZuP1DK1s3qbw1ZNclh5KqevRi4E5j92rEBkydY0KrRJvsNvj8'
const WORKER = 'push-worker.js'

export function supportsPush() {
  return typeof window !== 'undefined' && window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

/** 아이폰 Safari 탭(홈 화면 앱이 아님)인지 */
export function isIosBrowserTab() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  return ios && !standalone
}

const scope = () => new URL('./', document.baseURI)

export async function currentPushSubscription() {
  if (!supportsPush()) return null
  const reg = await navigator.serviceWorker.getRegistration(scope().href)
  return (await reg?.pushManager.getSubscription()) ?? null
}

function keyBytes(text: string) {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

/** 서비스 워커를 등록하고 이 기기를 구독한다. 예전 키로 구독돼 있으면 새로 구독한다 */
export async function subscribePush() {
  const base = scope()
  await navigator.serviceWorker.register(new URL(WORKER, base), { scope: base.href })
  const reg = await navigator.serviceWorker.ready
  const key = keyBytes(PUSH_PUBLIC_KEY)
  const old = await reg.pushManager.getSubscription()
  if (old) {
    const oldKey = old.options?.applicationServerKey ? new Uint8Array(old.options.applicationServerKey) : null
    const same = !!oldKey && oldKey.length === key.length && oldKey.every((b, i) => b === key[i])
    if (same) return old
    await old.unsubscribe().catch(() => false)
  }
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
}

/** 알림을 눌러 열렸는지(주소에 ?dm=…) */
export function openedFromPush() {
  try {
    return new URL(window.location.href).searchParams.has('dm')
  } catch {
    return false
  }
}

export function clearPushParam() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('dm')) return
  url.searchParams.delete('dm')
  window.history.replaceState(window.history.state, '', url)
}
