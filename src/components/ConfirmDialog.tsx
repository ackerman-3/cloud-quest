import { useId, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import '../confirm.css'

/** 창이 뜨자마자 들어온 누르기(버튼을 두 번 누른 경우)는 이 시간 동안 무시한다 */
const GUARD_MS = 350

/**
 * 앱 안에서 그리는 확인 창(2026-12-23). 브라우저 기본 confirm() 대신 쓴다.
 * 보여 줄 때만 렌더한다: {asking && <ConfirmDialog ... />}
 * - children: 덧붙일 설명(없어도 된다).
 * - stay: 안전한 쪽. 처음 초점이 가고, 바깥 누르기·Esc도 이쪽과 같다.
 * - leave: 되돌릴 수 없는 쪽.
 * <dialog>의 showModal()이 뒤 화면을 누르지 못하게 막고, 닫을 때 초점을 원래 자리로 돌려준다.
 */
export function ConfirmDialog({ title, children, stay, leave, onStay, onLeave }: { title: string; children?: ReactNode; stay: string; leave: string; onStay: () => void; onLeave: () => void }) {
  const id = useId()
  const box = useRef<HTMLDialogElement>(null)
  const safe = useRef<HTMLButtonElement>(null)
  const openedAt = useRef(0)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.showModal()
    safe.current?.focus()
    openedAt.current = performance.now()
    return () => el.close()
  }, [])

  const tooSoon = () => performance.now() - openedAt.current < GUARD_MS
  const onBackdrop = (e: ReactMouseEvent) => {
    if (e.target === box.current && !tooSoon()) onStay()
  }
  // Tab이 창 밖(브라우저 주소창 등)으로 나가지 않고 버튼 사이에서만 돈다
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key !== 'Tab') return
    const buttons = [...e.currentTarget.querySelectorAll('button')]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    e.preventDefault()
    buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus()
  }

  return (
    <dialog
      ref={box}
      className="cf"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${id}-t`}
      aria-describedby={children ? `${id}-d` : undefined}
      onMouseDown={(e) => {
        if (!(e.target as Element).closest('button')) e.preventDefault() // 글자나 바깥을 눌러도 초점은 버튼에 남는다
      }}
      onClick={onBackdrop}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault() // Esc: 닫는 일은 onStay를 받은 화면이 한다
        onStay()
      }}
      onClose={() => {
        if (!box.current?.open) onStay() // 브라우저가 직접 닫은 경우에도 화면 상태를 맞춘다
      }}
    >
      <div className="cf-card">
        <h2 id={`${id}-t`}>{title}</h2>
        {children && <p id={`${id}-d`}>{children}</p>}
        <div className="o-btns cf-btns">
          <button className="ghost" onClick={() => !tooSoon() && onLeave()}>
            {leave}
          </button>
          <button className="primary" ref={safe} onClick={onStay}>
            {stay}
          </button>
        </div>
      </div>
    </dialog>
  )
}
