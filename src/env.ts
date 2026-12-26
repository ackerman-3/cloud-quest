// 테스트 페이지 구분 — 저장소 이름이 '-test'로 끝나는 GitHub Pages 주소(예: /cloud-quest-test/)에서 열리면 테스트 모드.
// GitHub Pages는 같은 계정의 저장소끼리 저장 공간(localStorage)을 공유하므로,
// 테스트 모드에서는 모든 저장 키 앞에 'test:'를 붙여 실제 앱 기록과 섞이지 않게 한다.
export const IS_TEST = typeof location !== 'undefined' && /-test\//.test(location.pathname)
export const KEY_PREFIX = IS_TEST ? 'test:' : ''

/** App Store·TestFlight용 아이폰 앱(Capacitor) 안에서 열렸는지. 웹사이트와 저장 공간이 따로다 */
export const IS_APP = typeof location !== 'undefined' && location.protocol === 'capacitor:'

/** Expo 아이폰 앱(cloud-quest-ios)이 웹 앱을 열었을 때만 있는 연결 통로 */
const expoApp = () => (globalThis as { ReactNativeWebView?: { postMessage: (m: string) => void } }).ReactNativeWebView

export const inExpoApp = () => !!expoApp()

/** 화면을 앱 안에 담은 아이폰 앱인지. 이때는 웹의 새 버전으로 옮겨 가지 않는다 */
export const inBundledApp = () => inExpoApp() && !!(globalThis as { CQ_APP?: { bundled?: boolean } }).CQ_APP?.bundled

/** 아이폰 앱이 알려 준 앱 버전(app.json의 version). 알려 주지 않는 앱이면 null */
export function appVersion(): string | null {
  const v = inExpoApp() ? (globalThis as { CQ_APP?: { version?: unknown } }).CQ_APP?.version : null
  return typeof v === 'string' && /^\d+(\.\d+){0,3}$/.test(v) ? v : null
}

/** 사용자가 기록을 초기화했다고 앱에 알린다. 앱은 그 전의 기록 사본을 되살리지 않는다 */
export function noteReset() {
  if (inBundledApp()) expoApp()!.postMessage(JSON.stringify({ type: 'reset' }))
}

/** Expo 앱에 백업 파일을 넘겨 공유 창을 연다. 창이 닫히면 성공 여부를 돌려준다 */
export function shareBackupInApp(name: string, text: string): Promise<boolean> {
  return new Promise((resolve) => {
    window.addEventListener('cq-backup', (e) => resolve((e as CustomEvent<boolean>).detail === true), { once: true })
    expoApp()!.postMessage(JSON.stringify({ type: 'backup', name, text }))
  })
}
