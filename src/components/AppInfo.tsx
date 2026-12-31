// 기록 탭 맨 아래 "앱 정보": 학습 알림(아이폰 앱에서만), 소리 설정, 이용 방법, 문제 신고 및 피드백, 개인정보 처리방침, 버전
import { Fragment, useState, type ReactNode } from 'react'
import { OWNER_BLANKS, PRIVACY_DATE, privacySections, type BlankId } from '../data/privacy'
import { LEVELS } from '../data/projects'
import { ATTEND_GOLD, GOLD, LEVEL_GOLD, STAR_BONUS } from '../data/rewards'
import { appVersion, inBundledApp, inExpoApp, IS_APP } from '../env'
import { hasICloud } from '../icloud'
import { audioSettings, setSound } from '../audio'
import { hasReminder } from '../reminder'
import { today } from '../store'
import { BUILT_AT } from '../update'
import { Icon, Row } from './Kit'
import { ReminderHours, ReminderSettings } from './Reminder'
import { Sheet } from './Sheet'
import '../records.css'
import '../board.css'

/** 앱에서는 앱이 알려 준 버전만 보여 준다(모르면 줄을 숨김). 웹에는 앱 버전이 없으므로 화면을 만든 날을 보여 준다 */
const version = () => (inExpoApp() || IS_APP ? appVersion() : today(BUILT_AT).replaceAll('-', '.'))

/** 이용 방법 맨 아래의 안내. 소유자가 정한 글이라 바꾸지 않는다 */
const AWS_NOTICE =
  'AWS 서비스 아이콘은 AWS 공식 Architecture Icons를 사용하며, 저작권과 상표권은 Amazon Web Services, Inc. 또는 그 계열사에 있습니다.'

const sounds = [
  ['isBGMEnabled', '배경음'],
  ['isVoiceEnabled', '대사'],
  ['isUISFXEnabled', '버튼 효과음'],
  ['isSimSFXEnabled', '시뮬레이션·결과음'],
] as const

function SoundSettings() {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState(() => {
    const settings = audioSettings()
    return settings && { ...settings }
  })
  if (!values) return null
  return (
    <div className="sound-settings">
      <button
        type="button"
        className="g-row sound-settings-head"
        aria-expanded={open}
        aria-controls="sound-settings-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="g-row-text"><b>소리 설정</b></span>
        <Icon name="right" size={18} className="g-chev" />
      </button>
      <div id="sound-settings-panel" className="sound-settings-panel" role="group" aria-label="소리 설정" hidden={!open}>
        {sounds.map(([channel, label]) => (
          <div key={channel} className="g-row">
            <b className="g-row-text" id={channel}>{label}</b>
            <button type="button" className="sound-switch" role="switch" aria-checked={values[channel]} aria-labelledby={channel}
              onClick={() => {
                const enabled = !values[channel]
                setSound(channel, enabled)
                setValues({ ...values, [channel]: enabled })
              }}>
              <i />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function AppInfo({ onBoard }: { onBoard: () => void }) {
  const [open, setOpen] = useState<'guide' | 'privacy' | 'time' | null>(null)
  const v = version()
  return (
    <>
      <section className="card data-card">
        <div className="card-head">
          <h2>앱 정보</h2>
        </div>
        <div className="dt-rows">
          {hasReminder() && <ReminderSettings onTime={() => setOpen('time')} />}
          <SoundSettings />
          <Row title="이용 방법" onClick={() => setOpen('guide')} />
          <Row id="ai-ask" title="문제 신고 및 피드백" onClick={onBoard} />
          <Row title="개인정보 처리방침" onClick={() => setOpen('privacy')} />
          {v && (
            <div className="g-row">
              <b className="g-row-text">버전</b>
              <span className="muted">{v}</span>
            </div>
          )}
        </div>
      </section>
      {open === 'time' && (
        <Sheet title="알림 시간" onClose={() => setOpen(null)}>
          {(close) => <ReminderHours close={close} />}
        </Sheet>
      )}
      {open === 'guide' && (
        <Sheet title="이용 방법" onClose={() => setOpen(null)}>
          <Guide />
        </Sheet>
      )}
      {open === 'privacy' && (
        <Sheet title="개인정보 처리방침" onClose={() => setOpen(null)}>
          <Privacy />
        </Sheet>
      )}
    </>
  )
}

/** 숫자는 실제 규칙에서 가져온다. 별 규칙(3개에서 시작, 시뮬레이션 4번)은 playFlow.ts starsOf */
function Guide() {
  const [easy, mid, hard] = LEVELS
  return (
    <div className="ai-doc">
      <h3>공부 순서</h3>
      <ol>
        <li>학습 탭에서 개념을 읽어요.</li>
        <li>프로젝트 탭에서 고객의 이야기를 듣고, 퀴즈를 풀고, 구성도를 설계해요.</li>
        <li>
          {easy.diff} {mid.need}개를 완료하면 {mid.diff}, {mid.diff} {hard.need}개를 완료하면 {hard.diff}이 열려요.
        </li>
        <li>완료한 프로젝트는 퀴즈나 구성도만 다시 풀 수 있어요.</li>
      </ol>
      <h3>별과 골드</h3>
      <ul>
        <li>별은 3개에서 시작해요. 해설이나 정답을 보면 1개, 시뮬레이션을 4번 이상 돌려도 1개 줄어요.</li>
        <li>
          완료하면 {LEVELS.map((l) => `${l.diff} ${LEVEL_GOLD[l.level]}${GOLD}`).join(', ')}를 받아요. 별 2개는 {STAR_BONUS}
          {GOLD}, 3개는 {STAR_BONUS * 2}
          {GOLD}를 더 받아요.
        </li>
        <li>다른 날 다시 완료하면 복습이라 기본 골드의 절반을 받아요. 같은 날에는 한 번만 받아요.</li>
        <li>
          매일 첫 출석에 {ATTEND_GOLD}
          {GOLD}, 새 칭호를 얻을 때도 골드를 받아요.
        </li>
      </ul>
      <h3>사무실</h3>
      <ul>
        <li>모은 골드로 가구와 선물을 사요.</li>
        <li>가구와 동료는 꾹 눌러서 옮겨요.</li>
        <li>동료와 이야기하고 선물을 주면 팀워크가 올라요.</li>
        <li>동료의 이름, 성격, 모습은 ‘동료 꾸미기’에서 바꿔요.</li>
      </ul>
      <h3>백업</h3>
      <ul>
        <li>기록은 이 기기에만 저장돼요. 앱을 지우거나 기기를 바꾸기 전에 백업해 주세요.</li>
        <li>기록 탭에서 ‘백업하기’로 저장하고, 새 기기에서 ‘불러오기’를 눌러요.</li>
        <li>보낸 문의와 답변은 백업되지 않아요. 기기를 바꾸거나 앱을 지우면 다시 볼 수 없어요.</li>
        {hasICloud() && <li>‘iCloud 백업’에서 자동 백업을 켤 수 있어요.</li>}
      </ul>
      <div className="ai-note">
        <h3>AWS 아이콘 안내</h3>
        <p>{AWS_NOTICE}</p>
      </div>
    </div>
  )
}

/** {이름} 자리에 소유자가 정한 값을 넣는다. 꼭 필요한 값이 비어 있으면 비어 있다고 보여 준다(나머지는 privacySections가 줄째 뺀다) */
const fill = (text: string): ReactNode =>
  text.split(/(\{\w+\})/).map((part, i) => {
    const blank = part.startsWith('{') ? OWNER_BLANKS[part.slice(1, -1) as BlankId] : undefined
    if (!blank) return <Fragment key={i}>{part}</Fragment>
    return blank.value.trim() ? <Fragment key={i}>{blank.value}</Fragment> : <em key={i} className="ai-blank">정하는 중</em>
  })

function Privacy() {
  return (
    <div className="ai-doc">
      {privacySections(inBundledApp() ? 'app' : 'web').map((s) => (
        <section key={s.title}>
          <h3>{s.title}</h3>
          {s.text?.map((t) => <p key={t}>{t}</p>)}
          {s.pairs && (
            <table>
              <thead>
                <tr>
                  <th scope="col">수집하는 정보</th>
                  <th scope="col">이용 목적</th>
                </tr>
              </thead>
              <tbody>
                {s.pairs.map(([name, detail, why]) => (
                  <tr key={name}>
                    <th scope="row">
                      {name}
                      <small>{detail}</small>
                    </th>
                    <td>{why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {!!s.list?.length && (
            <dl>
              {s.list.map(([k, t]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{fill(t)}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      ))}
      <p className="ai-date">{fill(PRIVACY_DATE)}</p>
    </div>
  )
}
