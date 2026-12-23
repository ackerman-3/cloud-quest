import { useId, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import '../confirm.css'

/** 창이 뜨자마자·닫히자마자 들어온 누르기(버튼을 두 번 누른 경우)는 이 시간 동안 무시한다 */
const GUARD_MS = 350

/** 답한 버튼을 두 번 눌렀을 때 두 번째 누르기가 창 아래에 있던 버튼을 누르지 않게 한다 */
function swallowClicks() {
  const stop = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
  }
  window.addEventListener('click', stop, true)
  window.setTimeout(() => window.removeEventListener('click', stop, true), GUARD_MS)
}

/**
 * 앱 안에서 그리는 확인 창(2026-12-23). 브라우저 기본 confirm() 대신 쓴다.
 * 보여 줄 때만 렌더한다: {asking && <ConfirmDialog ... />}
 * - children: 덧붙일 설명(없어도 된다).
 * - stay: 안전한 쪽. 처음 초점이 가고, 바깥 누르기·Esc도 이쪽과 같다.
 * - leave: 물어본 일을 실행하는 쪽. 창 하나에서 한 번만 실행된다.
 * - also: 실행할 일이 두 가지일 때 두 번째 실행 버튼. 있으면 안전한 버튼은 아랫줄 전체 폭이 된다.
 * confirm()과 달리 답이 나중에 오므로, 대상(지울 글 등)은 창을 띄울 때 상태에 담아 두고 onLeave에서 그것을 쓴다.
 * <dialog>의 showModal()이 뒤 화면을 누르지 못하게 막고, 닫을 때 초점을 원래 자리로 돌려준다.
 */
export function ConfirmDialog({ title, children, stay, leave, also, onStay, onLeave }: { title: string; children?: ReactNode; stay: string; leave: string; also?: { label: string; onRun: () => void }; onStay: () => void; onLeave: () => void }) {
  const id = useId()
  const box = useRef<HTMLDialogElement>(null)
  const safe = useRef<HTMLButtonElement>(null)
  const openedAt = useRef(0)
  const left = useRef(false)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.showModal()
    safe.current?.focus()
    openedAt.current = performance.now()
    return () => el.close()
  }, [])

  const tooSoon = () => performance.now() - openedAt.current < GUARD_MS
  const run = (action: () => void) => {
    if (tooSoon() || left.current) return
    left.current = true
    swallowClicks()
    action()
  }
  const onSafe = () => {
    swallowClicks()
    onStay()
  }
  const onBackdrop = (e: ReactMouseEvent) => {
    if (e.target === box.current && !tooSoon()) onSafe()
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
          <button className="ghost" onClick={() => run(onLeave)}>
            {leave}
          </button>
          {also && (
            <button className="ghost" onClick={() => run(also.onRun)}>
              {also.label}
            </button>
          )}
          <button className="primary" ref={safe} onClick={onSafe}>
            {stay}
          </button>
        </div>
      </div>
    </dialog>
  )
}
