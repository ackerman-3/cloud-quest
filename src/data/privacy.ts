// 앱 안의 개인정보 처리방침(인터넷 없이 보임). 화면은 components/AppInfo.tsx.
// 코드가 다루는 정보가 바뀌면 이 글도 함께 고친다.

/** 소유자가 정할 빈칸은 여기 한 곳뿐이다. 값을 따옴표 안에 적으면 화면에 들어간다. 모르는 값을 지어내지 않는다.
 * must: 비어 있으면 "정하는 중"으로 보이고 실제 앱 배포가 멈춘다(scripts/check-privacy.ts).
 * later: 비어 있으면 그 줄이 화면에 나오지 않고, 검사는 App Store 심사 전 할 일로 알리기만 한다. 값을 적으면 다시 보인다. */
export const OWNER_BLANKS = {
  effectiveDate: { label: '시행일', value: '2026년 12월 26일', need: 'must' },
  operator: { label: '운영자 이름', value: '', need: 'later' },
  officer: { label: '개인정보 보호책임자', value: '', need: 'later' },
  email: { label: '연락받을 이메일', value: '', need: 'later' },
}
export type BlankId = keyof typeof OWNER_BLANKS
export type Blanks = Record<BlankId, { label: string; value: string; need: string }>
export const openBlanks = (need: 'must' | 'later', blanks: Blanks = OWNER_BLANKS) =>
  Object.values(blanks).filter((b) => b.need === need && !b.value.trim()).map((b) => b.label)

/** 글 속의 {이름}은 위 빈칸이 들어갈 자리. 제목의 번호는 화면에서 붙인다. list는 한 줄에 하나씩, 앞의 굵은 말과 설명 */
export interface PrivacySection { title: string; text?: string[]; list?: [string, string][] }

/** 기본 글은 화면을 담은 아이폰 앱 기준이다. 웹 주소로 열었을 때와 사실이 다른 줄에만 'web'(웹에서만)이나 'app'(앱에서만)을 붙인다 */
type Only = 'web' | 'app'
interface PrivacySource { title: string; text?: (string | [string, Only])[]; list?: [string, string, Only?][] }

// 문체: 처리방침만 격식 있는 '합니다'체로 쓴다(2026-12-26, 소유자 요청). 앱의 다른 화면은 해요체 그대로다.
export const PRIVACY: PrivacySource[] = [
  {
    title: '수집하는 개인정보의 항목',
    text: ['본 앱은 회원 가입 절차가 없으며 이름, 이메일, 전화번호, 위치 정보를 요구하지 않습니다. 이용자가 문의를 보내는 경우에만 다음 정보를 서버에 저장합니다.'],
    list: [
      ['문의 내용', '분류, 제목, 내용, 선택한 문제, 보낸 시각'],
      ['기기 구분 값', '앱이 생성한 무작위 값을 원래 값을 알 수 없도록 변환한 값(해시)'],
      ['전송 횟수 기록', '문의를 보낸 기기의 구분 값(해시), 전송 종류(새 문의, 이어서 쓴 글), 보낸 시각'],
      ['차단 기록', '운영자가 차단한 기기의 구분 값(해시), 차단 시각'],
    ],
  },
  {
    title: '개인정보의 처리 목적',
    list: [
      ['문의 내용', '문의에 대한 답변 및 문의 관리'],
      ['기기 구분 값', '문의를 보낸 기기에만 해당 내용 표시'],
      ['전송 횟수 기록', '단시간의 과도한 전송 방지'],
      ['차단 기록', '차단된 기기의 재전송 방지'],
    ],
  },
  {
    title: '문의 내용의 열람 범위',
    text: ['문의 내용은 문의를 보낸 기기와 운영자만 열람할 수 있습니다. 입력한 내용은 그대로 저장되므로 이름, 연락처 등의 개인정보는 입력하지 않으시기 바랍니다.'],
  },
  {
    title: '기기에만 저장하는 정보',
    text: [
      '학습 기록, 앱을 처음 사용한 날, 골드, 칭호, 사무실 및 동료 꾸미기 정보는 이용자의 기기에 저장하며 운영자의 서버로 전송하지 않습니다.',
      '백업 파일에는 위 정보가 포함되며, 파일은 이용자가 선택한 위치에 저장됩니다. 기기 구분 값과 문의 내용은 백업 파일에 포함되지 않습니다.',
      ['본 앱은 기록의 유실을 방지하기 위하여 앱 내부에 사본을 별도로 보관합니다. 이 사본에는 기기 구분 값이 포함되며, 아이폰의 기기 백업에 포함될 수 있습니다.', 'app'],
      'iCloud 백업을 사용하는 경우 백업 내용은 이용자의 iCloud에 저장되며 운영자는 이를 열람할 수 없습니다.',
    ],
  },
  {
    title: '개인정보의 보유 및 이용 기간',
    list: [
      ['문의 내용 및 답변', '이용자 또는 운영자가 삭제할 때까지'],
      ['차단 기록', '차단을 해제할 때까지. 문의 내용을 삭제하더라도 유지됩니다.'],
      ['전송 횟수 기록', '이틀이 지난 후 새로운 문의가 접수될 때 삭제'],
      ['외부 업체의 접속 기록', '각 업체의 정책에 따름'],
    ],
  },
  {
    title: '개인정보의 처리 위탁 및 외부 서비스',
    text: ['본 앱은 이용자가 문의 기능을 이용할 때 서버에 연결합니다. 외부 서비스를 이용하는 과정에서 다음 업체가 IP 주소 등의 접속 기록을 처리할 수 있습니다.'],
    list: [
      ['Supabase', '문의 내용 저장. 1번의 정보와 접속 기록을 처리합니다.'],
      ['GitHub', '웹 버전의 화면 제공. 접속 기록을 처리합니다.', 'web'],
      ['Apple', '이용자가 iCloud 백업을 사용하는 경우 백업 내용 저장'],
    ],
  },
  {
    // 출처(2026-12-26에 읽음): supabase.com/legal/customer-resources/data-processing-addendum 6.1, 하위 처리업체 목록(2026-10-12), docs.github.com의 개인정보 보호정책과 GitHub Pages 안내, apple.com/legal/privacy/kr
    title: '개인정보의 국외 처리',
    text: ['1번의 정보는 대한민국 서울에 위치한 서버에 저장합니다. 다만 다음 정보는 국외에서 처리될 수 있습니다.'],
    list: [
      ['Supabase', '접속 기록 등의 시스템 기록. 서울 이외의 지역에서도 처리될 수 있습니다. Supabase 및 협력 업체는 미국, 싱가포르, 헝가리 회사입니다.'],
      ['GitHub', '웹 버전 접속 시의 IP 주소. 보안을 위하여 기록되며, 미국을 비롯하여 GitHub 및 협력 업체가 있는 국가에서 처리될 수 있습니다.', 'web'],
      ['Apple', 'iCloud 백업 사용 시의 백업 내용. 미국을 비롯한 국외 서버에 저장될 수 있습니다.'],
    ],
  },
  {
    title: '광고 및 추적',
    text: ['본 앱은 광고 및 이용 분석 도구를 사용하지 않으며, 다른 앱이나 웹사이트에 걸친 추적을 하지 않습니다. 이용자의 정보를 판매하지 않습니다.'],
  },
  {
    title: '정보주체의 권리와 행사 방법',
    text: [
      '이용자는 문의를 보낸 기기의 ‘문제 신고 및 피드백’에서 문의 내용을 직접 열람하고 삭제할 수 있습니다. 내용을 정정하려면 삭제한 후 다시 보내야 합니다.',
      '앱 삭제 또는 기기 변경으로 표시되지 않는 문의는 제목과 보낸 날짜를 기재하여 같은 메뉴에서 삭제를 요청할 수 있습니다. 로그인 기능이 없으므로 이 두 가지 정보로 본인이 보낸 문의인지 확인합니다.',
      '기기에 저장된 기록은 기록 탭의 ‘기록 초기화’로 삭제할 수 있습니다. 앱을 처음 사용한 날은 초기화 후에도 유지되며, 앱을 삭제하면 함께 삭제됩니다.',
    ],
  },
  {
    title: '개인정보의 안전성 확보 조치',
    text: ['통신 구간을 암호화(HTTPS)하며, 서버에는 기기 구분 값의 원래 값 대신 해시만 저장합니다. 문의 내용을 열람할 수 있는 대상은 서버에서 제한합니다.'],
  },
  {
    title: '개인정보 관련 문의',
    text: ['개인정보 처리에 관한 문의는 기록 탭의 ‘문제 신고 및 피드백’에서 접수합니다. 답변도 같은 메뉴에서 확인할 수 있습니다.'],
    list: [
      ['운영자', '{operator}'],
      ['개인정보 보호책임자', '{officer}'],
      ['이메일', '{email}'],
    ],
  },
  { title: '시행일', text: ['{effectiveDate}'] },
]

/** 화면에 보일 글(where: 화면을 담은 앱이면 'app', 웹 주소로 열었으면 'web'). 다른 쪽에만 맞는 줄과 아직 정하지 않은 later 값이 든 줄은 빼고, 남은 항목에 차례대로 번호를 붙인다 */
export function privacySections(where: Only, blanks: Blanks = OWNER_BLANKS): PrivacySection[] {
  const here = (only?: Only) => !only || only === where
  const shown = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].every(([, id]) => blanks[id as BlankId].need === 'must' || blanks[id as BlankId].value.trim())
  return PRIVACY.map((s) => ({
    title: s.title,
    text: s.text?.map((t) => (typeof t === 'string' ? ([t] as [string, Only?]) : t)).filter(([t, only]) => here(only) && shown(t)).map(([t]) => t),
    list: s.list?.filter(([, t, only]) => here(only) && shown(t)).map(([k, t]): [string, string] => [k, t]),
  }))
    .filter((s) => s.text?.length || s.list?.length)
    .map((s, i) => ({ ...s, title: `${i + 1}. ${s.title}` }))
}
