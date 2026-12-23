// 예전 버전의 로그인 흔적 정리(2026-12-23에 로그인을 없앰).
// 학습 기록(cloud-quest-progress-v1)·이어하기(cloud-quest-session-v1)·다른 계정의 보관 기록(cloud-quest-progress-other-account)은 읽지도 바꾸지도 않는다.
// 운영자 페이지의 로그인(cloud-quest-admin-auth)도 건드리지 않는다. 그래서 앞 글자로 찾지 않고 지울 이름을 정확히 적는다.
import { KEY_PREFIX } from './env'

const OLD_KEYS = ['cloud-quest-auth', 'cloud-quest-auth-user', 'cloud-quest-auth-code-verifier', 'cloud-quest-account-v1']

export function forgetOldLogin() {
  for (const k of OLD_KEYS) {
    try {
      localStorage.removeItem(KEY_PREFIX + k)
    } catch {
      /* 저장 공간을 못 쓰면 지울 것도 없다 */
    }
  }
}
