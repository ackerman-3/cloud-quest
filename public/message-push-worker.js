const MESSAGE_ID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

self.addEventListener('push', (event) => {
  let messageId
  try {
    messageId = event.data?.json()?.messageId
  } catch {
    return
  }
  if (typeof messageId !== 'string' || !MESSAGE_ID.test(messageId)) return
  event.waitUntil(self.registration.showNotification('Cloud Quest', {
    body: '새 메시지가 도착했어요.',
    icon: new URL('icon-192.png', self.registration.scope).href,
    tag: `cloud-quest-dm-${messageId}`,
    data: { messageId },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const messageId = event.notification.data?.messageId
  if (typeof messageId !== 'string' || !MESSAGE_ID.test(messageId)) return
  const url = new URL(self.registration.scope)
  url.searchParams.set('dm', messageId)
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = windows.find((client) => client.url === url.href)
    if (existing) await existing.focus()
    else await self.clients.openWindow(url.href)
  })())
})
