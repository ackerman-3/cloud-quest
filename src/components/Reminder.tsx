// 앱 정보의 "학습 알림"(아이폰 앱에서만): 접고 펼치는 줄, 켜고 끄는 스위치, 알림 시간 줄, 시간을 고르는 창의 내용
import { useEffect, useRef, useState } from 'react'
import { openReminderSettings, setReminderHour, turnReminder, useReminder } from '../reminder'
import { Icon } from './Kit'

const HOURS: [string, number[]][] = [
  ['아침', [6, 7, 8]],
  ['오전', [9, 10, 11]],
  ['낮', [12, 13, 14]],
  ['오후', [15, 16, 17]],
  ['저녁', [18, 19, 20]],
  ['밤', [21, 22, 23]],
]
const clock = (h: number) => `${h > 12 ? h - 12 : h}:00`
const hourName = (h: number) => `${HOURS.find(([, list]) => list.includes(h))?.[0]} ${clock(h)}`

/** "소리 설정"처럼 접혀 있다가 누르면 펼쳐진다. 접혀 있을 때만 알림 시간이나 "꺼짐"을 줄에 보여 준다 */
export function ReminderSettings({ onTime }: { onTime: () => void }) {
  const [open, setOpen] = useState(false)
  const { view, hour, busy, failed } = useReminder()
  const on = view === 'on'
  // 허용을 거절하면 누른 스위치가 "설정 열기"로 바뀐다. 초점이 사라지지 않게 그 버튼으로 옮긴다
  const tapped = useRef(false)
  const settings = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (view === 'blocked' && tapped.current) settings.current?.focus({ preventScroll: true })
    tapped.current = false
  }, [view])
  return (
    <div>
      <button type="button" className="g-row rm-head" aria-expanded={open} aria-controls="rm-panel" onClick={() => setOpen((v) => !v)}>
        <b className="g-row-text">학습 알림</b>
        {!open && <span className={`rm-state ${on ? 'on' : ''}`}>{on ? hourName(hour) : '꺼짐'}</span>}
        <Icon name="right" size={18} className="g-chev" />
      </button>
      <div id="rm-panel" className="rm-panel" role="group" aria-label="학습 알림" hidden={!open}>
        <div className="g-row">
          <span className="g-row-text">
            <b id="rm-title">알림 받기</b>
            {failed ? (
              <small className="rm-failed" role="alert">
                {view === 'blocked' ? '설정을 열지 못했어요. 다시 시도해 주세요' : '바꾸지 못했어요. 다시 시도해 주세요'}
              </small>
            ) : (
              <small id="rm-sub">{view === 'blocked' ? '기기 설정에서 알림이 꺼져 있어요' : '문제를 풀지 않은 날에만 하루 한 번'}</small>
            )}
          </span>
          {view === 'blocked' ? (
            <button type="button" ref={settings} className="ghost small" aria-describedby={failed ? undefined : 'rm-sub'} onClick={() => void openReminderSettings()}>
              설정 열기
            </button>
          ) : (
            <button type="button" className="rm-switch" role="switch" aria-checked={on} aria-busy={busy} aria-labelledby="rm-title" aria-describedby={failed ? undefined : 'rm-sub'} onClick={() => {
                tapped.current = true
                void turnReminder(!on)
              }}>
              <i />
            </button>
          )}
        </div>
        {on && (
          <button type="button" className="g-row" onClick={onTime}>
            <b className="g-row-text">알림 시간</b>
            <span className="rm-time">{hourName(hour)}</span>
            <Icon name="right" size={18} className="g-chev" />
          </button>
        )}
      </div>
    </div>
  )
}

/** 누르면 바로 정해지고 창이 닫힌다 */
export function ReminderHours({ close }: { close: () => void }) {
  const { hour } = useReminder()
  return (
    <div className="rm-hours">
      {HOURS.map(([label, list]) => (
        <div key={label} role="group" aria-label={label}>
          <span aria-hidden="true">{label}</span>
          {list.map((h) => (
            <button
              key={h}
              type="button"
              className={h === hour ? 'on' : ''}
              aria-label={hourName(h)}
              aria-pressed={h === hour}
              onClick={() => {
                if (h !== hour) void setReminderHour(h)
                close()
              }}
            >
              {clock(h)}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}
