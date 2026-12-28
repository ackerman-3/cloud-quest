// 앱 안의 개인정보 처리방침(인터넷 없이 보임). 화면은 components/AppInfo.tsx.
// 코드가 다루는 정보가 바뀌면 이 글도 함께 고친다.

/** 소유자가 정할 빈칸은 여기 한 곳뿐이다. 값을 따옴표 안에 적으면 화면에 들어간다. 모르는 값을 지어내지 않는다.
 * must: 비어 있으면 "정하는 중"으로 보이고 실제 앱 배포가 멈춘다(scripts/check-privacy.ts).
 * later: 비어 있으면 그 줄이 화면에 나오지 않고, 검사는 App Store 심사 전 할 일로 알리기만 한다. 값을 적으면 다시 보인다. */
export const OWNER_BLANKS = {
  effectiveDate: { label: '시행일', value: '2026년 12월 27일', need: 'must' },
  operator: { label: '운영자 이름', value: '', need: 'later' },
  officer: { label: '개인정보 보호책임자', value: '', need: 'later' },
  email: { label: '연락받을 이메일', value: 'support.heliumhouse@gmail.com', need: 'later' },
}
export type BlankId = keyof typeof OWNER_BLANKS
export type Blanks = Record<BlankId, { label: string; value: string; need: string }>
export const openBlanks = (need: 'must' | 'later', blanks: Blanks = OWNER_BLANKS) =>
  Object.values(blanks).filter((b) => b.need === need && !b.value.trim()).map((b) => b.label)

/** 글 속의 {이름}은 위 빈칸이 들어갈 자리. 제목의 번호는 화면에서 붙인다. pairs는 두 칸 표(정보, 자세한 내용, 이용 목적), list는 한 줄에 하나씩 앞의 굵은 말과 설명 */
export interface PrivacySection { title: string; text?: string[]; pairs?: [string, string, string][]; list?: [string, string][] }

/** 기본 글은 화면을 담은 아이폰 앱 기준이다. 웹 주소로 열었을 때와 사실이 다른 문장에만 'web'(웹에서만)이나 'app'(앱에서만)을 붙인다 */
type Only = 'web' | 'app'
interface PrivacySource { title: string; text?: (string | [string, Only])[]; pairs?: [string, string, string][]; list?: [string, string][] }

// 짧게 쓴다(2026-12-26, 소유자 요청): 무엇을, 왜, 어떻게 다루는지만 적고 하지 않는 일은 되도록 적지 않는다.
// 문체: 처리방침만 격식 있는 '합니다'체로 쓴다. 앱의 다른 화면은 해요체 그대로다.
// 업데이트 확인 정보와 Expo 글은 소유자가 정한 것(2026-12-27, OTA)이고 웹과 앱에 똑같이 보인다.
export const PRIVACY: PrivacySource[] = [
  {
    title: '수집하는 정보와 이용 목적',
    text: ['문의를 보내거나 앱이 업데이트를 확인할 때 다음 정보를 수집합니다.'],
    pairs: [
      ['문의 내용', '분류, 제목, 내용, 선택한 문제, 보낸 시각', '문의 확인 및 답변'],
      ['기기 구분 값', '앱이 만든 임의의 값을 알아볼 수 없게 변환한 값', '문의를 보낸 기기에 답변 표시'],
      ['전송 및 차단 기록', '기기 구분 값, 전송 종류, 시각', '과도한 전송 및 부적절한 이용 방지'],
      ['업데이트 확인 정보', '무작위 설치 값, 앱과 업데이트 버전, 오류 내용', '앱 업데이트 제공 및 오류 확인'],
    ],
  },
  {
    title: '보관 기간',
    list: [
      ['문의 내용, 기기 구분 값, 답변', '이용자 또는 운영자가 문의를 삭제할 때까지'],
      ['전송 기록', '이틀이 지난 후 새로운 문의가 접수될 때 삭제'],
      ['차단 기록', '차단을 해제할 때까지'],
      ['업데이트 확인 정보', 'Expo의 보관 정책에 따름'],
    ],
  },
  {
    // 출처(2026-12-26에 읽음): supabase.com/legal/customer-resources/data-processing-addendum 6.1, 하위 처리업체 목록(2026-10-12), docs.github.com의 개인정보 보호정책과 GitHub Pages 안내.
    // 괄호 안은 회사의 나라다. 접속 기록을 실제로 처리하는 나라를 확인한 것은 아니므로 "미국, 싱가포르에서 처리"라고 적지 않는다
    title: '보관 장소와 외부 서비스',
    text: [
      '문의로 수집한 정보는 대한민국 서울에 있는 Supabase 서버에 저장합니다. IP 주소 등의 접속 기록은 Supabase와 협력 업체(미국, 싱가포르 등)가 국외에서도 처리할 수 있습니다.',
      '앱 업데이트는 미국 업체인 Expo의 서비스를 이용하며, 업데이트 확인 정보와 IP 주소가 Expo에 전달됩니다.',
      ['웹 버전에 접속하면 화면을 제공하는 GitHub(미국)이 보안을 위하여 IP 주소를 기록합니다.', 'web'],
    ],
  },
  {
    // 앱의 iCloud 백업에는 기기 구분 값이 없다. 아이폰 자체를 백업할 때는 앱 안의 기록 사본에 든 값이 함께 들어갈 수 있다. Apple의 국외 저장은 apple.com/legal/privacy/kr
    title: '학습 기록',
    text: [
      '학습 기록과 꾸미기 정보는 이용자의 기기에 저장하며 운영자에게 전송하지 않습니다. iCloud 백업을 사용하는 경우 Apple의 국외 서버에 저장될 수 있습니다.',
      ['아이폰의 기기 백업에는 기기 구분 값도 포함될 수 있습니다.', 'app'],
      '광고와 추적 도구는 사용하지 않습니다.',
    ],
  },
  {
    title: '열람, 삭제 및 문의',
    text: ['보낸 문의는 문의를 보낸 기기의 기록 탭 ‘문제 신고 및 피드백’에서 확인하고 삭제할 수 있습니다. 개인정보에 관한 문의도 같은 메뉴에서 접수합니다.'],
    list: [
      ['운영자', '{operator}'],
      ['개인정보 보호책임자', '{officer}'],
      ['이메일', '{email}'],
    ],
  },
]
/** 맨 아래에 번호 없이 한 줄로 보인다 */
export const PRIVACY_DATE = '시행일: {effectiveDate}'

/** 화면에 보일 글(where: 화면을 담은 앱이면 'app', 웹 주소로 열었으면 'web'). 다른 쪽에만 맞는 문장과 아직 정하지 않은 값이 든 줄은 빼고 차례대로 번호를 붙인다 */
export function privacySections(where: Only, blanks: Blanks = OWNER_BLANKS): PrivacySection[] {
  const shown = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].every(([, id]) => blanks[id as BlankId].value.trim())
  return PRIVACY.map((s, i) => ({
    title: `${i + 1}. ${s.title}`,
    text: s.text?.filter((t) => typeof t === 'string' || t[1] === where).map((t) => (typeof t === 'string' ? t : t[0])),
    pairs: s.pairs,
    list: s.list?.filter(([, t]) => shown(t)),
  }))
}
