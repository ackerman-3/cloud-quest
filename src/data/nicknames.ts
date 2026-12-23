// 게시판 닉네임: 랜덤으로 뽑거나 직접 적는다. 같은 닉네임을 여럿이 쓸 수 있으므로 본인 확인에는 쓰지 않는다(boardDevice.ts의 비밀 값으로만 확인).
// 아래 규칙은 supabase/anon-board.sql의 anon_board_nickname_ok와 같아야 하고, 마지막 판정은 서버가 한다(scripts/test-board.ts가 비교).
export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 12
/** 완성된 한글·영문·숫자, 낱말 사이는 한 칸. 이모지·특수 문자·보이지 않는 문자는 여기서 모두 걸러진다 */
export const NICKNAME_SHAPE = /^[가-힣A-Za-z0-9]+( [가-힣A-Za-z0-9]+)*$/
/** 운영자로 오해할 수 있는 말. 띄어쓰기를 없애고 소문자로 바꾼 뒤, 들어 있기만 해도 막는다 */
export const NICKNAME_BLOCKED = ['운영자', '운영진', '운영팀', '관리자', '관리진', '관리팀', '공식', '어드민', '스택토리', 'admin', 'operator', 'official', 'stacktory']

export const ADJ = ['졸린', '용감한', '반짝이는', '느긋한', '부지런한', '수줍은', '배고픈', '신나는', '꼼꼼한', '말랑한', '씩씩한', '다정한', '야근하는', '출근한', '커피 든', '행복한', '든든한', '재빠른', '조용한', '엉뚱한']
export const NOUN = ['판다', '고양이', '펭귄', '햄스터', '여우', '코알라', '토끼', '곰돌이', '병아리', '개구리', '람다', '서브넷', '버킷', '라우터', '클라우드', '컨테이너', '캐시', '게이트웨이', '아키텍트', '구름']

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** 저장하거나 보낼 모양으로: 앞뒤 공백을 없애고, 나뉘어 들어온 한글 자모는 한 글자로 합친다 */
export const cleanNickname = (s: string) => s.normalize('NFC').trim()

/** 쓸 수 없는 이유. 쓸 수 있으면 null */
export function nicknameError(raw: string): string | null {
  const s = cleanNickname(raw)
  const length = [...s].length
  if (length < NICKNAME_MIN || length > NICKNAME_MAX) return `닉네임은 ${NICKNAME_MIN}~${NICKNAME_MAX}자로 적어 주세요.`
  if (/ {2}/.test(s)) return '띄어쓰기는 한 칸씩만 쓸 수 있어요.'
  if (!NICKNAME_SHAPE.test(s)) return '닉네임에는 한글, 영문, 숫자만 쓸 수 있어요.'
  const flat = s.replaceAll(' ', '').toLowerCase()
  if (NICKNAME_BLOCKED.some((w) => flat.includes(w))) return '운영자로 오해할 수 있는 말은 닉네임에 쓸 수 없어요.'
  return null
}
/** 서버와 같은 판정. 앞뒤 공백까지 정리된 닉네임만 통과한다 */
export const isNickname = (s: unknown): s is string => typeof s === 'string' && s === cleanNickname(s) && !nicknameError(s)

/** 12자 이하 랜덤 닉네임. avoid와 같은 값은 피한다 */
export function randomNickname(avoid?: string) {
  for (let i = 0; i < 30; i++) {
    const n = `${pick(ADJ)} ${pick(NOUN)}`
    if ([...n].length <= 12 && n !== avoid) return n
  }
  return `${pick(ADJ)} ${pick(NOUN.filter((x) => x.length <= 3))}`
}
