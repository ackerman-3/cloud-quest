import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 폰트(둘 다 OFL, 화면에 나온 글자 조각만 불러옴): 본문 Pretendard, 제목·숫자·버튼 Wanted Sans
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import 'wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.css'
import './index.css'
import './feel.css'
import './screens.css'
import App from './App.tsx'
import { installDemoServer } from './demoServer'

// 미리보기 빌드에서만: 가짜 서버로 계정 기능 체험
if (import.meta.env.VITE_DEMO_SERVER === '1') installDemoServer()

// 아이폰 Safari는 터치 리스너가 있어야 누르는 순간 :active(눌림 표시)를 보여 준다
document.addEventListener('touchstart', () => {}, { passive: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
