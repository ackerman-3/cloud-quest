// 운영자 전용 페이지(admin.html). 사용자 앱과 따로 묶이고, 앱에서는 이 페이지로 가는 링크가 없다.
// 주소가 알려져도 괜찮다: 모든 자료는 서버가 요청마다 관리자인지 확인한 뒤에만 준다.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import 'wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.css'
import '../kit.css'
import '../index.css'
import '../feel.css'
import '../screens.css'
import '../board.css'
import './admin.css'
import { installDemoServer } from '../demoServer'
import { watchInputMode } from '../inputMode'
import { AdminApp } from './AdminApp'

if (import.meta.env.VITE_DEMO_SERVER === '1') installDemoServer()

watchInputMode()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminApp />
  </StrictMode>,
)
