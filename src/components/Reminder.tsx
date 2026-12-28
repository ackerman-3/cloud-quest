// 앱 정보의 "학습 알림"(아이폰 앱에서만): 켜고 끄는 줄, 알림 시간 줄, 시간을 고르는 창의 내용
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

export function ReminderRows({ onTime }: { onTime: () => void }) {
  const { view, hour, busy, failed } = useReminder()
  return (
    <>
      <div className="g-row">
        <span className="g-row-text">
          <b id="rm-title">학습 알림</b>
          {failed ? (
            <small className="rm-failed" role="alert">
              바꾸지 못했어요. 다시 시도해 주세요
            </small>
          ) : (
            <small>{view === 'blocked' ? '기기 설정에서 알림이 꺼져 있어요' : '문제를 풀지 않은 날에만 하루 한 번'}</small>
          )}
        </span>
        {view === 'blocked' ? (
          <button type="button" className="ghost small" onClick={() => void openReminderSettings()}>
            설정 열기
          </button>
        ) : (
          <button type="button" className="rm-switch" role="switch" aria-checked={view === 'on'} aria-busy={busy} aria-labelledby="rm-title" onClick={() => void turnReminder(view !== 'on')}>
            <i />
          </button>
        )}
      </div>
      {view === 'on' && (
        <button type="button" className="g-row" onClick={onTime}>
          <b className="g-row-text">알림 시간</b>
          <span className="rm-time">{hourName(hour)}</span>
          <Icon name="right" size={18} className="g-chev" />
        </button>
      )}
    </>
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
