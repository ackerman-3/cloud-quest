const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
export const pushPublicKey = import.meta.env?.VITE_MESSAGE_PUSH_PUBLIC_KEY?.trim() ?? ''

export function supportsMessagePush() {
  return window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

const scope = () => new URL('./', document.baseURI)

export async function currentPushSubscription() {
  if (!supportsMessagePush()) return null
  const registration = await navigator.serviceWorker.getRegistration(scope().href)
  return registration?.pushManager.getSubscription() ?? null
}

export async function subscribeToMessagePush() {
  if (Notification.permission !== 'granted') throw new Error('기기에서 알림을 허용해 주세요.')
  const base = scope()
  await navigator.serviceWorker.register(new URL('message-push-worker.js', base), { scope: base.href })
  const registration = await navigator.serviceWorker.ready
  const key = atob(pushPublicKey.replace(/-/g, '+').replace(/_/g, '/'))
  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: Uint8Array.from(key, (character) => character.charCodeAt(0)),
  })
}

export function messageNotificationId(url: string) {
  const id = new URL(url).searchParams.get('dm')
  return id && UUID.test(id) ? id : undefined
}
