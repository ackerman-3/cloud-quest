// 소리 파일과 설정은 아이폰 앱이 관리한다. 웹에서는 화자와 화면만 보낸다.
type Channel = 'isBGMEnabled' | 'isVoiceEnabled' | 'isUISFXEnabled' | 'isSimSFXEnabled'
type ButtonEffect = 'tap' | 'tap-soft' | 'back' | 'hint'
type Effect = 'start' | 'correct' | 'wrong' | 'complete'
  | 'sim-start' | 'sim-hop' | 'sim-pass' | 'sim-block' | 'sim-allpass'
type AudioSettings = Record<Channel, boolean>
type Voice = 'teamlead' | 'colleague' | 'junior'
type Message =
  | { effect: Effect | ButtonEffect }
  | { haptic: true }
  | { track: 'home' | 'project' }
  | { voice: Voice | 'stop' }
  | { channel: Channel; enabled: boolean }

const app = globalThis as {
  CQ_APP?: { audio?: AudioSettings }
  ReactNativeWebView?: { postMessage: (m: string) => void }
}

export function audioSettings() {
  const settings = app.ReactNativeWebView && app.CQ_APP?.audio
  return typeof settings?.isBGMEnabled === 'boolean' ? settings : undefined
}

function send(message: Message) {
  if (audioSettings()) app.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'audio', ...message }))
}

export function setSound(channel: Channel, enabled: boolean) {
  const settings = audioSettings()
  if (!settings || settings[channel] === enabled) return
  send({ channel, enabled })
  settings[channel] = enabled
}

export function selectTrack(project: boolean) {
  send({ track: project ? 'project' : 'home' })
}

let effectCount = 0
export function playEffect(effect: Effect) {
  effectCount++
  // 전용 소리를 꺼도 그 자리에 일반 버튼음이 들어가지 않게 한다.
  if (!audioSettings()?.isSimSFXEnabled) return
  send({ effect })
}

function buttonSound(control: Element): ButtonEffect | undefined {
  // 스위치는 앱이 OFF → ON일 때만 직접 미리듣기를 재생한다.
  if (control.matches('.sound-switch')) return
  if (control.matches('.step-back,.d-back,[aria-label$="닫기"]')) return 'back'
  if (control.matches('.bottom-nav button,.opt,.talk,.o-bubble,[role="tab"]')) return 'tap-soft'
  const label = control.getAttribute('aria-label') || control.textContent?.trim() || ''
  if (/^(이전|뒤로|취소|닫기|돌아가기|나가기|저장하고 나가기)/.test(label)) return 'back'
  if (/^(힌트|정답 보기|정답·해설 보기|해설 보기)/.test(label)) return 'hint'
  return 'tap'
}

// 한 번의 실제 클릭만 감지한다. 드래그, 스크롤, 합성 클릭, 별도 효과음을 내는 동작은 제외.
export function listenForTaps() {
  if (!audioSettings()) return
  let down: PointerEvent | undefined
  const start = (e: PointerEvent) => { down = e.isPrimary ? e : undefined }
  const clear = () => { down = undefined }
  const move = (e: PointerEvent) => {
    if (down && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 10) clear()
  }
  const click = (e: MouseEvent) => {
    const tapped = down && e.isTrusted && e.detail > 0
    clear()
    if (!tapped || !(e.target instanceof Element)) return
    const control = e.target.closest('button,a[href],input,[role="button"],[role="switch"],.talk,.o-bubble')
    if (!control || control.matches(':disabled,[aria-disabled="true"]')) return
    const before = effectCount
    const sound = buttonSound(control)
    setTimeout(() => {
      if (before !== effectCount || document.hidden) return
      send({ haptic: true })
      if (sound && audioSettings()?.isUISFXEnabled) send({ effect: sound })
    }, 0)
  }
  document.addEventListener('pointerdown', start, true)
  document.addEventListener('pointermove', move, true)
  document.addEventListener('pointercancel', clear, true)
  document.addEventListener('click', click, true)
  return () => {
    document.removeEventListener('pointerdown', start, true)
    document.removeEventListener('pointermove', move, true)
    document.removeEventListener('pointercancel', clear, true)
    document.removeEventListener('click', click, true)
  }
}

// 플레이어가 신입이고, 선배와 동기는 같은 동료 소리를 쓴다. 고객과 내레이션은 무음.
export function speaker(who?: string): Voice | undefined {
  if (who === 'lead') return 'teamlead'
  if (who === 'me') return 'junior'
  if (who === 'senior' || who === 'peer') return 'colleague'
}

export function stopVoice() {
  send({ voice: 'stop' })
}

// 건너뛰기로 한꺼번에 표시할 때는 호출하지 않는다. 매 대사마다 새로 센다.
export function startVoice(who?: string) {
  const voice = speaker(who)
  let interval = 2
  let left = interval
  return (chunk: string) => {
    if (!voice || !audioSettings()?.isVoiceEnabled) return
    for (const c of chunk) {
      if (/[\p{L}\p{N}]/u.test(c) && --left === 0) {
        send({ voice })
        interval = interval === 2 ? 3 : 2
        left = interval
      }
    }
  }
}
