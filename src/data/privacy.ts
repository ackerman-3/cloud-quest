// 앱 안의 개인정보 처리방침(인터넷 없이 보임). 화면은 components/AppInfo.tsx.
// 코드가 다루는 정보가 바뀌면 이 글도 함께 고친다.

/** 소유자가 정할 빈칸은 여기 한 곳뿐이다. 값을 따옴표 안에 적으면 화면에 들어간다. 모르는 값을 지어내지 않는다.
 * must: 비어 있으면 "정하는 중"으로 보이고 실제 앱 배포가 멈춘다(scripts/check-privacy.ts).
 * later: 비어 있으면 그 줄이 화면에 나오지 않고, 검사는 App Store 심사 전 할 일로 알리기만 한다. 값을 적으면 다시 보인다. */
export const OWNER_BLANKS = {
  effectiveDate: { label: '시행일', value: '', need: 'must' },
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

export const PRIVACY: PrivacySection[] = [
  {
    title: '서버에 저장하는 정보',
    text: ['회원 가입이 없고 이름, 이메일, 전화번호, 위치를 묻지 않아요. 문의를 보낼 때만 아래 정보를 서버에 저장해요.'],
    list: [
      ['보낸 내용', '분류, 제목, 내용, 고른 문제, 보낸 시각. 답변과 문의 관리에 써요.'],
      ['기기 구분 값', '앱이 만든 무작위 값을 원래 값을 알 수 없게 바꾼 것(해시). 보낸 기기에만 내용을 보여 주고 한꺼번에 많이 보내는 것을 막는 데 써요.'],
      ['차단 기록', '운영자가 차단한 기기의 구분 값(해시)과 차단한 시각. 차단된 기기가 다시 보내지 못하게 하는 데 써요.'],
    ],
  },
  {
    title: '보낸 내용을 볼 수 있는 사람',
    text: ['보낸 기기와 운영자만 볼 수 있어요. 적은 내용은 그대로 저장되니 이름이나 연락처 같은 개인정보는 쓰지 마세요.'],
  },
  {
    title: '예전 버전에서 저장한 정보',
    text: ['예전 게시판에 쓴 글, 답글, 닉네임, 신고 기록과 예전에 가입한 계정의 아이디, 프로필(닉네임, 상태메시지 등), 학습 기록, 1:1 메시지, 메시지 알림을 받던 기기 정보가 서버에 남아 있을 수 있어요. 예전 게시판 글은 이제 다른 사용자에게 보이지 않아요. 예전 계정의 삭제를 원하면 ‘문제 신고 및 피드백’에 그 아이디를 적어 보내 주세요.'],
  },
  {
    title: '기기에만 저장하는 정보',
    text: [
      '학습 기록, 앱을 처음 쓴 날, 골드, 칭호, 사무실과 동료 꾸미기는 이 기기에 저장하고 운영자 서버로 보내지 않아요.',
      '백업 파일에는 이 기록과 처음 쓴 날이 들어가고, 사용자가 고른 곳에 저장돼요. 기기 구분 값과 보낸 내용은 들어가지 않아요.',
      '아이폰 앱은 기록이 사라지지 않게 사본을 앱 안에 따로 둬요. 이 사본에는 기기 구분 값도 있고, 아이폰의 기기 백업에 포함될 수 있어요. iCloud 백업을 쓰면 백업 내용이 사용자의 iCloud에 저장되고 운영자는 볼 수 없어요.',
    ],
  },
  {
    title: '광고와 추적',
    text: ['광고와 이용 분석 도구가 없고, 다른 앱이나 웹사이트에 걸친 추적을 하지 않아요. 정보를 판매하지 않아요.'],
  },
  {
    title: '이용하는 외부 서비스',
    text: ['앱을 열면 공지를 받으려고 서버에 연결해요. 이때 아래 업체가 IP 주소 같은 접속 기록을 처리할 수 있어요.'],
    list: [
      ['Supabase', '문의와 공지 저장. 1번과 3번의 정보와 접속 기록을 처리해요.'],
      ['GitHub', '웹 버전의 화면 전달. 접속 기록을 처리해요. 아이폰 앱은 화면이 앱 안에 있어요.'],
      ['Apple', '사용자가 쓰는 경우 iCloud 백업 저장.'],
    ],
  },
  {
    // 출처(2026-12-26에 읽음): supabase.com/legal/customer-resources/data-processing-addendum 6.1, 하위 처리업체 목록(2026-10-12), docs.github.com의 개인정보 보호정책과 GitHub Pages 안내, apple.com/legal/privacy/kr
    title: '서버 지역과 국외 처리',
    text: ['문의와 공지, 3번의 정보는 대한민국 서울에 있는 서버에 저장해요. 다만 아래 정보는 해외에서 처리될 수 있어요.'],
    list: [
      ['Supabase', '접속 기록 같은 시스템 기록. 서울이 아닌 곳에서도 처리될 수 있어요. Supabase와 협력 업체는 미국, 싱가포르, 헝가리 회사예요.'],
      ['GitHub', '웹 버전을 열 때의 IP 주소. 보안을 위해 기록하고, 미국을 비롯해 GitHub와 협력 업체가 있는 나라에서 처리될 수 있어요.'],
      ['Apple', 'iCloud 백업을 쓸 때의 백업 내용. 미국을 비롯한 해외 서버에 저장될 수 있어요.'],
    ],
  },
  {
    title: '보관 기간과 삭제',
    list: [
      ['보낸 내용과 답변', '사용자나 운영자가 삭제할 때까지'],
      ['차단 기록', '차단을 풀 때까지. 보낸 내용을 지워도 남아요.'],
      ['보낸 횟수 기록', '이틀이 지난 뒤 새 문의가 들어올 때 삭제'],
      ['외부 업체의 접속 기록', '각 업체의 정책에 따름'],
    ],
  },
  {
    title: '이용자의 권리',
    text: [
      '보낸 내용은 보낸 기기의 ‘문제 신고 및 피드백’에서 바로 보고 삭제할 수 있어요. 고치려면 삭제하고 다시 보내 주세요.',
      '앱을 지웠거나 기기를 바꿔 보이지 않는 내용은 제목과 보낸 날짜를 적어 같은 곳에서 삭제를 요청해 주세요. 로그인이 없어서 이 두 가지로 본인이 보낸 것인지 확인해요.',
      '기기에 있는 기록은 기록 탭의 ‘기록 초기화’로 지울 수 있어요. 처음 쓴 날은 초기화해도 남고 앱을 지우면 함께 지워져요.',
    ],
  },
  { title: '안전 조치', text: ['통신은 암호화하고(HTTPS), 서버에는 기기 구분 값의 원래 값 대신 해시만 저장해요. 보낸 내용을 볼 수 있는 사람은 서버에서 제한해요.'] },
  {
    title: '연락 방법',
    text: ['개인정보에 대해 궁금한 점은 기록 탭의 ‘문제 신고 및 피드백’으로 보내 주세요. 답변도 같은 곳에서 볼 수 있어요.'],
    list: [
      ['운영자', '{operator}'],
      ['개인정보 보호책임자', '{officer}'],
      ['이메일', '{email}'],
    ],
  },
  { title: '방침이 바뀔 때', text: ['시행하기 전에 앱의 공지로 알려요.', '시행일: {effectiveDate}'] },
]

/** 화면에 보일 글. 아직 정하지 않은 later 값이 든 줄은 빼고, 남은 항목에 차례대로 번호를 붙인다 */
export function privacySections(blanks: Blanks = OWNER_BLANKS): PrivacySection[] {
  const shown = (t: string) => [...t.matchAll(/\{(\w+)\}/g)].every(([, id]) => blanks[id as BlankId].need === 'must' || blanks[id as BlankId].value.trim())
  return PRIVACY.map((s) => ({ ...s, text: s.text?.filter(shown), list: s.list?.filter(([, t]) => shown(t)) }))
    .filter((s) => s.text?.length || s.list?.length)
    .map((s, i) => ({ ...s, title: `${i + 1}. ${s.title}` }))
}
