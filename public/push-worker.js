// 클라우드 퀘스트 메시지 알림 서비스 워커. 알림을 띄우고, 누르면 앱의 대화 목록을 연다.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = {}
  }
  const title = typeof data.title === 'string' && data.title ? data.title : 'Cloud Quest'
  const body = typeof data.body === 'string' && data.body ? data.body : '새 메시지가 도착했어요.'
  // 아이폰은 푸시를 받으면 반드시 알림을 띄워야 구독이 유지된다
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: new URL('icon-192.png', self.registration.scope).href,
      badge: new URL('icon-192.png', self.registration.scope).href,
      tag: 'cloud-quest-dm',
      renotify: true,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(self.registration.scope)
  url.searchParams.set('dm', 'inbox')
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((c) => c.url.startsWith(self.registration.scope))
      if (open) {
        await open.focus()
        open.postMessage({ type: 'open-dm' })
      } else {
        await self.clients.openWindow(url.href)
      }
    })(),
  )
})
