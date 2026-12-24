import { useEffect, useRef, type ReactNode } from 'react'
import { useSheet } from './useSheet'

/** 아래에서 올라오는 창(기록 탭의 데이터·칭호). 머리글을 끌거나 바깥·Esc·닫기를 누르면 닫힌다. children은 닫기 함수를 받을 수 있다 */
export function Sheet({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode | ((close: () => void) => ReactNode) }) {
  const { back, sheet, close, grab } = useSheet(onClose)
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.body.style.overflow
    const from = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    body.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) close() // 확인 창이 떠 있으면 확인 창만 닫는다
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      from?.focus({ preventScroll: true })
    }
  }, [close])
  return (
    <div className="sheet-back" ref={back} onClick={close}>
      <div className="sheet" ref={sheet} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head" {...grab}>
          <b>{title}</b>
          <button type="button" className="ghost small" onClick={close}>
            닫기
          </button>
        </header>
        <div className="sheet-body rc-body" ref={body} tabIndex={-1}>
          {typeof children === 'function' ? children(close) : children}
        </div>
      </div>
    </div>
  )
}
