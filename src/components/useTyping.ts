import { useLayoutEffect, useRef } from 'react'
import { startVoice, stopVoice } from '../audio'

// 실제로 한 묶음씩 표시하는 타이머에서만 소리를 낸다. 이전 대사 보기, 즉시 완성, 재렌더는 무음이다.
export function useTyping(who: string | undefined, text: string, line: unknown, shown: number, setShown: (n: number) => void, ms: number) {
  const tick = useRef<ReturnType<typeof startVoice> | null>(null)
  useLayoutEffect(() => {
    tick.current = startVoice(who)
    return () => {
      tick.current = null
      if (who) stopVoice()
    }
  }, [who, text, line])

  useLayoutEffect(() => {
    if (shown >= text.length) return
    const timer = window.setTimeout(() => {
      const next = Math.min(text.length, shown + 2)
      if (!document.hidden) tick.current?.(text.slice(shown, next))
      setShown(next)
    }, ms)
    return () => clearTimeout(timer)
  }, [shown, text, line, ms, setShown])

  return () => {
    tick.current = null
    stopVoice()
    setShown(text.length)
  }
}
