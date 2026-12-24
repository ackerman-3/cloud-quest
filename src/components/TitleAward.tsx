// 새 칭호를 받은 순간의 "칭호 획득!" 창. 언제 띄울지는 App.tsx와 titleAward.ts가 정한다.
import { useId, useLayoutEffect, useRef } from 'react'
import { GOLD } from '../data/rewards'
import { tierName, titleOf } from '../data/titles'
import { GUARD_MS, swallowClicks } from './dialogGuard'
import { TitleBadge } from './TitleBadge'
import '../confirm.css'
import '../records.css'

/** 한꺼번에 여러 개면 한 창에 모은다. 확인·바깥 누르기·Esc 모두 닫기만 한다 */
export function TitleAward({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const list = ids.flatMap((id) => titleOf(id) ?? [])
  const total = list.reduce((n, t) => n + t.gold, 0)
  const id = useId()
  const box = useRef<HTMLDialogElement>(null)
  const ok = useRef<HTMLButtonElement>(null)
  const openedAt = useRef(0)

  // showModal()이 뒤 화면을 막고, 닫을 때 초점을 원래 자리로 돌려준다
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.showModal()
    ok.current?.focus({ preventScroll: true })
    openedAt.current = performance.now()
    return () => el.close()
  }, [])

  const close = () => {
    if (performance.now() - openedAt.current < GUARD_MS) return
    swallowClicks()
    onClose()
  }
  const one = list.length === 1 ? list[0] : null
  return (
    <dialog
      ref={box}
      className="cf aw"
      aria-modal="true"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-d`}
      onMouseDown={(e) => {
        if (!(e.target as Element).closest('button')) e.preventDefault() // 어디를 눌러도 초점은 확인 버튼에 남는다
      }}
      onClick={(e) => {
        if (e.target === box.current) close()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Tab') e.preventDefault() // 누를 것이 확인 버튼 하나뿐이라 초점이 밖으로 나가지 않게 한다
      }}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (!box.current?.open) onClose()
      }}
    >
      <div className="cf-card aw-card">
        <h2 id={`${id}-t`}>{one ? '칭호 획득!' : `칭호 ${list.length}개 획득!`}</h2>
        <div id={`${id}-d`} className="aw-body">
          {one ? (
            <div className="aw-one">
              <TitleBadge t={one} got />
              <small className={`tl-tier t${one.tier}`}>{tierName(one)}</small>
              <h3>{one.name}</h3>
              <p>{one.how}</p>
            </div>
          ) : (
            <ul className="aw-list">
              {list.map((t) => (
                <li key={t.id}>
                  <TitleBadge t={t} got />
                  <span>
                    <small className={`tl-tier t${t.tier}`}>{tierName(t)}</small>
                    <b>{t.name}</b>
                    <small>{t.how}</small>
                  </span>
                  <em>
                    +{t.gold}
                    {GOLD}
                  </em>
                </li>
              ))}
            </ul>
          )}
          <p className="aw-gold">
            {!one && '모두 '}+{total}
            {GOLD}
          </p>
        </div>
        <button type="button" className="primary" ref={ok} onClick={close}>
          확인
        </button>
      </div>
    </dialog>
  )
}
