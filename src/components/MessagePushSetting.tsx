import { useEffect, useState } from 'react'
import { messagePushEnabled, updateMessagePush } from '../cloud'
import { currentPushSubscription, pushPublicKey, subscribeToMessagePush, supportsMessagePush } from '../messagePush'

export function MessagePushSetting() {
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const available = !!pushPublicKey && supportsMessagePush()

  useEffect(() => {
    if (!available) return
    let active = true
    async function load() {
      const subscription = await currentPushSubscription()
      const registered = !!subscription && await messagePushEnabled(subscription.endpoint)
      if (active) setEnabled(registered)
    }
    load().catch(() => { if (active) setStatus('알림 설정을 확인하지 못했어요.') })
    return () => { active = false }
  }, [available])

  async function toggle() {
    setBusy(true)
    setStatus('')
    try {
      if (!enabled && Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') {
        throw new Error('기기에서 알림을 허용해 주세요.')
      }
      const existing = await currentPushSubscription()
      if (enabled) {
        if (existing) {
          await updateMessagePush(existing.endpoint)
          await existing.unsubscribe().catch(() => false)
        }
        setEnabled(false)
        return
      }
      if (existing && await messagePushEnabled(existing.endpoint)) {
        setEnabled(true)
        return
      }
      if (existing) await existing.unsubscribe()
      const subscription = await subscribeToMessagePush()
      const keys = subscription.toJSON().keys
      try {
        if (!keys?.p256dh || !keys.auth) throw new Error('기기 알림 키를 확인하지 못했어요.')
        await updateMessagePush(subscription.endpoint, { p256dh: keys.p256dh, auth: keys.auth })
      } catch (error) {
        await subscription.unsubscribe().catch(() => false)
        throw error
      }
      setEnabled(true)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : '기기 알림 설정을 바꾸지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  if (!pushPublicKey) return null
  if (!available) return <small>아이폰에서는 홈 화면에 추가한 Cloud Quest 앱에서 알림을 켤 수 있어요.</small>
  return (
    <>
      <button className="ghost small" onClick={toggle} disabled={busy}>
        {enabled ? '이 기기 알림 끄기' : '이 기기 알림 켜기'}
      </button>
      {status && <p role="status">{status}</p>}
    </>
  )
}
