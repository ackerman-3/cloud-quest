import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 폰트(둘 다 OFL, 화면에 나온 글자 조각만 불러옴): 본문 Pretendard, 제목·숫자·버튼 Wanted Sans
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import 'wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.css'
import './kit.css'
import './index.css'
import './feel.css'
import './screens.css'
import './tablet.css'
import App from './App.tsx'
import { installDemoServer } from './demoServer'
import { watchInputMode } from './inputMode'
import { forgetOldLogin } from './oldAccount'

// 예전 버전의 로그인 흔적만 지운다. 학습 기록은 그대로 둔다
forgetOldLogin()

// 미리보기 빌드에서만: 가짜 서버로 문의 체험
if (import.meta.env.VITE_DEMO_SERVER === '1') installDemoServer()

watchInputMode()

// 아이폰 Safari는 터치 리스너가 있어야 누르는 순간 :active(눌림 표시)를 보여 준다
document.addEventListener('touchstart', () => {}, { passive: true })

// 화면 전체 확대·축소 막기: 아이폰·아이패드 Safari는 viewport의 확대 금지를 따르지 않아 두 손가락 동작을 여기서도 막는다
// (사무실 확대는 useZoom이 touch 이벤트로 따로 하므로 그대로 된다. 맥·PC의 확대는 막지 않는다)
if (navigator.maxTouchPoints > 0) {
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
