# 서버(Supabase) 설정 안내

> **2026-12-23부터** 앱에는 로그인·랭킹·기록 동기화가 없습니다. 서버는 **운영자 문의**에만 쓰고, 학습 기록은 각자 기기에만 저장됩니다.
> 이미 서버를 쓰고 있다면 바로 아래 "익명 게시판"만 하면 됩니다. 1~7단계는 처음부터 새로 만들 때와 운영자 계정을 만들 때 보는 예전 안내입니다.

## 할 일: 예전 자료 (2026-12-26)
- [x] **예전 자료를 지우기 전에는 이 처리방침을 실제 앱에 올리지 않기.** 끝났습니다. 2026-12-26에 소유자 승인으로 예전 로그인 기능을 닫고 예전 자료를 지웠습니다. 새 처리방침(AI-GUIDE.md 52절)을 실제 앱에 올리는 데 남은 막힘은 **시행일**뿐입니다. 올리는 날짜를 적고, 올리기는 소유자가 따로 승인합니다.

## 예전 자료 지우기 (2026-12-26 실행함)
**되돌릴 수 없습니다.** 되돌리는 SQL도 만들 수 없습니다. 2026-12-26에 소유자 승인으로 실제 서버에서 실행했습니다. 아래 순서는 그때의 안내로 남겨 둡니다.

- 결과: "예전 자료 삭제 완료". 지운 뒤 계정은 운영자 2개만 남았고 표 8개는 모두 0입니다. 문의 1, 전송 기록 3, 차단 0, 공지 1은 남아 있습니다. Supabase 로그인 기록(`auth.audit_log_entries`)은 0개였습니다.
- 지운 뒤 검사: `old-login-close-access.sql`에서 운영자 확인, 문의, 답변, 차단 부분만 추려 실행해 통과했습니다. 아래 4, 5번의 검사 네 개 전체를 지운 뒤에 다시 돌리지는 않았습니다.

| 지운 것 (2026-12-26에 센 개수) | 남긴 것 |
|---|---|
| 운영자가 아닌 계정 10개와 그 로그인 자료 | 운영자 계정 2개와 로그인 방법, 운영자 명단(`board_admins`) |
| `profiles` 12, `progress` 12, `board_posts` 3, `board_comments` 7, `direct_messages` 2, `dm_read_cursors` 17, `dm_push_subscriptions` 6, `dm_push_sent` 2 | 문의와 답변, 전송 기록, 신고, 차단(`anon_board_`로 시작하는 표 전부) |
| 위 표 8개는 **운영자의 줄도 함께** 지워 빈 표가 됩니다(운영자의 글 1, 댓글 4, 학습 기록 2, 프로필 2) | 공지 1개(`notices`), 모든 표의 구조, 함수, 읽기 조건 |

공지를 지워지는 계정이 썼다면 공지는 남고 "누가 썼는지" 칸만 비워집니다. 휴대폰과 앱 안의 학습 기록에는 영향이 없습니다.

### 실행하기 전에
- **예전 로그인 기능 닫기를 먼저 합니다.** 먼저 닫지 않아도 삭제는 되지만, 열려 있으면 예전 화면을 켜 둔 운영자 계정이 학습 기록을 다시 만들 수 있고, 1:1 메시지가 지워졌다는 실시간 알림이 예전 계정에 전달될 수 있습니다.
- **새 가입이 꺼져 있는지 봅니다.** 아래 "SQL로 닫히지 않는 것"의 새 회원 가입과 가입 함수입니다. 삭제한 뒤 누가 가입하면 계정과 프로필이 다시 생깁니다.
- **보관은 원할 때만 합니다.** [공식 문서](https://supabase.com/docs/guides/auth/managing-user-data)에 SQL Editor의 조회 결과를 CSV 파일로 내려받을 수 있다고 적혀 있습니다. 예: `select * from public.board_posts;`를 실행하고 결과를 CSV로 내려받기. 다만 **닉네임, 메시지, 글 같은 다른 사람의 개인정보가 컴퓨터에 파일로 남습니다.** 이 파일도 지울 때까지 직접 관리해야 하고, 처리방침에서 말하지 않는 보관이 됩니다. 읽어 보는 용도일 뿐 계정을 그대로 되살리지는 못합니다. 꼭 필요하지 않으면 받지 않는 편을 권합니다. GitHub나 채팅에는 올리지 않습니다.
- **자동 백업은 요금제에 따라 다릅니다.** [공식 문서](https://supabase.com/docs/guides/platform/backups)에는 Pro, Team, Enterprise가 매일 자동 백업되고 각각 최근 7일, 14일, 최대 30일 치를 볼 수 있다고 적혀 있습니다. 무료 요금제에는 직접 내보내 두라고 권합니다. 이 프로젝트의 요금제는 확인하지 않았습니다. 유료라면 지운 자료도 그 기간 동안 백업에 남아 있습니다. 왼쪽 메뉴 **Database** → **Backups**에서 볼 수 있습니다. **그 백업으로 복원하면 그 뒤에 들어온 문의까지 모두 예전 상태로 돌아갑니다.**

### 실행 순서
Supabase → 왼쪽 메뉴 **SQL Editor** → **New query** → 파일 내용을 **전부** 붙여 넣고 → **Run**. 한 번에 파일 하나씩만 합니다.

1. `supabase/old-data-check.sql` : 개수만 보여 줍니다. "1 지울 것"의 개수가 옆 칸(2026-12-26에 센 개수)과 **같거나 적고**, "운영자 계정"과 "board_admins"가 **2**여야 합니다. 화면을 캡처해 둡니다. 문의가 새로 왔다면 "2 남길 것"은 옆 칸보다 많아도 됩니다.
2. `supabase/old-data-delete.sql` : 확인 창이 뜹니다(아래 표). "예전 자료 삭제 완료"가 보여야 합니다. **여기서부터 되돌릴 수 없습니다.**
3. `supabase/old-data-check.sql`을 한 번 더 : "1 지울 것"이 **모두 0**이고, "2 남길 것"은 1번 캡처와 같아야 합니다. 그사이 문의가 왔다면 그만큼만 늘어납니다.
4. `supabase/tests/old-login-close-access.sql` : "예전 로그인 기능 닫기 권한 검사 통과"가 보여야 합니다. 운영자 로그인 확인, 문의, 답변, 차단을 해 보고 저절로 되돌립니다. 닫기를 하지 않았다면 이 파일은 실패하는 것이 맞으니 건너뜁니다.
5. 검사 SQL 세 개를 하나씩 실행해 모두 "통과"가 나오는지 봅니다: `supabase/tests/private-inquiry-access.sql`, `supabase/tests/old-board-close-access.sql`, `supabase/tests/device-block-access.sql`.
6. 운영자 페이지에서 로그아웃했다가 다시 로그인해 **문의**와 **차단 목록**이 열리는지 봅니다. 두 운영자 계정 모두 해 봅니다.

2번에서 "아무것도 지우지 않았습니다"가 들어간 빨간 글이 나오면 말 그대로 지워진 것이 없습니다. 운영자가 2명이 아니거나, 개수가 늘었거나, 센 뒤에 새 계정이 생겼거나, 모르는 표가 연결되어 있을 때 일부러 멈춘 것입니다. "lock timeout"이 나와도 지워진 것이 없습니다. 어느 경우든 새 query에서 `ROLLBACK;`을 실행하고, 글을 그대로 Claude에게 보여 주세요. 숫자를 고쳐서 다시 실행하지 마세요.

2번을 실수로 두 번 실행해도 괜찮습니다. 지울 것이 없어 그대로 끝납니다.

### Run을 눌렀을 때 뜰 수 있는 확인 창
| 파일 | 뜰 수 있는 창 | 누를 버튼 |
|---|---|---|
| 2번 삭제 | "This query includes destructive operations"(지우는 동작이 들어 있다는 말). 정말로 지우는 파일이라 **떠야 맞습니다**. 붙여 넣은 파일이 맞는지, 1번 개수를 봤는지 한 번 더 확인합니다 | 확인했으면 **Run query**, 망설여지면 **Cancel** |
| 1, 3, 4번 | 없어야 합니다. 떴다면 다른 파일을 붙여 넣었을 수 있습니다 | **Cancel** |
| 5번의 검사 SQL 세 개 | "creates a table without enabling Row Level Security". 검사하는 동안만 쓰는 임시 표 때문입니다 | **Run without RLS**. "Run and enable RLS"는 누르지 않습니다 |

Supabase가 공개한 화면 코드(2026-12-26)의 규칙에 파일을 넣어 보고 적은 것이라 실제 창과 조금 다를 수 있습니다. 표에 없는 경고가 나오면 **Cancel**을 누르고 Claude에게 보여 주세요.

### 삭제한 뒤 주의
- `notices.sql`, `board-admin.sql`, `board-admin-sooo2.sql`은 `profiles`의 아이디로 운영자를 찾으므로 더는 운영자를 찾지 못합니다. 다시 실행하지 마세요. 운영자 로그인에는 `profiles`가 필요 없습니다.
- 예전 로그인 기능의 닫기, 되돌리기, 보기 SQL은 삭제 뒤에도 그대로 됩니다. 되돌려도 지운 자료는 돌아오지 않습니다.

### 이 SQL로 지워지지 않는 것
- **Supabase의 로그인 기록**: `auth.audit_log_entries` 표에 예전 계정의 로그인 기록이 남을 수 있는 곳입니다([공식 문서](https://supabase.com/docs/guides/auth/audit-logs)). 2026-12-26에 0개라 따로 지울 것이 없었습니다.
- **예전 공개 글**: 문의 표에 섞여 있으면 함께 남습니다. 보기 SQL의 "3 참고"에 개수가 나옵니다.
- 자동 백업(유료 요금제일 때)과 Supabase가 따로 보관하는 서버 기록. 예전에 쓰던 휴대폰이나 컴퓨터에 남은 사본.

## 예전 로그인 기능 닫기 (2026-12-26 실행함)
2026-12-26에 소유자 승인으로 실제 서버에서 실행했습니다. "예전 로그인 기능 닫기 완료"가 나왔고 검사 SQL 네 개가 모두 통과했습니다. 열린 권한은 0, 실시간 전달에서는 빠졌습니다. 소유자가 운영자 페이지에 다시 로그인해 문의가 보이는 것까지 확인했습니다. 아래 순서는 다시 실행할 때를 위해 남겨 둡니다.

앱에서 로그인을 없앤 뒤에도, 예전에 가입한 계정으로 서버를 직접 부르면 예전 기능을 쓸 수 있었습니다. 그 길을 닫습니다. **표, 자료, 함수, 계정은 지우지 않습니다.**

| 닫는 것 | 닫기 전에 쓸 수 있던 사람 |
|---|---|
| 랭킹(`get_ranking`: 다른 사람의 닉네임과 상태메시지), 기록 동기화(`save_progress`), 1:1 메시지 함수 5개(`dm_`로 시작) | 예전에 가입한 계정 |
| 참여자 수(`member_count`) | 누구나 |
| 표 5개: `profiles`, `progress`, `direct_messages`, `dm_read_cursors`, `dm_push_subscriptions` | 예전에 가입한 계정(읽기 조건이 허락한 줄만) |
| `direct_messages`의 실시간 전달 | 예전에 가입한 계정 |

그대로 두는 것: 운영자 로그인(`board_meta`, `board_is_admin`), 문의와 차단(`anon_board_`), 공지(`notice_`. 앱과 운영자 페이지에서는 없앴지만 서버에는 남아 있음), 읽기 조건(정책), 서버 내부용 권한. 지금 앱과 운영자 페이지에서 바뀌는 것은 없습니다. 운영자 계정도 예전 기능은 앱 쪽에서 부를 수 없고, 이 기능들의 자료는 같은 날 지웠습니다(위 "예전 자료 지우기").

### 실행 순서
Supabase → 왼쪽 메뉴 **SQL Editor** → **New query** → 파일 내용을 **전부** 붙여 넣고 → **Run**. 한 번에 파일 하나씩만 합니다.

1. `supabase/old-login-check.sql` : 보기만 하는 SQL입니다. "열린 권한"이 30줄이어야 합니다. 나온 표를 화면 캡처해 둡니다.
2. `supabase/old-login-close.sql` : "예전 로그인 기능 닫기 완료"가 보여야 합니다.
3. `supabase/tests/old-login-close-access.sql` : "예전 로그인 기능 닫기 권한 검사 통과"가 보여야 합니다. 검사용 자료는 저절로 되돌립니다.
4. 예전 검사 SQL 세 개도 하나씩 다시 실행해 모두 "통과"가 나오는지 봅니다: `supabase/tests/private-inquiry-access.sql`, `supabase/tests/old-board-close-access.sql`, `supabase/tests/device-block-access.sql`.
5. `supabase/old-login-check.sql`을 한 번 더 : "열린 권한"이 한 줄도 없고, "실시간 전달"은 "빠짐", "운영자 로그인"은 "됨"이어야 합니다.
6. 운영자 페이지에서 로그아웃했다가 다시 로그인해 **문의**와 **차단 목록**이 열리는지 봅니다. 공지 메뉴는 2026-12-26에 없앴으므로 보이지 않는 것이 맞습니다.

2번에서 "지금 권한이 예상과 달라 아무것도 바꾸지 않았습니다"가 나오면 말 그대로 바뀐 것이 없습니다. 되돌렸을 때 지금과 똑같게 하려고 일부러 멈춘 것이니, 오류 글을 그대로 Claude에게 보여 주세요. 다른 빨간 오류가 나와도 새 query에서 `ROLLBACK;`을 실행하고 다음 번호로 넘어가지 마세요.

### Run을 눌렀을 때 뜰 수 있는 확인 창
| 파일 | 뜰 수 있는 창 | 누를 버튼 |
|---|---|---|
| 1, 2, 3, 5번과 되돌리기 | 없어야 합니다. 떴다면 다른 파일을 붙여 넣었거나 일부만 붙여 넣었을 수 있습니다 | **Cancel** |
| 4번의 검사 SQL 세 개 | "creates a table without enabling Row Level Security"(표를 만들면서 보안 규칙을 켜지 않았다는 말). 검사하는 동안만 쓰는 임시 표 때문이고 끝나면 사라집니다 | 보안 규칙을 켜지 않고 그대로 실행하는 버튼. "enable RLS"가 들어간 버튼은 누르지 않습니다 |

Supabase가 공개한 화면 코드(2026-12-26)의 규칙에 파일을 넣어 보고 적은 것이라 실제 창과 조금 다를 수 있습니다. 표에 없는 경고가 나오면 **Cancel**을 누르고 Claude에게 보여 주세요.

### 되돌리기
`supabase/old-login-close-undo.sql`을 실행하면 거둔 권한 30개와 실시간 전달이 닫기 전과 똑같이 돌아옵니다. 자료는 바뀌지 않습니다.

### 주의
닫은 뒤에 `schema.sql`, `ranking`으로 시작하는 SQL, 예전 메시지 SQL을 다시 실행하면 다시 열립니다. 그때는 2번부터 다시 하세요.

### SQL로 닫히지 않는 것 (Supabase 화면에서 보기만)
아래는 자동으로 바꾸지 않았습니다. 지금 상태를 보고 Claude에게 알려 주세요.

- **새 회원 가입**: 왼쪽 메뉴 **Authentication** → **Sign In / Providers** → **Allow new users to sign up**. 꺼져 있으면 새 사람은 가입할 수 없고 이미 있는 계정만 로그인할 수 있습니다. [Supabase 공식 문서](https://supabase.com/docs/guides/auth/general-configuration)에 그렇게 적혀 있어 운영자 로그인은 그대로 됩니다. **바로 아래의 Email은 끄지 마세요.** 끄면 운영자도 로그인할 수 없습니다.
- **가입 함수**: 왼쪽 메뉴 **Edge Functions** 목록의 `signup`. 위 설정이 꺼져 있어도 초대 코드를 아는 사람은 이 함수로 계정을 만들 수 있습니다. 닫는 SQL을 실행한 뒤에는 그렇게 만든 계정으로 할 수 있는 것이 없습니다.
- **메시지 알림 함수**: 같은 목록의 `message-push`. 있는지만 봅니다. 보낸 지 10분이 안 된 메시지가 있어야 동작하는데, 닫은 뒤에는 새 메시지를 보낼 수 없어 알림도 나가지 않습니다.
- **오래된 메시지를 지우는 예약 작업**: 이 SQL은 건드리지 않습니다. 켜져 있다면 예전 메시지는 정해진 기간이 지나면 저절로 지워집니다. 보려면 SQL Editor에서 `select jobname, schedule, active from cron.job;`을 실행합니다. 보기만 하는 문장입니다.

## 문의 차단 (2026-12-26 실행함)
**2026-12-26에 소유자가 실제 서버에서 `device-block.sql`을 실행했고, 아래 2~4번 검사 SQL 세 개도 모두 통과했습니다.** 같은 날 테스트 페이지와 테스트용 운영자 페이지에서 차단과 차단 풀기가 되는 것도 확인했습니다. 지금 할 일은 없습니다. 아래 순서는 다시 실행해야 할 때 씁니다.

운영자 페이지에서 문의를 보낸 기기를 차단하고 풀 수 있게 합니다. 차단된 기기는 새 문의와 이어 쓰기를 보낼 수 없고, 받은 답변은 계속 봅니다.

- 새 표 1개(차단한 기기), 새 함수 5개, 새 트리거 2개(글을 저장하기 직전에 자동으로 확인하는 것)만 만듭니다.
- **이미 있는 문의, 답변, 표, 함수, 계정은 바꾸거나 지우지 않습니다.** 아래 "공개 글 닫기"의 효과도 그대로 남습니다.
- 이 SQL이 없는 서버에서도 앱과 운영자 페이지는 그대로 동작합니다. 차단 버튼만 눌리지 않고 "아직 준비되지 않았어요"라고 나옵니다.
- **`anon-board.sql`은 다시 실행하지 마세요.** 공개 게시판으로 돌아갑니다.

### 실행 순서
Supabase → 왼쪽 메뉴 **SQL Editor** → **New query** → 파일 내용을 **전부** 붙여 넣고 → **Run**. 한 번에 파일 하나씩만 합니다.

1. `supabase/device-block.sql` : "문의 차단 준비 완료"가 보여야 합니다.
2. `supabase/tests/device-block-access.sql` : "문의 차단 권한 검사 통과"가 보여야 합니다. 검사용 자료는 저절로 되돌립니다.
3. `supabase/tests/private-inquiry-access.sql` : "운영자 문의 권한 검사 통과"가 보여야 합니다. 공개 글이 계속 닫혀 있는지 봅니다.
4. `supabase/tests/old-board-close-access.sql` : "옛 게시판 닫기 권한 검사 통과"가 보여야 합니다.
5. 직접 확인합니다. 앱에서 문의를 하나 보내고 → 운영자 페이지에서 그 문의를 열어 **이 기기 차단** → 앱에서 다시 보내면 안내가 나오는지 → 운영자 페이지의 **차단 목록**에서 **차단 풀기** → 앱에서 다시 보내지는지 봅니다. 확인용 문의는 지웁니다.

빨간 오류가 나오면 새 query에서 `ROLLBACK;`을 실행하고, 다음 번호로 넘어가지 말고 오류 글을 Claude에게 보여 주세요.

### Run을 눌렀을 때 뜰 수 있는 확인 창
| 창에 나오는 글 | 언제 | 누를 버튼 |
|---|---|---|
| Potential issue detected: "This query includes destructive operations" | 1번. "차단 풀기" 함수 안에 차단 기록을 지우는 문장이 있어서 뜹니다. 실행할 때 지우는 것은 없습니다 | **Run query** |
| 같은 글 | 되돌리기. 트리거와 함수를 없애서 뜹니다. 글과 표는 남습니다 | **Run query** |
| "creates a table without enabling Row Level Security" | 뜨지 않아야 합니다. 떴다면 파일 일부만 붙여 넣었을 수 있습니다 | **Cancel**을 누르고 파일 전체를 다시 붙여 넣기 |

창의 글은 Supabase가 공개한 화면 코드(2026-12-26)를 읽고 적은 것이라 실제 창과 조금 다를 수 있습니다. 표에 없는 경고가 나오면 **Cancel**을 누르고 Claude에게 보여 주세요.

### 되돌리기
`supabase/device-block-undo.sql`을 실행하면 차단이 모두 멈추고 차단했던 기기도 다시 보낼 수 있습니다. 차단 목록 표는 남아 있어, 1번을 다시 실행하면 예전 차단이 다시 적용됩니다.

### 알아 둘 한계
로그인이 없어 기기로만 막습니다. 앱을 지우고 다시 깔면 새 기기로 보여 다시 보낼 수 있습니다. 이때도 한꺼번에 많이 보내는 것은 전체 횟수 제한이 막습니다.

## 공개 글 닫기 (2026-12-26 실행함)
**2026-12-26에 소유자가 실제 서버에서 `private-inquiry.sql`과 `old-board-close.sql`을 실행했습니다.** 검사 SQL 두 개도 통과했고, 실제 앱에서 보낸 문의와 운영자 페이지의 답변까지 확인했습니다. 지금 할 일은 없습니다. 아래 순서는 다시 실행해야 할 때 씁니다.

새 앱은 이 기기에서 보낸 문의와 운영자 답변만 보여 줍니다. 그런데 서버에는 공개 글을 읽고 쓰는 길이 두 군데 남아 있어서 둘 다 닫았습니다.

| 파일 | 닫는 곳 | 닫기 전에 읽고 쓸 수 있던 사람 |
|---|---|---|
| `private-inquiry.sql` | 지금 게시판(`anon_board_`로 시작) | 누구나(예전 앱이나 서버를 직접 부르는 방법) |
| `old-board-close.sql` | 2026년 11월의 옛 게시판(`board_`로 시작) | 예전에 가입한 계정으로 로그인해 서버를 직접 부르는 사람 |

파일을 나눈 이유는 하나에 문제가 생겨도 그것만 되돌릴 수 있기 때문입니다. 서로 영향을 주지 않아 순서가 바뀌어도 됩니다. **글, 댓글, 표, 함수, 계정은 지우지 않습니다.**

### 실행하기 전에
- 새 앱(이 기기에서 보낸 문의만 보이는 버전)이 실제 앱에 올라가 있어야 합니다.
- 운영자 페이지(`admin.html`)에 로그인되는지 먼저 봅니다. 닫은 뒤와 비교하기 위해서입니다.

### 실행 순서
SQL을 실행하는 방법은 매번 같습니다. Supabase → 왼쪽 메뉴 **SQL Editor** → **New query** → 파일 내용을 **전부** 붙여 넣고 → **Run**. 한 번에 파일 하나씩만 합니다. 규칙을 바꾸는 SQL이라 확인 창이 뜰 수 있습니다. 파일 이름이 맞는지 보고 진행하세요.

1. `supabase/old-board-check.sql` : 보기만 하는 SQL입니다. 나온 표를 화면 캡처해 둡니다. 맨 위 "개수" 줄에서 옛 글이 몇 개 있는지도 볼 수 있습니다.
2. `supabase/private-inquiry.sql` : "운영자 문의로 바꾸기 완료"가 보여야 합니다.
3. `supabase/tests/private-inquiry-access.sql` : "운영자 문의 권한 검사 통과"가 보여야 합니다.
4. `supabase/old-board-close.sql` : "옛 게시판 닫기 완료"가 보여야 합니다.
5. `supabase/tests/old-board-close-access.sql` : "옛 게시판 닫기 권한 검사 통과"가 보여야 합니다.
6. `supabase/old-board-check.sql`을 한 번 더 : "로그인한 계정"이 true인 **함수**는 `board_meta`, `board_is_admin`, `board_comment_visible`뿐이어야 합니다. 표 `board_posts`와 `board_comments`는 true로 남지만 참고 칸이 "운영자만 읽음"이면 맞습니다.
7. 직접 확인합니다. 앱에서 문의를 하나 보내고 → 운영자 페이지에서 로그아웃했다가 다시 로그인해 답변하고 → 앱에서 답변이 보이는지 봅니다. 확인용 문의는 지웁니다.

3번과 5번은 검사용 자료를 잠깐 만들었다가 저절로 되돌립니다. 빨간 오류가 나오면 새 query에서 `ROLLBACK;`을 실행하고, 다음 번호로 넘어가지 말고 오류 글을 Claude에게 보여 주세요.

### 실행하면 바뀌는 것
- **지금 앱**: 바뀌는 것이 없습니다. 문의 보내기, 이어 쓰기, 답변 보기가 그대로 됩니다.
- **운영자 페이지**: 로그인, 문의, 답변이 그대로입니다. 옛 게시판은 원래 운영자 페이지에 없었습니다. 옛 글을 보거나 지우려면 Supabase의 **Table Editor**에서 `board_posts`와 `board_comments`를 엽니다.
- **공개 게시판이 있던 예전 앱이 켜져 있을 때**: 자기 글만 보입니다. "공개"로 보내도 비공개로 저장됩니다. 이미 열려 있던 남의 글에 답글을 쓰거나 신고하면 거절됩니다. 앱을 새로 열면 새 화면으로 바뀝니다.
- **로그인이 있던 더 예전 앱이 켜져 있을 때**: 그 앱의 게시판만 오류가 납니다. 앱을 새로 열면 새 화면으로 바뀝니다.

### 되돌리기
- 지금 게시판만: `supabase/private-inquiry-undo.sql`. 예전 공개 글을 다시 누구나 읽을 수 있고, 그사이 들어온 문의는 비공개로 남습니다.
- 옛 게시판만: `supabase/old-board-close-undo.sql`. 로그인한 계정이 옛 공개 글을 다시 읽고 쓸 수 있습니다.

### 주의
- 닫은 뒤에 `anon-board.sql`, `board.sql`, `board-replies.sql`을 다시 실행하면 그 게시판이 다시 열립니다. 그때는 닫는 SQL도 다시 실행하세요.
- `board_meta`와 `board_is_admin`은 옛 게시판 이름이지만 운영자 페이지 로그인에 쓰므로 닫거나 지우면 안 됩니다.
- 이 SQL은 게시판만 닫습니다. 예전 랭킹 함수(`get_ranking`)는 예전 계정으로 로그인해 직접 부르면 다른 사람의 닉네임과 상태메시지를 여전히 돌려줍니다. 이것을 닫는 SQL은 위의 "예전 로그인 기능 닫기"입니다.

## 익명 게시판 (2026-12-23)
> 지금 앱은 이 서버 함수를 운영자 문의에 씁니다. 아래의 공개 글 안내는 예전 앱 기준입니다.

### 무엇이 생기나
`supabase/anon-board.sql`은 새 표 4개(글, 답글, 신고, 횟수 기록)와 새 함수 16개만 만듭니다. 예전 게시판의 글, 계정, 학습 기록은 읽거나 바꾸지 않습니다. 예전 게시판 글은 새 게시판으로 옮기지 않습니다. 그래서 지금 쓰는 앱도 그대로 동작합니다.

### 실행 순서
1. `supabase/board.sql`과 `supabase/notices.sql`을 이미 실행한 프로젝트여야 합니다.
2. Supabase → 왼쪽 메뉴 **SQL Editor** → **New query**.
3. `supabase/anon-board.sql` 내용을 **전부** 붙여 넣고 **Run**. 결과에 "익명 게시판 준비 완료"가 보이면 끝입니다. 다시 실행해도 괜찮습니다.
4. **New query**를 하나 더 열어 `supabase/tests/anon-board-access.sql`을 **전부** 붙여 넣고 **Run**. "익명 게시판 권한 검사 통과"가 보여야 합니다. 검사용으로 만든 자료는 저절로 되돌립니다.
   - 빨간 오류가 나오면 새 query에서 `ROLLBACK;`을 실행하고, 오류 글을 Claude에게 보여 주세요. 이때는 앱을 올리지 마세요.
5. 테스트 페이지에 앱을 올린 뒤 아래를 확인합니다.
   - 홈 → 게시판의 "문의" 탭에서 공개 글과 비공개 글을 하나씩 써 봅니다.
   - 다른 브라우저(또는 다른 기기)로 열었을 때 비공개 글이 안 보이는지 봅니다.
   - 테스트 페이지 주소 뒤에 `admin.html`을 붙여 열고 운영자 계정으로 로그인해, 비공개 글이 보이고 답글이 달리는지 봅니다.
   - 확인용 글은 지웁니다. 테스트 페이지와 실제 앱은 **같은 서버**를 써서 실제 게시판에도 보입니다.

SQL을 실행하기 전에 앱을 먼저 올려도 됩니다. 그동안 게시판만 "준비 중"으로 보입니다.

### 되돌리기
- **잠깐 닫기(글은 남음)** — SQL Editor에서 실행합니다. 다시 열려면 `anon-board.sql`을 한 번 더 실행합니다.
```sql
revoke execute on function
  public.anon_board_list(text, integer, text, boolean, text),
  public.anon_board_get(text, uuid, integer),
  public.anon_board_create(text, uuid, text, text, text, text, text, boolean, text),
  public.anon_board_reply(text, uuid, uuid, text, text),
  public.anon_board_delete(text, text, uuid),
  public.anon_board_report(text, text, uuid)
from anon;
```
- **완전히 지우기** — 새 게시판의 글과 답글이 **모두 사라지고 되살릴 수 없습니다.** 꼭 필요할 때만 SQL Editor에서 실행합니다. 새로 만든 함수 16개와 표 4개만 지우고, 예전 게시판(`board_`…)·공지·계정·기록은 그대로 둡니다.
```sql
begin;
drop function if exists
  public.anon_board_device(text, boolean),
  public.anon_board_nickname_ok(text),
  public.anon_board_lock(),
  public.anon_board_count(text, text),
  public.anon_board_list(text, integer, text, boolean, text),
  public.anon_board_get(text, uuid, integer),
  public.anon_board_create(text, uuid, text, text, text, text, text, boolean, text),
  public.anon_board_reply(text, uuid, uuid, text, text),
  public.anon_board_delete(text, text, uuid),
  public.anon_board_report(text, text, uuid),
  public.anon_board_admin_list(integer, text, text),
  public.anon_board_admin_get(uuid, integer),
  public.anon_board_admin_reply(uuid, uuid, text),
  public.anon_board_admin_status(uuid, text),
  public.anon_board_admin_hide(text, uuid, boolean),
  public.anon_board_admin_delete(text, uuid);
drop table if exists public.anon_board_events, public.anon_board_reports, public.anon_board_replies, public.anon_board_posts;
commit;
notify pgrst, 'reload schema';
```

### 알아 둘 한계
- 로그인이 없어서 기기에 저장된 비밀 값으로 본인을 확인합니다. 기기를 바꾸거나 앱을 지우면 자기 글을 지우거나 비공개 글을 다시 볼 수 없습니다.
- 한 기기가 보낼 수 있는 횟수를 제한하지만, 비밀 값은 새로 만들 수 있어 이것만으로는 도배를 막지 못합니다. 그래서 전체 횟수도 제한합니다. 누군가 전체 횟수를 다 쓰면 다른 사람도 잠시 글을 못 씁니다. 숫자는 `anon-board.sql`의 `anon_board_count`에서 바꿉니다.
- 신고된 글은 신고한 기기에서만 가려집니다. 모두에게 숨기려면 운영자 페이지에서 "숨기기"를 누릅니다.

### 운영자 페이지
- 주소: 앱 주소 뒤에 `admin.html`. 예: `https://ackerman-3.github.io/cloud-quest/admin.html`
- 기존 관리자 계정(`board_admins`에 있는 계정)의 아이디와 비밀번호로 로그인합니다. 주소를 다른 사람이 알아도 관리자 계정이 아니면 서버가 거절합니다.
- 함께 쓰는 컴퓨터에서는 쓰고 난 뒤 **로그아웃**을 누르세요.

---

# 예전 안내 (로그인·랭킹이 있던 때)

- 비용: Supabase 무료 플랜으로 충분합니다(월 활성 사용자 5만 명, DB 500MB).
- **주의:** 무료 프로젝트는 **1주일 동안 아무도 접속하지 않으면 일시 정지**됩니다. 정지되면 대시보드에서 프로젝트를 열어 **Restore**를 누르면 됩니다. 그동안 앱은 기기 저장으로 계속 동작합니다.
- 메뉴 이름은 Supabase가 화면을 바꾸면 조금 다를 수 있습니다.

## 1. 프로젝트 만들기
1. **supabase.com** → 가입/로그인 → **New project**
2. 설정
   - Name: `cloud-quest`
   - Database Password: 아무 값이나 길게 입력하고 **따로 보관**(앱에는 쓰지 않음)
   - Region: **Northeast Asia (Seoul)**
3. **Create new project** → 1~2분 기다리기

## 2. 테이블과 보안 규칙 만들기
1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. 이 폴더의 `supabase/schema.sql` 내용을 **전부** 붙여 넣고 **Run**
3. "Success. No rows returned"가 나오면 완료(여러 번 실행해도 괜찮습니다)

## 3. 아무나 가입하지 못하게 막기
1. 왼쪽 메뉴 **Authentication** → **Sign In / Providers**
2. **Allow new users to sign up** 를 **끄고** 저장
3. 아래 **Email** 항목은 켜진 상태로 둡니다(아이디 로그인이 내부적으로 이메일 형식을 씁니다. 메일은 보내지 않습니다)

> 이렇게 하면 가입은 다음 단계의 `signup` 함수(초대 코드 확인)로만 할 수 있습니다.

## 4. 가입 함수(signup) 올리기
1. 왼쪽 메뉴 **Edge Functions** → **Deploy a new function** → **Via Editor**
2. 함수 이름: `signup` (정확히 이 이름)
3. 편집기 내용을 지우고 `supabase/functions/signup/index.ts` 내용을 **전부** 붙여 넣기 → **Deploy**
4. 배포된 `signup` 함수의 **Details(설정)** 탭에서 **Verify JWT(JWT 확인)** 를 **끄고** 저장
   - 앱이 로그인 전에 이 함수를 부르기 때문에 꺼야 합니다. 대신 함수가 초대 코드를 직접 확인합니다.

## 5. 초대 코드 정하기
1. **Edge Functions** → **Secrets**(또는 Project Settings → Edge Functions → Secrets)
2. Key: `INVITE_CODE` / Value: 원하는 초대 코드 → **Save**
   - 추측하기 어렵게 **10자 이상**으로 정하세요(예: `quest-봄-7392` 같은 형태도 가능)
   - 이 코드를 아는 사람만 가입할 수 있습니다. 바꾸고 싶으면 값만 바꾸면 됩니다(이미 가입한 사람은 영향 없음)

## 6. 앱에 연결하기
1. **Project Settings** → **API Keys**
2. 두 값을 복사
   - **Project URL** (`https://xxxx.supabase.co`, Project Settings → Data API 또는 General에 있음)
   - **Publishable key** (`sb_publishable_…`). 이 탭이 없으면 Legacy 탭의 **anon public** 키
3. `src/data/server.ts`의 주소와 키에 넣기 → 저장 → `git-save.bat`
   - Claude에게 두 값을 보내 주면 넣어 드립니다.
   - ⚠️ **secret 키(`sb_secret_…`)와 service_role 키는 절대 앱·채팅·GitHub에 넣지 마세요.** Publishable 키는 공개돼도 괜찮습니다(기록 보호는 2단계의 보안 규칙이 담당).

## 6-1. 랭킹 기능 (2026-11-27 추가)
이미 2단계를 실행한 프로젝트라면 SQL Editor에서 `supabase/ranking.sql` 전체를 한 번 실행하세요. 이 SQL을 실행하기 전에 새 앱을 올리면 기록 저장이 실패합니다(저장 함수 형식이 바뀌었기 때문). 새로 만드는 프로젝트는 `schema.sql`만 실행하면 랭킹까지 들어갑니다.

## 7. 확인
1. 배포가 끝나면 앱 → **기록** 탭 맨 위 **계정** 카드 → **초대 코드로 가입**
2. 가입하면 이 기기의 기존 기록이 계정으로 올라갑니다
3. Supabase **Table Editor**에서 `profiles`(가입자), `progress`(기록)에 한 줄씩 생겼는지 확인

---

## 관리자 할 일

**비밀번호를 잊은 사람** — SQL Editor에서 아이디와 새 비밀번호를 바꿔 실행한 뒤 알려 주기:
```sql
update auth.users
   set encrypted_password = extensions.crypt('새비밀번호123', extensions.gen_salt('bf'))
 where email = '아이디@users.cloud-quest.invalid';
```

**참여자 보기** — Table Editor → `profiles`

**탈퇴시키기** — Authentication → Users → 해당 사용자(`아이디@users.cloud-quest.invalid`) → Delete user. 프로필과 기록도 함께 지워집니다.

**초대 코드 바꾸기** — 5단계의 `INVITE_CODE` 값만 변경

## 동작 방식 요약 (개발 참고)
| 구성 | 내용 |
|---|---|
| 로그인 | 아이디를 `아이디@users.cloud-quest.invalid`로 바꿔 Supabase 이메일+비밀번호 로그인. 메일 발송 없음 |
| 가입 | `signup` Edge Function: 초대 코드 확인 → 관리자 API로 계정 생성(이메일 확인 완료 처리) → `profiles` 저장. 실패 시 계정 되돌림 |
| `profiles` | 아이디(바꿀 수 없음)·닉네임. 로그인한 참여자끼리 조회 가능, 본인 닉네임만 수정 |
| `progress` | 사용자별 기록 JSON 한 줄 + `rev`. 본인만 조회, 쓰기는 `save_progress` 함수로만 |
| 동기화 | 기기 기록이 기준. 바뀌면 2.5초 뒤 업로드, 앱을 다시 열 때 확인. 다른 기기가 먼저 올렸으면 받아 오거나(올릴 것 없을 때) 합침. 초기화·복원은 서버 기록을 통째로 교체 |
| 로그인 안 함 | 지금처럼 기기에만 저장. 설정값이 비어 있으면 계정 화면 자체가 숨겨짐 |


## 예전 게시판 (2026-11-28)
> 지금은 쓰지 않습니다. 지금 게시판은 맨 위 "익명 게시판"을 보세요.

홈 랭킹 아래 포스트잇형 게시판을 추가했습니다. 적용 순서는 `BOARD-SETUP.md`를 따르세요.

1. SQL Editor에서 `supabase/board.sql` 실행
2. `supabase/board-admin.sql`의 아이디를 실제 앱 로그인 아이디로 바꿔 실행
3. `supabase/tests/board-access.sql` 실행(테스트 자료는 ROLLBACK)
4. PC 파일 반영·검사 후 사용자가 직접 git-test.bat 실행

비밀글은 글쓴이·관리자만 조회합니다. 비밀 댓글은 댓글 작성자·게시글 작성자·관리자만 조회합니다. 관리자 등록은 SQL Editor에서만 가능하며 앱 PIN이나 닉네임으로 관리자 권한을 부여하지 않습니다. 기존 계정·기록·랭킹 테이블에는 게시판을 위한 변경이 없습니다.

## 공지 (2026-12-18, 1:1 채팅 대신)
> 2026-12-26에 앱과 운영자 페이지에서 공지를 없앴습니다. 서버의 표 `notices`, 함수 `notice_`, 올린 글은 지우지 않아 그대로 남아 있습니다. 새로 할 일은 없습니다. 아래는 예전 안내이고, `notices.sql`은 운영자 계정 등록에도 쓰므로 파일은 둡니다. 아직 업데이트하지 않은 앱에서는 공지가 계속 보일 수 있습니다.

1. Supabase → SQL Editor → New query에 `supabase/notices.sql` 내용을 **전부** 붙여 넣고 Run합니다(`board.sql`을 이미 실행한 프로젝트여야 합니다).
2. 결과 표의 "관리자 아이디"에 `sooo`가 보이면 끝입니다. 다시 실행해도 괜찮습니다.

읽기는 누구나 할 수 있고, 등록·수정·삭제는 서버가 `board_admins`에 있는 계정인지 확인합니다. `board_admins`에 있으면 게시판 운영자도 됩니다.

예전 채팅의 SQL·함수·설명은 `unused/chat-20261218/`에 있습니다. 서버의 채팅 테이블(`direct_messages`, `dm_push_subscriptions`)과 `message-push` 함수는 지우지 않았고 앱에서 쓰지만 않습니다. 권한을 닫는 방법은 위의 "예전 로그인 기능 닫기"에 있습니다.

## 계정 삭제 함수 (2026-12-18)
> 2026-12-23부터 새 앱은 이 함수를 쓰지 않습니다.

App Store에 올리는 앱은 앱 안에서 계정을 삭제할 수 있어야 합니다. 기록 탭 계정 카드 아래 "계정 삭제"가 이 함수를 부릅니다.
1. 왼쪽 메뉴 **Edge Functions** → **Deploy a new function** → **Via Editor**
2. 함수 이름: `delete-account` (정확히 이 이름)
3. 편집기 내용을 지우고 `supabase/functions/delete-account/index.ts` 내용을 **전부** 붙여 넣기 → **Deploy**
4. 배포된 함수의 **Details(설정)** 탭에서 **Verify JWT(JWT 확인)** 를 **끄고** 저장
   - 함수가 로그인 토큰을 직접 인증 서버에 확인하고, 그 토큰의 주인 계정만 지웁니다.
- 지워지는 것: 계정, 프로필, 서버 기록(랭킹 포함), 게시판 글·댓글, 관리자 등록. 공지는 남고 글쓴이 칸만 비워집니다.
- 삭제한 기기는 처음 상태로 비워집니다. iCloud 백업은 지우지 않습니다.
- 함수를 올리기 전에는 앱에서 "계정 삭제 기능이 아직 서버에 준비되지 않았어요"라고 나옵니다.

