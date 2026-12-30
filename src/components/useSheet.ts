import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'

/**
 * 아래에서 나오는 창(시트)의 닫기 움직임과 "끌어서 닫기"(2026-12-19).
 * - close(): 나온 곳(아래)으로 내려가며 닫힌 뒤 onClose를 부른다.
 * - grab: 손잡이(시트 머리글 등)에 붙이면 손가락을 1:1로 따라 내려가고,
 *   놓을 때의 속도로 멈출 자리를 예측해 닫을지·제자리로 돌아갈지 정한다(Apple 방식).
 *   위로 끌면 고무줄처럼 점점 덜 따라온다.
 * back: 어두운 배경(.sheet-back 또는 .o-dim), sheet: 움직일 창.
 */
export function useSheet(onClose: () => void, onClosing?: () => void) {
  const backEl = useRef<HTMLDivElement | null>(null)
  const sheetEl = useRef<HTMLDivElement | null>(null)
  const latest = useRef(onClose)
  const closing = useRef(false)
  const timer = useRef(0)
  const drag = useRef<{ id: number; y0: number; on: boolean; off: number; hist: { y: number; t: number }[] } | null>(null)
  const droppedAt = useRef(0)
  const lastSheet = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    latest.current = onClose
  }, [onClose])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // 같은 화면에서 시트를 다시 열면(새 요소) 닫는 중 표시를 풀어 준다
  const back = useCallback((el: HTMLDivElement | null) => {
    backEl.current = el
  }, [])
  const sheet = useCallback((el: HTMLDivElement | null) => {
    // 렌더할 때마다 null→요소로 다시 불리므로, 정말 새 요소일 때만 닫는 중 표시를 푼다
    if (el && el !== lastSheet.current) {
      closing.current = false
      lastSheet.current = el
    }
    sheetEl.current = el
  }, [])

  const finish = useCallback((ms: number) => {
    timer.current = window.setTimeout(() => latest.current(), ms)
  }, [])

  const close = useCallback(() => {
    if (closing.current) return
    drag.current = null
    closing.current = true
    onClosing?.()
    const s = sheetEl.current
    if (!s || reducedMotion()) return latest.current()
    // .sheet-back 안의 .sheet는 배경에 붙인 클래스로, .o-sheet는 자기 클래스로 내려간다
    backEl.current?.classList.add('feel-closing')
    if (!backEl.current?.contains(s)) s.classList.add('feel-closing')
    finish(230)
  }, [finish, onClosing])

  const onPointerDown = (e: ReactPointerEvent) => {
    if (closing.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    drag.current = { id: e.pointerId, y0: e.clientY, on: false, off: 0, hist: [{ y: e.clientY, t: e.timeStamp }] }
  }
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current
    const s = sheetEl.current
    if (!d || d.id !== e.pointerId || !s) return
    const dy = e.clientY - d.y0
    if (!d.on) {
      if (Math.abs(dy) < 6) return // 살짝 흔들린 것은 누르기로 본다
      d.on = true
      ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
      s.classList.add('feel-dragging')
      s.style.animation = 'none' // 놓은 뒤 여는 애니메이션이 처음부터 다시 돌지 않게
    }
    const h = s.offsetHeight || 1
    d.off = dy >= 0 ? dy : rubberband(dy, h)
    s.style.transform = `translateY(${d.off}px)`
    if (backEl.current) backEl.current.style.opacity = String(1 - Math.max(0, d.off) / h)
    d.hist.push({ y: e.clientY, t: e.timeStamp })
    if (d.hist.length > 6) d.hist.shift()
  }
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current
    const s = sheetEl.current
    drag.current = null
    if (!d || d.id !== e.pointerId || !d.on || !s) return
    droppedAt.current = Date.now()
    const first = d.hist[0]
    const last = d.hist[d.hist.length - 1]
    const v = last.t > first.t ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0 // px/s
    const h = s.offsetHeight || 1
    // 놓은 자리가 아니라, 지금 속도로 계속 갔을 때 멈출 자리로 판단한다
    const projected = d.off + project(v)
    s.classList.remove('feel-dragging')
    const ease = 'cubic-bezier(0.32, 0.72, 0, 1)'
    if (projected > h * 0.45 && d.off > 0) {
      closing.current = true
      onClosing?.()
      const rest = Math.max(0.12, Math.min(0.3, (h - d.off) / Math.max(Math.abs(v), 900)))
      s.style.transition = `transform ${rest}s ${ease}`
      s.style.transform = `translateY(${h}px)`
      if (backEl.current) {
        backEl.current.style.transition = `opacity ${rest}s linear`
        backEl.current.style.opacity = '0'
      }
      finish(rest * 1000)
    } else {
      s.style.transition = `transform 0.4s ${ease}`
      s.style.transform = ''
      if (backEl.current) {
        backEl.current.style.transition = 'opacity 0.4s ease-out'
        backEl.current.style.opacity = ''
      }
    }
  }
  // 끌고 난 직후의 클릭(손잡이 버튼 등)은 무시
  const onClickCapture = (e: React.MouseEvent) => {
    if (Date.now() - droppedAt.current < 350) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return {
    back,
    sheet,
    close,
    grab: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd, onClickCapture },
  }
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Apple 예시 코드의 감속 예측(빠르게 던지면 멀리 간다). 시트는 조금 빨리 멈추는 0.99 */
function project(v: number, rate = 0.99) {
  return ((v / 1000) * rate) / (1 - rate)
}

/** 끝을 넘어 끌수록 덜 따라오는 고무줄 효과 */
function rubberband(over: number, dim: number, c = 0.55) {
  return -((Math.abs(over) * dim * c) / (dim + c * Math.abs(over)))
}
