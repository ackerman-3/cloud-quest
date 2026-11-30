import { useEffect, useState } from 'react'
import { pushRegistered, removePushSubscription, savePushSubscription } from '../cloud'
import { currentPushSubscription, isIosBrowserTab, subscribePush, supportsPush } from '../messagePush'

/** 대화 목록 위 "이 기기 알림 켜기/끄기" */
export function MessagePushSetting() {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const supported = supportsPush()

  useEffect(() => {
    if (!supported) return
    let alive = true
    ;(async () => {
      const sub = await currentPushSubscription()
      const ok = !!sub && Notification.permission === 'granted' && (await pushRegistered(sub.endpoint))
      if (alive) setOn(ok)
    })().catch(() => undefined)
    return () => {
      alive = false
    }
  }, [supported])

  async function toggle() {
    setBusy(true)
    setMsg('')
    try {
      if (on) {
        const sub = await currentPushSubscription()
        if (sub) await Promise.allSettled([removePushSubscription(sub.endpoint), sub.unsubscribe()])
        setOn(false)
        setMsg('이 기기 알림을 껐어요.')
        return
      }
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
      if (perm !== 'granted') throw new Error('알림이 허용되지 않았어요. 아이폰 설정 → 알림 → Cloud Quest에서 켜 주세요.')
      const sub = await subscribePush()
      await savePushSubscription(sub)
      setOn(true)
      setMsg('이제 새 메시지가 오면 이 기기로 알려 드려요.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : '알림 설정을 바꾸지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  if (!supported) {
    return (
      <small className="dm-push-note">
        {isIosBrowserTab() ? '알림은 홈 화면에 추가한 앱에서 켤 수 있어요(iOS 16.4 이상).' : '이 브라우저는 알림을 지원하지 않아요.'}
      </small>
    )
  }
  return (
    <>
      <button className={on ? 'ghost small' : 'primary small'} onClick={toggle} disabled={busy}>
        {busy ? '설정 중…' : on ? '🔔 이 기기 알림 끄기' : '🔔 이 기기 알림 켜기'}
      </button>
      {msg && (
        <p className="dm-push-note" role="status">
          {msg}
        </p>
      )}
    </>
  )
}
