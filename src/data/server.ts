// 서버(Supabase) 연결 정보 — 설정 방법은 SERVER-SETUP.md
// 익명 게시판과 공지사항이 쓴다. 두 값이 비어 있으면 게시판은 "준비 중"으로 보이고 공지 버튼은 숨는다. 학습 기록은 서버에 보내지 않는다.
// Publishable 키(sb_publishable_…, 예전 이름 anon 키)는 앱에 넣어 공개해도 되는 키다.
// 자료 보호는 supabase/anon-board.sql·notices.sql의 권한 설정이 맡는다. secret/service_role 키는 절대 넣지 않는다.
const SUPABASE_URL = 'https://rryifvfwrrxzohawlrrc.supabase.co'
const SUPABASE_KEY = 'sb_publishable_3nNmx3pgqou1kotddVvdNA_LLjbe4BH'

/** 미리보기 빌드(VITE_DEMO_SERVER=1)는 브라우저 안의 가짜 서버(demoServer.ts)를 쓴다 */
const demo = import.meta.env?.VITE_DEMO_SERVER === '1'
export const API_URL = demo ? 'https://demo.supabase.invalid' : SUPABASE_URL
export const API_KEY = demo ? 'sb_publishable_demo' : SUPABASE_KEY
export const serverEnabled = Boolean(API_URL && API_KEY)
