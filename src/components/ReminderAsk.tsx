// 첫 프로젝트를 끝내고 홈에 왔을 때 한 번만 올라오는 "학습 알림을 켤까요?" 창(아이폰 앱에서만). 언제 띄울지는 App.tsx와 reminder.ts가 정한다.
// 아이폰의 허용 창은 "알림 받기"를 눌렀을 때만 뜬다. 바깥 누르기, 끌어내리기, Esc는 "나중에"와 같다.
import { useEffect, useRef, useState } from 'react'
import { forgetFailure, HOURS, openReminderSettings, solvedToday, turnReminder, useReminder } from '../reminder'
import { ReminderHours } from './Reminder'
import { useSheet } from './useSheet'
import '../records.css'

const NB = '\u00a0' // "저녁 8시"가 두 줄로 나뉘지 않게
const clock = (h: number) => `${HOURS.find(([, list]) => list.includes(h))?.[0]}${NB}${h > 12 ? h - 12 : h}시`
/** 올라오는 동안 앞 화면에서 누르던 손가락이 창을 닫지 않게 */
const GUARD_MS = 400

export function ReminderAsk({ onClose }: { onClose: (later: boolean) => void }) {
  const { view, hour, busy, failed } = useReminder()
  const at = view === 'on' ? 'on' : view === 'blocked' ? 'denied' : 'ask'
  const [time, setTime] = useState(false) // 시간을 고르는 중
  const later = useRef(true)
  const opened = useRef(0)
  const title = useRef<HTMLHeadingElement>(null)
  const { back, sheet, close, grab } = useSheet(() => {
    forgetFailure()
    onClose(later.current)
  })
  useEffect(() => {
    opened.current = performance.now()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => void (document.body.style.overflow = prev)
  }, [])
  // 내용이 바뀌면 제목으로 초점을 옮겨 화면 낭독기가 새 내용을 읽게 한다
  useEffect(() => {
    later.current = at === 'ask'
    title.current?.focus({ preventScroll: true })
  }, [at, time])

  /** 허용 창에 답하기 전에는 닫지 않는다 */
  const leave = () => {
    if (!busy && performance.now() - opened.current >= GUARD_MS) close()
  }
  const [head, lines] = {
    ask: ['학습 알림을 켤까요?', [`문제를 풀지 않은 날에만 ${clock(hour)}에 한${NB}번 보내요.`, '시간은 기록 탭의 앱 정보에서 바꿀 수 있어요.']],
    on: ['학습 알림을 켰어요', [`${solvedToday() ? '내일부터 ' : ''}문제를 풀지 않은 날 ${clock(hour)}에 보내요.`]],
    denied: ['알림이 꺼져 있어요', ['기기 설정에서 허용하면 켜져요.']],
  }[at] as [string, string[]]
  return (
    <div className="sheet-back" ref={back} onClick={leave} onKeyDown={(e) => e.key === 'Escape' && leave()}>
      <div className="sheet rm-ask" ref={sheet} role="dialog" aria-modal="true" aria-labelledby="rm-ask-t" onClick={(e) => e.stopPropagation()}>
        <div className="rm-ask-words" {...(busy ? {} : grab)}>
          <h2 id="rm-ask-t" ref={title} tabIndex={-1}>
            {time ? '알림 시간' : head}
          </h2>
          {!time && lines.map((t) => <p key={t}>{t}</p>)}
          {!time && failed && (
            <p className="rm-failed" role="alert">
              {at === 'denied' ? '설정을 열지 못했어요. 다시 시도해 주세요' : '바꾸지 못했어요. 다시 시도해 주세요'}
            </p>
          )}
        </div>
        {time ? (
          <ReminderHours close={() => setTime(false)} />
        ) : (
          <div className="rm-ask-btns" aria-busy={busy}>
            {at === 'ask' ? (
              <>
                <button type="button" className="ghost" disabled={busy} onClick={leave}>
                  나중에
                </button>
                <button type="button" className="primary" disabled={busy} onClick={() => void turnReminder(true)}>
                  알림 받기
                </button>
              </>
            ) : (
              <>
                <button type="button" className="ghost" onClick={() => (at === 'on' ? setTime(true) : void openReminderSettings())}>
                  {at === 'on' ? '시간 바꾸기' : '설정 열기'}
                </button>
                <button type="button" className="primary" onClick={leave}>
                  확인
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
