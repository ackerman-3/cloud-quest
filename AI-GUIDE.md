# AI 협업 지침 — "클라우드 아키텍트 퀘스트" (cloud-quest)

> 다른 AI와 이 앱을 이어서 만들 때 이 문서 전체를 붙여 넣거나 첨부해 주세요.
> 개인 환경·작업 방식은 today-start의 AI-GUIDE.md와 같습니다(한국어, 초보 눈높이, AI가 코드 수정, 나는 확인·bat 실행).

## 1. 앱 개요
- 신입 아키텍트(플레이어)가 되어 AWS 기반으로 고객 프로젝트를 수행하는 학습 게임.
- 흐름: 프로젝트 배정(대화) → 고객 미팅(대화) → 솔루션 검토(퀴즈) → 설계·시뮬레이션 → 마무리 대화 → 결과.
- 프로젝트 36개(쉬움 12, 보통 13, 어려움 11). `data/projects.ts`(1~11번), `data/projects2.ts`(12~21번), `data/projects3.ts`(22~31번), `data/projects4.ts`(32~36번, 신입 보강)에 나뉘어 있습니다.
- 콘텐츠 방향: 이 게임의 목적은 SAA-C03 취득. 퀴즈는 기출처럼 "요구 사항 → 가장 알맞은/비용 효율적인/운영 부담이 적은 방법" 형식과 자주 나오는 함정 보기를 따르되, 기출 문장을 그대로 옮기지 않고 새 시나리오로 씁니다.
- 난이도: **직급 승급형**. 신입 아키텍트(쉬움) 3개 완료 시 주니어(보통) 해금 → 보통 3개 완료 시 시니어(어려움) 해금. 해금 후에는 자유 선택.
- 완료 집계: **같은 날 같은 프로젝트는 1회만** "오늘 완료"에 반영. 다른 날 다시 하면 "복습"으로 다시 집계.
- 별점: 3개에서 시작, 해설(정답) 보면 −1, 시뮬레이션 4회 이상 실행 시 −1, 최소 1개.

## 2. 기술 구성 (today-start와 다른 점)
| 항목 | 내용 |
|---|---|
| 프레임워크 | **Vite + React + TypeScript** (Expo 아님). 구성도 편집기·드래그 구현이 웹 표준 DOM으로 더 단순하기 때문 |
| 서버 | 선택: Supabase(계정·기록 동기화, 2026-11-27~). `src/data/server.ts`가 비어 있으면 서버 없이 순수 정적 웹앱으로 동작 |
| 호스팅 | **GitHub Pages** (공개 저장소 `cloud-quest`) → `https://<아이디>.github.io/cloud-quest/` |
| 배포 | `git-save.bat`로 push → GitHub Actions(`.github/workflows/deploy.yml`)가 자동 빌드·배포 |
| 아이폰 | Safari로 주소 열기 → 공유 → 홈 화면에 추가 |

- `vite.config.ts`의 `base: './'` 덕분에 저장소 이름이 바뀌어도 경로가 깨지지 않습니다.
- 서비스 워커(오프라인 캐시)는 일부러 넣지 않았습니다. 배포하면 다음 실행 때 바로 새 버전이 열립니다.

## 3. 반드시 지킬 규칙
1. **저장 키를 바꾸지 않기**: `cloud-quest-progress-v1`(완료 기록), `cloud-quest-session-v1`(진행 중 프로젝트). 형식을 바꿔야 하면 v2 키를 새로 만들고 v1을 읽어 옮기는 코드를 둡니다.
2. 데이터는 기기 브라우저 localStorage에만 있습니다. 홈 화면 아이콘 삭제 시 사라지므로 메인 화면의 **백업(파일 내려받기/복사)·복원** 기능을 유지합니다.
3. 콘텐츠 정확성: AWS 설명을 바꿀 때는 AWS 공식 문서로 확인합니다. 덤프 문제를 그대로 옮기지 않고 새 시나리오로 씁니다.
4. 작업을 마치면 `npx tsc -b`와 `npx tsx scripts/check-answers.ts`(모든 프로젝트 정답이 시뮬레이션을 통과하는지)를 실행합니다. 이 점검은 GitHub Actions에서도 돌아가며, 실패하면 배포되지 않습니다.
5. 파일은 지우지 않고 `unused/`로 옮깁니다(gitignore 대상).

## 4. 폴더 구조
```
src/
  data/projects.ts     프로젝트 1~11: 대화, 퀴즈, 구성도 레이아웃, 정답, 시뮬레이션 시나리오
  data/projects2.ts    프로젝트 12~21 (고객 캐릭터는 기존 외형 재사용, 이름만 다름)
  data/services.ts     AWS 서비스 카드(이름, 약칭, 분류 색, 놓을 수 있는 범위, 비용 지수)
  data/characters.ts   캐릭터 이름·역할·외형(머리 모양, 색, 옷, 소품)
  pixel.ts             외형 설정으로 24x38 픽셀 캐릭터를 그리는 함수(색 외곽선, 3단 명암)
  engine.ts            구성도 해석(경로 탐색, 장애 영역, Multi-AZ 대기 DB 처리)
  store.ts             기록 저장, 오늘 완료 수, 연속 학습일, 승급, 백업
  components/
    Home.tsx           메인 화면(오늘 완료, 연속 학습, 달력, 난이도별 진행, 내역, 백업)
    Play.tsx           프로젝트 단계 진행, 진행 상황 자동 저장(이어하기)
    Talk.tsx           사무실 배경 + 캐릭터 + 대화창
    QuizView.tsx       퀴즈(오답 해설, 건너뛰고 정답 보기 → 다시 풀기)
    Designer.tsx       구성도 편집(드래그/탭 배치, 연결 모드, 정답 보기, 시뮬레이션)
    Canvas.tsx         구성도 그리기(영역 상자, 서비스 칩, 연결선, 장애 표시, 패킷 애니메이션)
    Sprite.tsx         픽셀 캐릭터 생성(눈 깜빡임, 말할 때 입 움직임)
  assets/              사무실 배경(사용자 제공 이미지를 축소·잘라 사용)
scripts/check-answers.ts  정답 자동 점검
```

## 5. 프로젝트(콘텐츠) 추가 방법
`src/data/projects.ts`에 `Project` 객체를 추가하고 `PROJECTS` 배열에 넣습니다.
- `design.layout`: 영역 상자 트리. 서비스를 놓을 수 있는 상자는 `Z(id, 종류, 이름, 범위, 최대개수)`로 만듭니다.
- 범위(scope)는 서비스의 `scope`와 같아야 배치됩니다(예: S3는 `region`이라 서브넷에 못 놓음 → 안내 문구 표시).
- `scenarios[].check(c)`: `c.path(['users','igw','alb@albZone','ec2','rds|rdsStandby'], ['azA'])`처럼 경로를 검사합니다. `@상자`는 그 상자 안, `|`는 또는, 두 번째 인자는 장애 상자(또는 `svc:서비스`).
- 추가 후 `npx tsx scripts/check-answers.ts`가 OK인지 확인합니다.

## 6. 앞으로 고려할 것
- Azure 콘텐츠: `services.ts`에 Azure 서비스와 분류를 추가하고, 프로젝트에 `cloud: 'aws' | 'azure'` 필드를 두는 방식 권장.
- 캐릭터: 코드로 그린 픽셀 캐릭터입니다(케이 팀장, 변의주 선배, 니콜라스 동기, 고객 21명, 외형 15종). 외형은 `characters.ts`에서 바꾸고, `npx tsx scripts/looks-demo.ts`로 격자 데이터를 뽑아 미리보기할 수 있습니다.
- 큐 길이 기반 워커 Auto Scaling, 비용 계산 등 시뮬레이션 확장.

## 7. 2026-11-19 변경
- 결과 화면 "다음 프로젝트"는 방금 푼 직급의 안 푼 프로젝트를 먼저 냅니다(승급해도 그 직급을 다 풀 때까지 유지).
- 화면 문구 "현황판" → "메인으로".
- 설계 정답 화면: "정답 전체로 배치하기" 버튼, "내 설계와 정답 비교"(engine.ts `diffWithAnswer`) 추가.
- 연결선: 아이콘 가장자리에서 끊어 그리고, 출발점은 흰 원, 도착점은 화살표. 선택한 요소의 선은 파란색으로 강조.
- "공부하러 가기" 외부 링크: `src/data/links.ts`의 `STUDY_URL`. 2026-12-18에 사용자 요청으로 없앰(`unused/links-20261218.ts`).
- 학습 달력: 시작일이 하루 늦어(월요일 시작) 요일 열이 한 칸씩 밀리던 문제 수정. 매월 1일은 "11/1"처럼 월을 함께 표시.
- 연결선 디자인: 얇은 곡선(베지어), 작은 화살표·점, 은은한 흰 테두리. 선택 시 파란 글로우, 시뮬레이션 통과 시 초록 선 위로 패킷이 흐름.
- 최근 완료 내역 삭제 기능은 2026-11-20에 사용자 요청으로 제거(완료 기록은 지울 수 없음). store.ts `deleteCompletion`은 남아 있지만 화면에서 쓰지 않음.
- 캐릭터: 한빛나래출판 고객 이름 오세훈 → 남궁준. 한소율(땋은 머리)·오지수(포니테일·안경)를 서로 다른 여성 외형으로 분리.
- 설계 화면 AWS 구성도 스타일: 영역 상자에 색 배지(클라우드·리전·VPC·서브넷), 서비스는 아이콘 위·이름 아래.
  - 아이콘: `src/assets/aws/<서비스id>.svg` = AWS 공식 Architecture-Service-Icons(07312025, 48px) 원본. 같은 아이콘을 쓰는 id는 Canvas.tsx `ICON_ALIAS`.
  - 공식 서비스 아이콘 묶음에 없는 IGW·NAT·VGW·CGW·VPC 엔드포인트·피어링은 `components/glyphs.tsx`의 직접 그린 아이콘.
  - 연결선: 직각 꺾은선, Canvas.tsx `routeEdge`가 후보 경로 중 다른 서비스를 가장 적게 가로지르는 경로 선택.
- 골드·출석·선물(2026-11-20):
  - 규칙·선물 목록·동료 취향·반응·특별 에피소드: `src/data/rewards.ts`. 완료 보상 = 직급 기본(신입 100·주니어 200·시니어 300G) + 별 1개 초과분마다 20G, 다른 날 복습은 기본의 절반, 같은 날 반복은 0. 출석은 하루 첫 접속 10G.
  - 골드는 따로 저장하지 않고 기록에서 계산(store.ts `goldBalance`). Progress에 선택 필드 `attendance`·`gifts`·`seenEpisodes` 추가(v1 키 유지, 기존 백업과 호환).
  - 선물 대상: 케이 팀장(커피·디저트 좋아함, 차분하고 칭찬에 인색하지 않음)·변의주 선배(책·다육이·귤, 조용하고 조곤조곤 다정함, 같이 성장하는 것을 좋아함)·니콜라스 동기(간식·스포츠음료·치킨, 먹는 것과 운동을 좋아하는 활발한 성격, 아메리카노 싫어함). 호감도 50·150·300에서 에피소드 1~3 해금(`components/Gifts.tsx`).
- 화면 구조(2026-11-20): 하단 메뉴바 4탭 — 🏠 홈(현황: 직급·골드·오늘 완료·연속 학습·다음 추천·승급 현황·최근 7일), 📋 프로젝트, 🎁 선물, 📅 기록(학습 달력·최근 완료 내역·설정/백업). App.tsx `tab` 상태, 문제 풀이·결과·에피소드 화면에서는 메뉴바 숨김.
- 선물 탭 관리자 비밀번호(2026-11-20): `components/PinLock.tsx`, 4자리 고정. 코드에는 해시만 있음(비밀번호 변경은 `npx tsx scripts/pin-hash.ts <새 번호>` 출력값으로 ADMIN_SHA256·ADMIN_FNV 교체). 선물 탭을 벗어나거나 앱을 내리면 다시 잠김. 틀리면 들어가지 못할 뿐 횟수 제한·대기 없음. 공개 저장소·4자리라 가벼운 잠금으로만 사용.

## 8. 2026-11-21 변경 — SAA-C03 프로젝트 10개 추가 (`data/projects3.ts`)
- 주니어(보통) 5: 읽기 전용 복제본 vs Multi-AZ(집값노트), Kinesis Data Streams 샤드·순서(씽씽킥), EventBridge 예약·CloudWatch 경보·구매 옵션(코드랩), 미리 서명된 URL·SSE-KMS(온누리내과), 스팟+SQS 배치(무빙컷).
- 시니어(어려움) 5: DynamoDB 글로벌 테이블+Route 53 지연 시간 라우팅(글로우업), Global Accelerator+NLB(배틀로드), PrivateLink(페이브릿지), AWS Backup Vault Lock·교차 계정/리전(대한정밀), RDS Proxy·예약된 동시성(쿠폰다모아).
- 프로젝트마다 퀴즈 2개. 서비스 12개 추가(services.ts: rdsRead, rdsproxy, kinesis, eventbridge, cloudwatch, kms, ec2Spot, ga, nlb, epsvc, vpceIf, backup). 공식 아이콘 7개 추가(kinesis, eventbridge, cloudwatch, kms, ga, privatelink, backup), 나머지는 Canvas.tsx `ICON_ALIAS`로 기존 아이콘 재사용.
- 고객 10명은 기존 외형에 머리색·옷색을 바꾼 `look()`으로 만듦(characters.ts).

## 9. 2026-11-21 변경 — 신입 프로젝트 5개 추가 (`data/projects4.ts`)
- 네트워크 ACL 거부 vs 보안 그룹(밀가루공방), S3 스토리지 클래스 Intelligent-Tiering·One Zone-IA·Deep Archive(화이트데이), IAM 역할·그룹·최소 권한(모아몰), CloudTrail·Config·CloudWatch 구분(한빛어학원), VPC CIDR /16~/28·서브넷 예약 5개·AZ별 NAT(한결물류).
- 서비스 8개 추가(nacl, s3it, s3ia, s3onezone, iamrole, accesskey, cloudtrail, config). 공식 아이콘 3개(iamrole, cloudtrail, config), S3 클래스는 s3 아이콘 재사용, nacl은 글자 아이콘.
- 꽃집 프로젝트 정답 해설에 퍼블릭 IP·IGW 변환 설명 한 줄 추가.

## 10. 2026-11-21 변경 — 학습 탭(개념 노트)
- 하단 메뉴 5탭: 홈 · 프로젝트 · 📘 학습 · 선물 · 기록. `components/Study.tsx`, 내용은 `data/notes.ts`.
- 노트 11개: 구성도 읽는 법(참고 구성도는 notes.ts 안 refSpec/refDesign) + 클라우드 기본, VPC, 보안, EC2·확장, 스토리지, DB, 서버리스·메시징, 네트워크 연결, 글로벌·DR, 운영·감시.
- 각 노트 = 핵심 개념 + 비교표 + 구성도로 읽기(프로젝트 정답 구성을 `diagram.project`로 불러와 단계별 강조) + "문제에서 이 말이 나오면" 키워드 + 관련 프로젝트.
- 참고서 『그림으로 배우는 AWS 구조』의 주제를 바탕으로 새로 씀(문장·그림·쪽수 표기 없음). 책에 없는 SAA 내용으로 보강.
- 노트 화면은 책장 넘기기 방식(표지 없음): 핵심 개념(한 장에 모두, 아이콘·이름·첫 문장만 보이고 누르면 나머지 펼침) → 비교표(있을 때) → 구성도 → 단서+관련 프로젝트. 좌우 밀기 또는 이전/다음 버튼. 개념 아이콘은 notes.ts `svc`.
- 글리프가 없는 서비스는 약칭 글자로 표시(glyphs.tsx `hasGlyph`).
- 모든 노트는 개념 목록(누르면 펼침) 형식. `prose` 필드는 지원만 하고 현재 미사용. 프로젝트 카드의 별점 아래 작은 "📘 개념보기" 버튼이 노트 창을 엶.
- 모든 프로젝트는 notes.ts `projects`로 노트 하나에 연결. 새 프로젝트를 만들면 여기에도 추가(프로젝트 목록 "📘 풀기 전에 개념 보기", 문제 풀이 화면 "📘 개념" 버튼이 이걸 씀).
- 학습 탭 문장 끝 마침표는 화면에 표시할 때 뺌(Study.tsx `noDot`, 여러 문장은 `Lines`로 줄바꿈). notes.ts 원문에는 마침표를 그대로 써도 됨(문장 나누기에 사용).
- 학습 탭 문장은 모두 해요체로 통일(부제·개념 설명·구성도 설명·단계·단서). 단서 when은 "~면" 조건, then은 "~해요" 문장. 비교표 칸과 개념 이름은 제목·표라 명사형 유지.

## 8. 2026-11-27 변경
- 설계 화면 삭제 방식: 배치한 아이콘을 한 번 누르면 선택 + 빨간 × 버튼(Canvas `onNodeDelete`, CSS `.node-del`). ×를 누르면 삭제, 다시 누르거나 빈 곳을 누르면 선택 해제. 아래 막대의 "삭제" 버튼은 제거("여기서 연결"만 남음).
- 채점(틀린 곳 보기): 정답 화면의 "🔍 틀린 곳 보기" → 내 구성도에 표시(engine.ts `gradeDesign`).
  - 빨간 테두리·"!" = 정답에 없는 배치(서비스@영역 기준), 빨간 실선 = 정답에 없는 연결.
  - 빨간 점선 아이콘 "빠짐: 서비스" = 정답 영역에 빠진 서비스, 빨간 점선 = 빠진 연결(양 끝이 있을 때만 그림, 없으면 패널에 글로 표시).
  - 설계를 고치면 바로 다시 채점됨. "채점 끄기"로 해제. 시뮬레이션 중에는 표시 안 함.
  - 아무것도 배치하지 않고 누르면 알림 창(Designer `notice`)으로 "아직 배치된 서비스가 없어요." 안내.
- 서비스 삭제 시 그 서비스에 붙은 선도 함께 삭제(11-27 잠시 넣었던 "한쪽 끝만 남은 선 유지"는 사용자 요청으로 되돌림. engine.ts `isLoose` 등은 예전 저장분 표시·정리용으로만 남음).
- 선 누르기(일반·연결 모드 모두): 사용자가 그은 선(고정 선 제외)을 누르면 파란 강조 + 가운데 × 버튼(Canvas `onEdgeTap`/`onEdgeDelete`, CSS `.edge-hit`·`.edge-del`). 아래 연결 목록 칩으로도 삭제 가능. 연결 모드에서 이미 연결된 두 요소를 다시 이으면 선 삭제(× 와 둘 다 가능). 연결 모드에서 출발로 누른 서비스에도 × 가 떠서 삭제 가능(Canvas canDel = selectedNode 또는 connectFrom).
- 다시 하기(퀴즈만·구성도만): 한 번이라도 완료한 프로젝트 카드 아래에 "다시 하기 [🧠 퀴즈] [🧩 구성도]" 버튼(Home `practice-row`).
  - Play `only` 속성으로 해당 단계만 진행. 진행 중 프로젝트(이어하기 세션)는 저장·삭제하지 않음.
  - 기록은 Progress `practices`(새 선택 필드, v1 키 그대로). 완료 수·별점·승급·연속 학습에는 반영 안 함. 기록 탭 내역에는 "퀴즈만/구성도만"으로 표시.
  - 보상: 직급 기본 골드 × `PRACTICE_RATE`(퀴즈 20%, 구성도 30%), 해설·정답을 보면 × `PRACTICE_PEEK_RATE`(절반). 같은 날 같은 프로젝트·같은 종류 반복은 0G. (rewards.ts에서 조정)

## 9. 자동 업데이트 (2026-11-27)
- 아이폰 홈 화면 앱은 내렸다 다시 열면 예전 화면을 이어서 보여 주므로, 새 버전 확인 기능을 넣음.
- `vite.config.ts`: 빌드마다 버전 값(`__BUILD__`)을 앱에 넣고 같은 값을 `dist/version.json`으로 내보냄(단일 파일 미리보기 빌드에는 없음).
- `src/update.ts`: 앱을 열 때·다시 화면에 보일 때 `version.json`을 캐시 없이 확인. 다르면 `?v=새버전` 주소로 새로고침(캐시된 index.html 회피, 같은 버전으로는 한 번만 시도).
- `App.tsx`: 프로젝트·에피소드 진행 중에는 기다렸다가 메인/목록/결과 화면으로 나오면 새로고침. 기록(localStorage)은 그대로 유지.

## 10. 사무실 탭 (2026-11-27, 예전 "선물" 탭 대체)
- 하단 네 번째 탭 "사무실"(아이콘: 픽셀 책상 `icon_desk`). 관리자 PIN 잠금은 사용자 요청으로 제거(PinLock.tsx·scripts/pin-hash.ts는 `unused/`로 옮김).
- 화면: `components/Office.tsx`. 배경은 `assets/office.webp`의 가운데 1040×810만 보이게 자르고, 동료 3명과 가구·기념품은 각각 따로 올린 요소(좌표는 `data/office.ts`, 원본 픽셀 기준).
- 동료(케이·변의주·니콜라스)를 누르면 아래 패널: 초상화, 이름, 직책, 전문 분야, 팀워크 막대(블루→민트), 단계 배지, 대사, [이야기하기] [간식 나누기], 관계 보상.
- 팀워크(= 예전 호감도): 간식 점수(Progress.gifts) + 이야기하기(동료별 하루 1번 +3, Progress.talks) + 함께한 프로젝트 완료(완료 수에 반영된 1회마다 +3, 대화·퀴즈에 등장한 동료). 단계 구간 0·50·150·300은 예전과 같고 이름만 첫 인사/익숙한 동료/믿음직한 동료/최고의 파트너.
- 간식: rewards.ts `SNACKS`(허브티 추가). 화분·책·만년필·티켓은 `legacy`로 예전 기록 계산에만 사용. 변의주 취향은 허브티·귤·디저트로 변경.
- 관계 보상: 단계별 동료 에피소드(기존 3편), "믿음직한 동료"에서 동료 소품 기념품, 세 명 모두 "믿음직한 동료"면 팀 사진 액자.
- 꾸미기: 지정 자리 교체 방식. 자리(SLOTS): 바닥 러그, 전시 선반, 창가 화분, 커피 코너, 책상 조명, 라운지 코너 + 선반 위 전시 3자리(선반을 누르면 탭으로 고름). 자리 선택 → 보유 아이템 → 장면 미리보기 → 배치 완료. Progress.placed에 저장(없으면 DEFAULT_PLACED).
- 상점: 가구는 골드로 구매(Progress.purchases, 골드 사용에 포함). 기념품은 살 수 없고 성과로 받음(store.ts `earnedMementos`: 첫 완료, 별 3개, 10건, 7일 연속, 주니어·시니어 승급, 올 클리어, 동료 소품, 팀 사진).
- 픽셀 아트: `scripts/office-art.py`(파이썬)로 `src/data/officeArt.ts` 생성. 그림을 고치면 `python3 scripts/office-art.py` 실행(미리보기 /tmp/office-art.png).
- 예전 `components/Gifts.tsx`는 `unused/`로 옮김.
- 니콜라스(동기)는 "야"라고 부르지 않음("동기야" 등으로).

### 10-1. 아이소메트릭 방으로 변경 (2026-11-27)
> 2026-12-18에 바뀜: 그림은 `scripts/office-room.ts`로 만듭니다. 22절을 보세요.
- 사무실 장면을 단순한 아이소메트릭 픽셀 방으로 교체(요소가 많은 사진풍 배경에서는 배치가 잘 안 보인다는 피드백).
- `scripts/office-room.py`가 방(`src/assets/office/room.png`)과 가구 아이소 그림(`src/assets/office/<가구id>.png`), 크기·기준점(`src/data/officeSprites.ts`)을 만든다. 방·가구를 고치면 이 스크립트만 다시 실행.
- 좌표: 바닥 (x, y, z) → 그림 픽셀 (OX + 2x − 2y, OY + x + y − z). x는 오른쪽 벽 방향, y는 왼쪽(창문) 벽 방향. 방 크기 64×76, 벽 높이 56.
- `data/office.ts`의 DESKMATES·SLOTS·FIXTURES가 바닥 좌표. 책상+의자는 고정 가구(FIXTURES), 책상 조명은 책상 위(z=15), 기념품은 선반 위(z=20).
- 캐릭터·가구·방이 모두 같은 픽셀 크기라 겹침 순서는 x+y(가구는 그림별 front 값 더함)로 정한다. 기념품(officeArt.ts)과 화분 잎만 앞모습 그림.
- 확대·축소(`components/useZoom.ts`): 두 손가락 핀치(1~2.6배), 확대 중 한 손가락 끌기 이동, [+][−][⤢] 버튼, PC는 마우스 끌기·트랙패드 핀치. 배율 1일 때 한 손가락은 평소처럼 페이지 스크롤. 끌거나 핀치한 직후의 클릭은 무시. 이름표는 `--zs`로 크기 유지.

## 11. 화면 다듬기 (2026-11-27)
- 홈·프로젝트·학습·기록을 시안처럼 전면 개편했다가 사용자 요청으로 되돌림(기존 배치 유지가 원칙). 플레이어(신입 아키텍트) 캐릭터 얼굴은 쓰지 않음.
- 기존 배치에서 다듬은 것: 카드 테두리·아래 그림자, 진행 막대(블루→민트), 숫자 강조, 다음 추천 노란 시작 버튼, 프로젝트 카드의 고객 얼굴(p-ava), 노트 아이콘 칸, 달력 색, 골드 표시, 하단 메뉴 선택 표시. CSS는 index.css 끝의 "화면 다듬기" 구역.
- 홈 "승급 보상" 카드(Home.tsx `RankRewards`): 주니어 승급·시니어 승급 트로피, 올 클리어 황금 구름의 진행(건수)·받음 여부, 다음 보상 강조. 누르면(사무실에 전시) 사무실로 이동.
- 개념 노트 검색(Study.tsx): 노트 제목·설명·개념 이름·개념 설명·서비스 이름·문제 속 단서에서 찾음(띄어쓰기·대소문자 무시).
- 사무실 아래 패널(꾸미기·상점·추천 가구)은 손잡이를 아래로 끌면(또는 누르면) 접힘 → 사무실만 보기: 장면이 남은 화면 높이를 채우고 방은 가로로 넘쳐 한 손가락으로 좌우 이동, 축소하면 방 전체가 보일 때까지 줄어듦(useZoom의 fill 모드). 아래 "꾸미기 · 아이템 상점 열기" 막대를 위로 끌거나 누르면 다시 펼침.
- 사무실 머리글은 body가 이미 안전 영역 여백을 주므로 추가 여백 없이 10px만.

## 12. 동료 에피소드 개편 (2026-11-27, 예전 "특별 에피소드")
> 2026-12-16에 바뀜: 지금 구조는 20절을 보세요. 아래는 예전 기록입니다.
- 동료별 3편(케이·변의주·니콜라스, 총 9편). id(lead-1 등)와 해금 조건(팀워크 50·150·300 = 익숙한 동료·믿음직한 동료·최고의 파트너)은 예전 그대로라 기존 해금·시청 기록이 이어짐.
- 주제: 신입 시절·프로젝트 경험·실수담·회사 일상·동료의 취미·팀의 성장(Episode.topic). 한 편 2~3분, 선택지 2개.
- 플레이어(나) 대사는 한 편에 0~2줄로 최소화. 선택지 버튼 문구가 곧 내 말이므로 고른 뒤 같은 말을 대사로 반복하지 않고 동료 반응부터 이어 감.
- 선택지: types.ts `Choice`(`{ choice: [{ label, lines }] }`)를 대사 목록에 넣으면 Talk가 버튼으로 보여 주고, 고른 쪽 대사를 그 자리에 끼워 넣은 뒤 이어서 진행. 어느 쪽을 골라도 끝까지 볼 수 있게 쓸 것. 에피소드는 "대화 넘기기" 없음(noSkip).
- 완료 = 끝까지 봄(Progress.seenEpisodes, 예전 기록 그대로). 중간에 "사무실로"로 나가면 기록 안 함. 다시 보기 가능.
- 보상: Episode.reward(사진·소품·액자) → office.ts가 MEMENTOS에 자동 추가(episode 필드), store `earnedMementos`가 seenEpisodes로 판정. 그림은 office-art.py의 ep_* (photo·cert·notebook·badge 함수).
- 동료 개성(Friend.quirk, 화면에는 표시하지 않고 대사·에피소드 작성 기준으로만 씀): 케이=핸드드립 커피에 지나치게 진심(저울·온도계, 원두 이야기가 길어짐, 설계 노트에 원두 기록), 팀장답게 업무·기본기는 유능하게(기본적인 것을 못하는 설정 금지) / 변의주=라우팅 전문가인데 길치, 매운 것 못 먹음, 다육이에 서비스 이름 / 니콜라스=뭐든 자동화하지만 자기 알람은 못 맞춤, 헬스·고단백 요리(결과는 종종 장애).

## 11. 계정·서버 동기화 (2026-11-27)
- 목적: 여러 사람이 각자 계정으로 기록을 쌓고(다음 단계: 명예의 전당 랭킹), 여러 기기에서 이어서 하기.
- 백엔드: Supabase(무료). 설정 절차는 `SERVER-SETUP.md`. 서버 파일은 `supabase/schema.sql`(테이블·RLS·함수), `supabase/functions/signup/index.ts`(가입 Edge Function).
- 로그인: 아이디+비밀번호. 아이디를 `아이디@users.cloud-quest.invalid` 이메일로 바꿔 Supabase 이메일 로그인 사용(메일 발송 없음). 가입은 초대 코드(Edge Function Secret `INVITE_CODE`)를 확인하는 `signup` 함수로만 가능(대시보드에서 일반 가입 끔).
- 아이디: 영문 소문자·숫자·_ 4~16자, 변경 불가. 닉네임 1~12자(변경 가능). 비밀번호 6자 이상(Supabase 인증 서버 최소값). 비밀번호 분실 시 관리자가 SQL로 재설정.
- 로그인은 선택. 연결 정보: `src/data/server.ts`(URL·Publishable 키, 비어 있으면 계정 UI 숨김). secret/service_role 키는 앱에 넣지 않음.
- 앱 코드
  - `src/cloud.ts`: 로그인·가입·로그아웃·닉네임/비밀번호 변경, 동기화, 화면 상태(`useCloud`). 저장 키 `cloud-quest-auth`(세션), `cloud-quest-account-v1`(이 기기 기록의 주인·서버 rev·업로드 대기). 기존 `cloud-quest-progress-v1`은 그대로.
  - `src/merge.ts`: 두 기기 기록 합치기(목록은 합집합, 완료 수·다시 하기 보상 표시는 시간순 재계산, 하루 목표·배치는 이 기기 값).
  - `src/components/Account.tsx`: 기록 탭 맨 위 계정 카드 + 로그인/가입/닉네임/비밀번호 시트, 홈 상단 계정 칩.
  - App `setProgress(p, { replace })`: 저장할 때마다 `noteLocalChange` 호출 → 2.5초 뒤 업로드. 초기화·백업 복원은 `replace: true`로 서버 기록을 통째로 교체(합치면서 되살아나지 않게).
- 동기화 규칙: 서버 `progress.rev`로 충돌 감지(`save_progress(data, base_rev, force)`가 rev가 다르면 null). 이 기기에 올릴 것이 없으면 서버 기록을 받아 오고, 있으면 합쳐서 올림. 처음 로그인: 서버 기록 없으면 기기 기록 업로드, 기기가 비어 있으면(출석만 있어도 빈 것으로 봄) 서버 기록 사용, 둘 다 있으면 합침. 다른 계정으로 로그인하면 이전 계정의 기기 기록은 `cloud-quest-progress-other-account`에 따로 보관하고 새 계정 기록으로 교체. 로그아웃해도 기기 기록은 남고, 로그아웃 중 기록은 다시 로그인하면 올라감. → 2026-12-18에 바뀜: 31절(로그아웃하면 기기를 처음 상태로 비움).
- 점검: `npx tsx scripts/test-sync.ts`(가짜 서버·두 기기로 10개 상황 점검). GitHub Actions에도 넣으려면 `.github/workflows/deploy.yml`의 check-answers 줄 아래에 `- run: npx tsx scripts/test-sync.ts` 추가(보호 파일이라 직접 수정 필요).
- 다음 단계: 명예의 전당(3분야 랭킹: 프로젝트 완료 / 사무실 꾸미기 / 동료 팀워크). 랭킹은 서버 `progress` 기록에서 집계하는 함수(security definer, 공개 필드만 반환)로 만들 예정.

## 12. 메인 홈 개편 (2026-11-27)
- 상단 고정 HUD(프로필·직급·다음 승급까지 막대 / 🔥 연속 학습 / 골드). 플레이어 얼굴은 넣지 않음(닉네임 첫 글자 또는 노트북 픽셀 아이콘).
- 라운지 장면(`assets/lounge.webp`, Home.tsx `LOBBY` 좌표로 동료 3명 배치, 누르면 사무실, 새 에피소드면 !) + 왼쪽 위 오늘의 목표, 오른쪽 위 랭킹·문의 게시판.
- 장면 아래 겹쳐 올린 의뢰 카드(`.mission`): 의뢰인 초상, 다음/진행 중 의뢰·직급, 제목, 의뢰처, 핵심 개념 태그, [개념 보기] [프로젝트 시작/이어하기].
- 그 아래 오늘의 할 일(출석·프로젝트 목표·동료와 이야기, 보상 없음) → 승급 보상 → 최근 7일.
- 사용자 피드백으로 뺀 것: 하단 메뉴와 겹치는 좌우 바로가기, 외곽선 큰 제목과 "의뢰처 · 개념 · 개념" 한 줄 문구, 아이소메트릭 미니 사무실(Office.tsx `OfficeMini`는 남아 있으나 미사용).
- 하단 메뉴 순서: 프로젝트 · 학습 · 홈(가운데, 노란 원형 `.bn-center`) · 사무실 · 기록.

## 13. 테스트 페이지 (2026-11-27)
- 테스트용 공개 저장소 `cloud-quest-test`(같은 GitHub 계정)에 `git-test.bat`으로 올림 → `https://<아이디>.github.io/cloud-quest-test/`. 같은 `deploy.yml`이 그 저장소에서도 빌드·배포.
- `git-test.bat`: 처음 실행 때 테스트 저장소 주소를 받아 `test` 원격으로 등록 → 변경을 커밋하고 `git push -f test HEAD:main`. 실제 저장소(origin)에는 올리지 않음. 확인 후 `git-save.bat`을 실행하면 같은 커밋이 실제 앱으로 올라감.
- `src/env.ts`: 주소에 `-test/`가 있으면 테스트 모드. 같은 계정의 GitHub Pages는 localStorage를 공유하므로 모든 저장 키 앞에 `test:`를 붙여 실제 기록과 분리(진행 기록·이어하기·계정 메타·로그인 세션·업데이트 시도). 실제 주소의 키 이름은 그대로. 홈 상단에 빨간 "테스트" 표시.
- 서버(Supabase)는 실제와 같은 프로젝트를 씀. 테스트 페이지에서는 테스트용 계정을 따로 만들어 쓰는 것을 권장(같은 계정으로 로그인하면 테스트에서 한 기록이 계정 기록에 합쳐짐).

## 14. 랭킹 (2026-11-27, 예전 기획명 "명예의 전당")
- 진입: 홈 라운지 오른쪽 위 "랭킹" 블록(로그인 시 설계왕 내 순위 표시) → App view `ranking` → `components/Ranking.tsx`.
- 분야·기준·칭호·프로필 이미지 설정: `src/data/ranking.ts`(CATEGORIES, PERIOD_LABEL, TITLES, AVATARS). 분야: 설계왕(완료 수에 반영된 완료 기록 수) / 사무실 금손(보유 가구+기념품 수) / 탕비실 인싸(세 동료 팀워크 합계). 집계 기간은 전체 기간만.
- 서버: `supabase/ranking.sql`(schema.sql 끝에도 같은 내용). profiles에 avatar·title·status_msg(40자), 프로필 직접 조회는 본인만(로그인 아이디 비공개), `get_ranking()`이 닉네임·이미지·칭호·상태메시지·분야 기록을 돌려줌. `save_progress(data, base_rev, force, stats)`: 저장할 때 `rank_stats`가 projects는 기록에서 직접 세고(2026-12-04부터 별 3개 완료만, 같은 날 같은 프로젝트 1번 — `supabase/ranking-3star.sql`). 동점은 그 점수에 먼저 도달한 사람이 위(`supabase/ranking-tiebreak.sql`): stats에 projects_at(완료 기록 ts로 계산)·office_at·teamwork_at(저장 시 점수가 바뀌면 갱신, 기존 기록은 마지막 저장 시각)을 저장하고 `get_ranking`이 함께 돌려줌. 화면 정렬은 `Ranking.tsx` rankBy: 점수 → 도달 시각 → 닉네임. 순위 숫자는 여전히 공동 N위. 설계왕 순위 밖(별 3개 0건)인 사람은 순위 '-'에 별 3개 미만 완료 수(projects2+projects1, 그날 최고 별점 기준)를 회색 '★1~2 n건'으로 표시(순위 밖 목록은 ★1~2 건수 많은 순, 미집계는 맨 아래). 최종 SQL은 `supabase/ranking-stars.sql`(앞의 두 파일 내용 포함), office·teamwork는 앱 값을 받되 기록으로 정한 상한(office ≤ 구매 가구 종류+본 에피소드+11, teamwork ≤ 간식 점수+대화 일수×3+전체 완료×9)을 넘지 못하게 함.
- 앱: store.ts `rankStats`(업로드 시 함께 보냄)·`ownedTitles`, cloud.ts `fetchRanking`·`updateProfile`.
- 순위: 기록 0은 "미집계(-)", 같은 기록은 공동 순위(1,1,3). 내 행은 초록 배경+"나". 1~3위는 작은 원형 금·은·동 배지. 상태메시지는 한 줄 말줄임, 프로필에서 전체. 입력값은 모두 일반 텍스트로 표시(React 이스케이프).
- 화면: 900px 이상은 왼쪽 목록·오른쪽 프로필, 그보다 좁으면 행을 누르면 아래 시트. 본인 프로필에만 "프로필 설정"(이미지 12종, 닉네임, 보유 칭호 중 대표 칭호, 상태메시지 0~40자, 저장·취소).
- 미리보기(데모 서버)는 예시 참여자 4명과 "예시 데이터" 안내를 보여 줌.
- 홈 상단: body가 이미 상태바 여백을 주므로 HUD는 margin-top으로 그 위까지 덮어 여백을 한 번만 둠. 홈에서는 html 배경을 남색(`html.home-dark`)으로 해 끌어내릴 때 흰 띠가 보이지 않게 함.

### 14-1. 랭킹 디자인 개편·동물 프로필 사진 (2026-11-27)
- 랭킹 화면: 상단 분야 칩 탭 → 분야별 질문형 제목(data/ranking.ts `QUESTIONS`)·기준·기간 → 색 띠 위 시상대(2위·1위·3위 카드, 왕관 배지, 분야별 띠 색) → "총 N명 참여 중" + 4위부터 목록 → 화면 아래 떠 있는 "나" 바(내 순위·기록, 누르면 내 프로필). 프로필 보기·설정은 모든 화면 크기에서 시트(넓은 화면은 가운데 창).
- 프로필 사진: 동물 픽셀 아바타 12종(고양이·강아지·토끼·곰·판다·여우·개구리·펭귄·햄스터·병아리·코알라·돼지). `scripts/animal-art.py`가 `src/data/animalArt.ts`를 생성(그림을 고치면 스크립트 수정 후 `python3 scripts/animal-art.py`). 컴포넌트 `components/AnimalAvatar.tsx`.
- 서버의 avatar 값이 동물 id가 아니면(예: 기본값 i_laptop) 사용자 id로 정해진 동물을 보여 줌(`animalFor`). 서버 SQL 변경 없음.
- 로그인하면 홈 상단 바 프로필도 내 동물 사진으로 표시.

### 14-2. 설계왕·프로필 설정 진입점·랜덤 닉네임 (2026-11-27)
- 분야 이름 "납품왕" → "설계왕"(제목 "누가 가장 많이 설계했을까?"), 칭호 "첫 납품" → "첫 설계"(id는 first_project 그대로).
- 프로필 설정 창을 `components/ProfileEditor.tsx`로 분리. 여는 곳: 랭킹의 내 프로필, 홈 상단 바 프로필(로그인 시, 로그인 전이면 기록 탭), 기록 탭 계정 카드(프로필 줄 또는 "프로필 설정" 버튼). 예전 "닉네임 변경" 창은 없앰.
- 랜덤 닉네임: `src/data/nicknames.ts`(꾸밈말 20 × 이름 20, 12자 이하). 프로필 설정과 가입 화면 닉네임 칸 옆 "🎲 랜덤" 버튼, 가입 화면은 처음부터 랜덤 닉네임이 채워져 있음.

## 15. 폰트 (2026-11-27)
> 2026-12-17에 바뀜: Galmuri는 쓰지 않습니다. 21절을 보세요.
- 본문: Pretendard Variable(OFL). `src/main.tsx`에서 `pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css`를 불러옴 → 화면에 나온 글자의 조각 파일(woff2 92개)만 받음.
- 포인트: Galmuri11 Bold(OFL, 픽셀 폰트) `src/assets/fonts/Galmuri11-Bold.woff2`, CSS 변수 `--font-pixel`. 짧은 제목·숫자·버튼에만 적용(index.css 맨 아래 "픽셀 포인트 폰트를 쓰는 곳" 선택자 목록). 긴 글(대화·퀴즈·노트)은 Pretendard.
- 라이선스 문서: `src/assets/fonts/OFL-Pretendard.txt`, `OFL-Galmuri.md`.
- 사용자가 넣어 둔 `fonts-src/`(G마켓 산스 OTF)는 쓰지 않음. .gitignore에 추가해 GitHub에 올라가지 않게 함.

## 16. 상태바 자리 (2026-11-27)
- 홈 화면 앱(black-translucent 상태바)에서 상태바 자리가 밝은 바탕이면 흰 공백처럼 보이고 시계 글자가 묻힘. index.css 맨 아래: html 배경 남색, `body::before`가 상태바 높이만큼 고정 남색 띠, 화면 바탕은 body.
- 자체 상태바 여백을 넣는 머리글(홈 HUD, 사무실 `.office-head`)은 margin-top으로 body 여백만큼 올려 겹침 방지. 스크롤 고정 머리글(`.play-head`, `.rk-head`)은 top을 상태바 높이로.
- 새 화면에 남색 머리글을 만들면 같은 규칙을 따를 것.

## 17. 팀 구성·교체 인물·연속 출석 칭호 (2026-11-27)
> 2026-12-16에 바뀜: 지금 구조는 20절을 보세요. 아래는 예전 기록입니다.
- 사무실·라운지 팀은 3명(`Progress.team`, `teamOf`/`setTeam`/`validTeam` in store.ts). 원년 멤버(lead·senior·peer) + 교체 인물 + 추가 동료 중에서 고름.
  - 팀장·선배·동기 자리(`cast.ts`의 `SEATS`)는 팀에 한 명씩만. 같은 자리 사람을 고르면 기존 사람과 바뀜.
  - `castOf(p)`: 팀 안의 교체 인물이 그 자리를 맡고, 팀에 없는 자리는 차보안·한서버·이코딩 중 해당 자리의 기본 멤버. App이 `castProject(project, castOf(progress))`로 넘겨 프로젝트 대화·퀴즈의 화자·말투가 바뀜. 대사 속 원년 멤버 이름도 지금 그 자리 사람 이름으로 바뀜. 동료 에피소드는 바꾸지 않음.
  - 사무실 `deskmates(team)`·홈 `LOBBY_SEATS`는 팀 순서대로. "동료와 이야기하기" 퀘스트·새 에피소드 점은 팀 기준. "👥 팀 구성" 버튼은 동료가 3명보다 많을 때만.
  - 교체 인물의 프로젝트 팀워크: 자기 자리가 나오는 프로젝트 완료를 함께한 것으로 침. 팀 사진 액자·칭호 "팀의 신뢰"는 원년 멤버 기준.
- 교체 인물 추가: `characters.ts` CHARS(외형) → `cast.ts` ALTS `{ id, seat, voice }` → `friends2.ts` Friend(에피소드 3편, 보상 `ep_<id>1..3`) → `scripts/office-art.py` 보상 그림.
  - `voice`: 그 자리 프로젝트 대사를 그 사람 말투로 다시 쓴 것(내용은 같게). 키는 `lineKey()` 형식, 원문 목록은 `npx tsx scripts/seat-lines.ts lead|senior|peer`. 없는 줄은 원래 대사.
  - 추가 동료(프로젝트에 안 나오는 사람)는 ALTS 없이 CHARS + friends2.ts + 보상 그림만.
  - 에피소드 원칙: 회사 일상 코미디 + 가벼운 AWS 개념. 연애 요소 금지, "나" 대사 최소화, 실존 작품 캐릭터 외형·설정 사용 금지.
- 현재 교체 인물: 이예거(`yeager`, 동기 자리) — 행동파·승부욕·동료애, 팀 앞에선 직설적 존댓말·동기에겐 반말. 대사 `voice-yeager.ts`(동기 대사·퀴즈 39줄). 에피소드에 리바희·한지애가 함께 나옴.
- 한지애(`jiae`, 선배 자리) — 털털하고 장난기 있는 연구개발 리더, 반말, 새 기술 좋아함. 대사 `voice-jiae.ts`(선배 대사·퀴즈 77줄). 외형 옵션 `lowpony` 머리·`softGlasses`·`smirk` 추가.
- 리바희(`bahee`, 팀장 자리). 짧고 담담한 반말(무례하지 않게), 깐깐하고 청결에 까다롭지만 챙겨 줌. 외형: 검은 가운데 가르마 앞머리(`curtain`), 가는 눈(`narrow`), 창백한 피부. 대사 `voice-bahee.ts`(팀장 대사 64줄 전부). 외형 옵션 `curtain` 머리·`narrow`·`rolled`·`watch`·`mug`·`tired`·`brow`(pixel.ts)는 리바희 때 추가.
- 제이크(`jake`, 팀장 자리, 2026-12-13). 밝고 다정한 골든리트리버형, 장난기 많고 승부욕 강한 노력파. 밝은 존댓말에 짧은 영어 표현을 섞음(사용자 요청, 축약형 따옴표는 ’ 사용). 외형(사용자 요청으로 수정): 검은 `parted` 머리(살짝 옆 가르마, 귀 덮는 옆머리)·진갈색 집업 재킷·베이지 니트·검은 `belt`·연청 바지. `parted` 머리와 `belt` 옵션은 제이크 때 pixel.ts에 추가. 대사 `voice-jake.ts`(팀장 대사 73줄 전부). 간식 취향 치킨·편의점 간식·에너지 드링크(싫어하는 간식 없음), 선물 취향 야구·콘서트·책·헤드폰. 에피소드 3편(탁구 대진표/레고 멀티 AZ 실수담/경쟁 제안 회고), 한지애·이예거 동반 대사 있음. 사용자가 준 실존 인물 사진·실명·개인 정보는 쓰지 않았음(이름·성격 키워드만 반영한 오리지널).
- 양정원(`jungwon`, 선배 자리, 2026-12-13. 표시 이름 정원→양정원 변경). 플레이어보다 어린 선배, 영리하고 현실적인 노력파. 평소엔 장난·애교, 업무에선 냉철·단호, 중재를 잘함. 깍듯한 존댓말. 외형: 검은 `center` 머리(사용자 요청으로 갈색→흑발)(가운데 가르마)·흰 셔츠 위 남색 `vneck` 니트·남색 바지. `center`·`vneck` 옵션은 정원 때 pixel.ts에 추가. 대사 `voice-jungwon.ts`(선배 대화 45줄, 퀴즈 질문 41줄은 조건 보호를 위해 원문). 간식 취향 디저트·딸기라떼·감귤, 선물 취향 화분·헤드폰·콘서트. 에피소드 3편(예비 우산 이중화/'막내님' 실수담과 IAM 역할/배포 일정 중재), 제이크·이예거 동반 대사. 사용자가 준 실존 인물 실명·사진·경력은 쓰지 않음(이름은 '정원'만).
- 김선우(`sunwoo`, 동기 자리, 2026-12-13. 표시 이름 선우→김선우 변경). 밝고 리액션 큰 햇살형, 장난·애교 많지만 연습할 땐 진지한 노력파. 외형: 밝은 갈색 `shag`·`blush`·흰 긴소매 티. 대사 `voice-sunwoo.ts`(동기 대화 14줄 새로 씀, 퀴즈 34줄은 원문 문장 앞에 짧은 한마디만 붙여 조건·수치 그대로). 간식 취향 허브티·치킨·디저트, 선물 취향 헤드폰·콘서트·키보드. 에피소드 3편(사진 3만 장과 S3 수명 주기/공포 영화 밤과 예산 알림/발표 리허설), 제이크·정원 동반 대사. 실존 인물 실명·사진은 쓰지 않음(이름은 '선우'만).
- 연속 출석 칭호: `longestAttendance(p)` 기준. att3 작심삼일 돌파 · att7 일주일 개근 · att14 2주 개근러 · att30 한 달 개근왕.
- 사무실 머리글(`.office-head`)은 body가 상태바 여백을 주므로 위로 끌어올리지 않음.


## 18. 기본 멤버 변경 (2026-11-27)
> 2026-12-16에 바뀜: 지금 구조는 20절을 보세요. 아래는 예전 기록입니다.
- 기본 멤버: 차보안(`boan`, 여자 팀장) · 한서버(`server`, 남자 선배) · 이코딩(`coding`, 여자 동기).
- 이름·성별·IT 개그 만화 분위기·배지 없음은 사용자 확정 사항. 차분한 확인 담당 / 그림으로 설명하는 선배 / 체크리스트 동기로 개성을 구분.
- 신규 `emptyProgress()`는 `DEFAULT_TEAM`을 명시적으로 저장한다. `src/data/team.ts`가 기본 팀·자리의 단일 기준.
- 기존 팀 선택은 유지한다. `team` 없는 옛 로컬 기록·백업·서버 데이터는 케이·변의주·니콜라스로 해석한다. 새 기기 로그인에서는 서버의 팀 선택을 먼저 복원한다.
- 팀 구성의 “기본 멤버로 변경”은 차보안·한서버·이코딩을 바로 저장한다. 별도 기본 멤버 배지나 “다른 동료” 구분은 만들지 않는다.
- 새 기본 동료 정보: `src/data/friends-default.ts`. `rewards.ts`의 FRIENDS 맨 앞에 연결. 사용자 요청으로 기본 멤버 3명의 에피소드·에피소드 보상은 전부 제거함(`episodes: []`). 평소 대화·간식·프로젝트 대사·팀워크는 유지.
- 프로젝트 대사: `voice-boan.ts` 64줄, `voice-server.ts` 77줄, `voice-coding.ts` 39줄. 퀴즈는 원문 그대로이며 모든 수치를 유지한다. `cast.ts`의 ALTS에 각각 자리 등록.
- `cast.ts`는 이름 교체 시 조사도 보정한다(예: 케이가 → 차보안이, 니콜라스는 → 이코딩은). 각자의 동료 에피소드는 교체하지 않는다.
- 기존 케이·변의주·니콜라스 전용 기념품·팀 사진·칭호 조건과 저장 id는 유지한다. 화면의 “원년 멤버” 문구는 이름으로 풀어 쓴다.
- 추가 검사: `npx tsx scripts/test-default-team.ts`. 신규/기존 기록·백업·팀 변경·180줄 대사·퀴즈·이름 조사·기본 멤버 에피소드/보상/그림 부재·기존 동료 에피소드 유지 확인. `test-sync.ts`에 서버 팀 유지 2건 추가.
- 현재 작업 환경에서 npm 다운로드가 DNS 오류로 실패해 전체 TypeScript·lint·Vite 빌드는 실행하지 못했다. Node 26의 타입 제거 기능으로 정답 검사와 기본 팀 데이터 검사를 통과했고, UI/실서버 라이브러리를 금지한 로더에서 가짜 백엔드 동기화 12개 시나리오를 통과했다.
- 픽셀 렌더러(drawLook)의 확대·홈 규격(58×92px)·라운지 배치 미리보기는 확인했다. 실제 앱 전체 화면은 아직 확인하지 않았다. 기본 멤버 에피소드는 제거되어 수동 완주 대상이 아니다.

- 2026-11-28 사용자 수정 요청: 기본 멤버 세 명의 에피소드 9편과 관련 보상 그림 9개 전부 제거. 팀 구성에서 에피소드 0/0은 표시하지 않으며, 보상 없는 프로필은 “팀워크 단계”로 표시. 다른 동료의 에피소드는 그대로 유지.


## 19. 문의 게시판 (2026-11-28)
- 홈 랭킹 바로 아래 “문의 게시판” 버튼 → App view `board` → `components/InquiryBoard.tsx`.
- 포스트잇 색상 6종·유형(문의/건의/오류 제보)·검색/내 글·글쓰기·댓글·본인/운영자 삭제·관리자 답변/접수상태 제공. 레퍼런스는 분위기만 참고하고 CSS로 그렸음.
- 데이터 타입·입력 검증: `src/data/board.ts`. API 호출: `src/board.ts`, 기존 `cloud.ts`의 로그인 세션을 재사용하는 `callBoardRpc`.
- 비밀글은 글쓴이·관리자만 목록/본문/검색 조회. 비밀 댓글은 댓글쓴이·글쓴이·관리자만 조회. 댓글 수는 조회 가능한 댓글만 집계. 비밀글에 달린 댓글은 부모 글의 권한도 만족해야 함.
- DB: `supabase/board.sql`. 관리자 테이블·글·댓글 RLS 및 테이블 직접 쓰기 금지. 쓰기 RPC는 로그인 토큰으로 작성자 결정, 관리자는 DB 등록만 허용. 모든 definer 함수는 고정 search_path. 글/댓글 등록 요청 ID로 재전송 중복 방지.
- 비밀글/댓글/입력 초안은 로컬 저장하지 않음. 계정 변경 시 컴포넌트 상태를 분리하고 이전 계정의 비동기 응답은 버림. 기존 CloudState.userId는 현재 세션 uid를 우선 사용하도록 보정.
- 관리자용 SQL: `supabase/board-admin.sql`. 닉네임이 아닌 로그인 아이디를 받아 지정. 사용자는 “내 계정”을 원하지만 실제 로그인 아이디는 아직 제공되지 않았으므로 특정 계정을 임의로 지정하지 않았음.
- 안내: `BOARD-SETUP.md`. 실제 권한 회귀 SQL: `supabase/tests/board-access.sql`. 앱 입력/SQL 구성 검사: `scripts/test-board.ts`. 배포 검사에 test-board 추가.
- 검증: 실제 React 컴포넌트+예시 API로 모바일/PC·작성/실패 후 재시도/동일 nonce·비밀 댓글·계정 전환/늦은 응답·운영자 답변/상태·로그인 안내 확인. 실제 RPC 전송 코드도 테스트 클라이언트로 검사. 예시 데이터·테스트 하네스는 배포 파일에 포함하지 않음.
- TypeScript 6/설치 React 타입으로 소스 검사 통과. Supabase/Vite/ReactDOM 일부 선언은 검사 환경용. 원본 의존성을 npm에서 받지 못해 원본 구성의 Vite 빌드/lint는 미실행. 기존 동기화·기본 팀·정답 검사 통과.
- 실제 Supabase SQL 및 권한 검사는 아직 실행하지 않았음. 화면 검사와 SQL 정적 검사 통과를 실제 DB 권한 검증 완료로 표현하지 말 것. 서버 연결 후 별도 권한 SQL과 다른 계정들로 재확인 필요.
- 원본 폴더 쓰기 제한으로 별도 작업본에 작성. 변경 파일 ZIP의 apply-update.bat을 사용자가 실행해야 원본에 반영됨. AI는 push하지 않음.

## 2026-12-06 사무실 자유 배치
> 그림 만드는 방법은 2026-12-18에 바뀜(22절).
- 방을 넓혔습니다(바닥 64×76 → 100×108, 벽 높이 56 → 60). `scripts/office-room.py`가 방·가구·벽 장식 그림과 `officeSprites.ts`를 만듭니다.
- 정해진 자리에서 바꾸던 방식 → 물건마다 위치를 저장하는 자유 배치. 저장 키는 그대로이고 `Progress.layout`(물건 id → 위치)이 추가됐습니다. `layout`이 없는 옛 기록은 `placed`에서 자동으로 옮깁니다(`officeLayout.ts` `layoutFromLegacy`).
- 물건 종류(`office.ts` `kind`): 바닥 가구(floor), 러그(rug), 벽 장식(wall), 책상·선반 위 소품(small: 스탠드·기념품). 겹침·범위 판정과 끌기 좌표 변환은 `src/data/officeLayout.ts`.
- 벽 장식 7종 추가(메모 게시판은 기본 제공). 벽 그림은 앞모습 PNG를 화면에서 skewY ±26.565°로 벽에 맞춥니다.
- 옮기기: 사무실 화면 어디서든 물건을 0.42초 꾹 누르면 들어 올려지고(꾸미기 자동 시작) 그대로 끌어서 놓습니다. 짧게 끌면 화면 이동, 꾸미기 중 짧게 누르면 물건 위에 [↔ 돌리기][🗑 삭제][✓] 버튼. 삭제는 사무실에서 빼서 보관함으로(구매 기록은 유지). 겹치는 곳에 놓으면 원래 자리로. 고정 책상과 동료 자리는 옮기지 않습니다.
- 상점: 사기 전에 "미리 놓아 보기"로 사무실에 놓아 본 뒤 "사서 배치". 미리보기는 저장되지 않습니다.
- 2026-12-06 추가: 동료도 꾹 눌러 옮길 수 있음(배치에 'mate:<동료id>' 키로 저장, 옮긴 적 없으면 DESK_SEATS 기본 자리). 동료는 돌리기만 되고 삭제는 없음. 짧게 누르면 예전처럼 대화 패널.
- 러그 크기 24×28 → 36×44. 상품 20종 추가(선인장, 스탠드 조명, 미니 냉장고, 음료 자판기, 서버 랙, 키 큰 책장, 카페 테이블, 2인 소파, 안마의자, 라벤더·원형 러그, 벽 달력, 세계 지도, 모니터링 대시보드, 미니 선인장, 책 더미, 러버덕, 탁상 선풍기). 새 가구의 바닥 크기는 officeLayout.ts FOOT.
- 2026-12-06 추가: 업무 책상도 옮기기·돌리기·삭제(보관함) 가능(물건 id desk_main). 예전 'desk' 호스트 기록은 desk_main으로 바꿔 읽는다. Progress.layoutVer가 2 미만인 배치에 책상이 없으면 예전 자리(8,38)에 넣고, 2부터는 없으면 보관한 것으로 본다(setPlacement가 2로 저장). 키 큰 책장·미니 냉장고 위에도 소품을 올릴 수 있다.
- 2026-12-06 크리스마스(그림은 2026-12-18에 바뀜, 24절): src/data/season.ts의 SEASON='christmas'면 홈 라운지가 assets/lounge-xmas.webp(scripts/xmas-lounge.py가 원본 위에 트리·선물·전구·리스·창밖 눈을 덧그림) + CSS 눈(.lobby-snow). 원본 lounge.webp는 그대로이며 SEASON='none'으로 바꾸면 원래대로. 책상 소품 러버덕은 상품에서 뺐고, 대신 바닥 가구 '크리스마스 트리'(xmas_tree, 식물 묶음, 350G)를 넣음(mini_tree·rubber_duck 그림은 남아 있지만 쓰지 않음).


## 20. 동료 3명 고정·꾸미기·선물 개편 (2026-12-16) — 12·17·18절의 팀 구성·그룹·에피소드 내용보다 우선
- 동료는 팀장(`lead`)·선배(`senior`)·동기(`peer`) 자리마다 1명. 팀 구성 시트와 그룹, 동료 에피소드 27편, 에피소드·동료 소품 기념품을 없앰.
- `src/data/mates.ts`: 자리별 성격 4가지(`PERSONAS`, id는 예전 인물 id 그대로), 머리 19종·옷 9종·색·눈매·볼터치·소품 목록, 저장값 검사(`cleanLook`·`buildMates`).
  - 저장: `Progress.mates[자리] = { name, gender, persona, look, at }`. 없으면 예전 팀 선택과 상관없이 차보안(여자)·한서버·이코딩이 기본(2026-12-17). 팀장 성격 `lead`는 커피 애호가형에서 칭찬 스티커형으로 바뀜(id 유지). 두 기기 합치기는 자리별로 `at`이 나중인 쪽(merge.ts).
  - 예전 인물의 `characters.ts` 외형, `voice-*.ts` 말투, `friends*.ts` 대화·취향은 성격 데이터로 계속 쓴다.
- 화면: `components/MateEditor.tsx`(사무실 "👥 동료 꾸미기", 동료 패널 "✏️ 꾸미기"). 아래 "저장"은 지금 고른 자리 한 명만 저장하고 창은 열린 채로 둔다(저장 안 한 자리에는 •, 한꺼번에 저장은 없음).
- 프로젝트 대화: `castProject(project, mates)`가 성격의 말투와 정한 이름으로 바꿈. `who`는 자리 id 그대로, 외형은 `components/chars.ts`의 `CharsContext`.
- 팀워크: 자리 기준. 예전 같은 자리 사람들의 선물·대화 기록을 합쳐 계산하므로 성격·외모를 바꿔도 줄지 않음.
- 선물: `components/GiftPanel.tsx`. 오늘 먹고 싶은 간식(`wishOf`, 날짜·성격으로 정해짐)을 주면 +10, 좋아하는 간식 +10·선물 +20, 감점 없음. 간식·선물 합계 27종, 선물 도감.
- 공동 기념품(office.ts `team: true`): `t_drip`(셋 다 50), `t_plant`(8종류 나누기), `team_photo`(셋 다 150), `t_flag`(셋 다 300).
  - 기념품 총수는 11개를 넘기지 말 것. 서버 SQL의 사무실 점수 상한이 "구매 가구+본 에피소드+11"이라 넘기려면 SQL도 고쳐야 함.
- `seenEpisodes`·`team`은 예전 기록을 읽기 위해 남겨 둠(지우지 않음).
- 성격 추가: characters.ts 외형 → voice 파일 → cast.ts ALTS → friends2.ts → presents.ts 취향 → mates.ts PERSONAS.
- 검사: `npx tsx scripts/test-mates.ts`(예전 test-default-team.ts 대체, GitHub Actions에도 연결).
- 바꾸기 전 원본: `unused/character-groups-backup-20261216/`. `scripts/office-art.py`는 officeArt.ts와 같게 고쳤지만 이 PC에 파이썬이 없어 실행해 보지 못함.

## 21. 화면 다듬기: 폰트·매끈한 그림 (2026-12-17) — 15절의 Galmuri 내용보다 우선
- 배치와 기능은 그대로 두고 폰트, 색, 테두리, 그림자, 그림 테두리만 바꿈.
- 폰트: 본문 Pretendard, 제목·숫자·버튼 Wanted Sans Variable(OFL, npm `wanted-sans`, 글자 조각만 불러옴). CSS 변수 `--font-title`(예전 `--font-pixel`). 쓰는 곳은 index.css "제목 폰트를 쓰는 곳". 라이선스 `src/assets/fonts/OFL-WantedSans.txt`.
- 그림: 매끈하게 다듬던 것은 사용자 요청으로 되돌림. 캐릭터(pixel.ts)·동물·기념품·사무실 그림(`src/assets/office/`)은 원래 도트 그대로 또렷하게 보여 준다. 다듬기 코드는 `unused/smooth-art-20261217/`에 보관.
- 마무리 스타일은 index.css 맨 끝 "세련된 마무리(2026-12-17)" 구역에 모아 둠.
- 바꾸기 전 원본: `unused/polish-backup-20261217/`(Galmuri 폰트 포함).

## 22. 사무실 그림 새로 그리기 (2026-12-18) — 10-1절의 그림 생성 내용보다 우선
- 콘셉트 "따뜻한 원목 스튜디오": 크림색 벽, 밝은 원목 바닥, 둥근 가구, 새 캐릭터와 같은 자줏빛 어두운 외곽선과 4~5단 명암. 방·가구·벽 장식·기념품 57개를 모두 새로 그림. 물건 id·가격·바닥 크기·저장 형식은 그대로.
- 생성: `npx tsx scripts/office-room.ts [미리보기.png]` → `src/assets/office/*.png`와 `src/data/officeSprites.ts`(직접 고치지 않음). 파이썬은 필요 없음.
  - `scripts/office/engine.ts`(입체 도형을 도트로 바꾸는 부분), `furniture.ts`(바닥 가구·소품·기념품), `wall.ts`(벽 장식).
  - 방 좌표 1칸 = 도트 2개, PNG에는 도트 하나를 3×3으로 저장. 그래서 사무실 그림만 CSS `image-rendering: auto`를 쓴다(index.css 맨 끝). `pixelated`로 바꾸면 줄어들 때 도트 굵기가 들쭉날쭉해진다.
- 동료 크기: Office.tsx `mateBox`. 휴대폰 폭 375에서 키 44 → 50px, PC에서는 약 1.25배. 기본 자리는 office.ts `DESK_SEATS`.
- 기념품은 사무실·상점·공동 기념품·홈 승급 보상에서 새 그림(`ItemArt`). officeArt.ts 그림(`PixelArt`)은 메뉴·골드·랭킹 아이콘에만 쓴다.
- 얼굴 "한쪽 미소": `Look.sideSmile`(mates.ts PROPS, art/avatar.ts). 기존 미소(`smirk`)와 둘 중 하나만 고를 수 있음.
- 예전 그림·생성 스크립트: `unused/office-art-backup-20261218/`.

## 23. 프로필 캐릭터 얼굴·화면 색 (2026-12-18) — 14-1절 프로필, 16절 남색 배경 내용보다 우선
- 프로필 사진: 동물 12종은 그대로 두고, 끝의 "+ 캐릭터"로 얼굴을 직접 만든다(`components/FaceMaker.tsx`). 동료 얼굴이나 랜덤에서 시작할 수 있음. 게임 속 대화·장면에는 여전히 플레이어 얼굴을 넣지 않음.
  - 저장: 서버 SQL은 바꾸지 않음. `profiles.avatar`에 `f1_`로 시작하는 24자 글자로 저장(`data/face.ts` `encodeFace`/`decodeFace`). 서버 제한이 24자라 항목을 더 늘릴 자리가 없음. `HAIRS`·`SKINS`·`EYES`·`BROWS`·`OUTFITS`는 뒤에만 추가할 것(순서가 바뀌면 저장된 얼굴이 달라짐, test-mates.ts가 검사).
  - 프로필 사진은 어디서나 `ProfileAvatar`(AnimalAvatar.tsx)로 보여 준다. 예전 버전 앱에서는 캐릭터 얼굴 대신 정해진 동물이 보임.
  - 머리·얼굴·상의 고르기는 `components/LookPanels.tsx`에 모아 동료 꾸미기와 함께 씀.
- 화면 색: 자줏빛 나무색으로 바꿨다가 같은 날 사용자 요청으로 파란 분위기로 되돌려 다듬음(`--navy: #1c2c57`, `--accent: #3563d9`, 바탕 연한 하늘빛). 상단 바·하단 메뉴는 index.css 끝 "상단 바·하단 메뉴(2026-12-18): 맑은 파랑" 구역. 아이폰 상태바 글자가 흰색이라 상단 바는 어두운 색을 유지해야 함.
- 하단 메뉴·홈 랭킹 트로피 아이콘: `npx tsx scripts/nav-icons.ts` → `src/assets/nav/*.png`.
- 바꾸기 전 색: `unused/theme-backup-20261218/`, 자줏빛 시안: `unused/theme-plum-20261218/`.

## 24. 홈 크리스마스 장식·추천 가구 (2026-12-18)
- 홈 장식(트리·선물·전구 줄·리스)을 사무실 가구와 같은 그림체로 새로 그림. `npx tsx scripts/xmas-lounge.ts` → `src/assets/xmas/decor.png`(장식), `lights-a/b.png`(번갈아 반짝이는 불빛).
  - 예전처럼 라운지 그림에 합치지 않고, 같은 비율의 투명 그림을 `lounge.webp` 위에 겹친다(Home.tsx `.lobby-xmas`). 켜고 끄는 것은 그대로 `src/data/season.ts`의 `SEASON`.
  - 예전 그림·스크립트: `unused/xmas-20261206/`.
- 사무실 "추천 가구": 사용자가 아직 없는 상품 중 가격대(180G까지 / 300G까지 / 그 위)마다 하나씩 무작위 3개. 사무실에 들어올 때마다 바뀌고, 어떤 가격대를 다 샀으면 남은 상품으로 채움(`office.ts` `recommendFurniture`, 검사는 test-mates.ts).

## 25. 아이폰 앱(TestFlight) (2026-12-18)
- Capacitor 8로 `dist`를 감싼다. 설정 `capacitor.config.json`, Xcode 프로젝트 `ios/`(Bundle ID `com.planetxsoft.cloudquest`, 아이폰 전용·세로 고정). 사용자 안내는 `TESTFLIGHT-SETUP.md`.
- 빌드·업로드: `.github/workflows/testflight.yml`(수동 실행만, macos-26). 서명 없이 archive한 뒤 `-exportArchive`에서 App Store Connect API 키로 클라우드 서명·업로드. 키는 GitHub Secrets에만 둔다. **아직 실제로 실행해 보지 않음.**
- Capacitor 9는 Xcode 27이 필요해 8을 씀.
- 앱 안인지 구분: `env.ts` `IS_APP`(주소가 `capacitor:`). 백업은 내려받기 대신 공유 창, 자동 새로고침(update.ts)은 동작하지 않음, 웹 푸시는 지원 안 됨.

## 26. 공지사항·사무실 갈색 (2026-12-18) — 23절의 사무실 색, 25절의 웹 푸시 내용보다 우선
- 1:1 채팅과 메시지 푸시 알림을 없앰(코드·SQL·함수 원본은 `unused/chat-20261218/`). 서버의 채팅 테이블은 그대로 둠. 예전 기기에 남은 `push-worker.js`는 `update.ts` `retireMessageWorker`가 해제함.
- 공지사항: 홈 라운지 왼쪽 위 종 모양 버튼 → App view `notices` → `components/Notices.tsx`. 안 본 공지 수를 빨간 숫자로 표시(본 공지 id는 이 기기 `cloud-quest-notices-seen-v1`).
  - 서버: `supabase/notices.sql`(테이블 `notices`, 함수 `notice_list`·`notice_save`·`notice_delete`). 읽기는 로그인 전에도 가능, 쓰기는 `board_is_admin()`이 확인. 같은 파일이 로그인 아이디 `sooo`를 관리자로 등록.
  - 앱: `src/notices.ts`(불러오기·등록), `src/data/notices.ts`(입력 검사), `cloud.ts` `callNoticeRpc`. 검사는 test-board.ts. 미리보기(데모 서버)에서는 아이디가 `sooo`인 계정이 관리자.
  - CSS 주의: `.lobby-notice`는 하단 메뉴 위 말풍선(`bn-notice`)이 쓰는 이름이고, 홈 공지 버튼은 `.lobby-news`.
- 사무실 탭만 갈색: `src/office-warm.css`. Office.tsx가 열려 있는 동안 `html.office-warm`을 붙임. 크기는 그대로 두고 색만 바꿈. 사무실 화면의 색을 고칠 때는 이 파일도 함께 볼 것.

## 27. Expo 아이폰 앱 (2026-12-18) — 25절보다 우선
- 별도 폴더 `C:\Users\김소현\cloud-quest-ios`(Expo SDK 58, react-native-webview). 실제 웹 앱 주소를 전체 화면으로 열기만 하므로 게임 코드는 이 저장소에만 있다. 번들 ID `com.planetxsoft.cloudquest`.
- 올리기: 그 폴더의 `ios-upload.bat`(EAS build + auto-submit, 다운로드 폴더의 개별 API 키 .p8 사용, 없으면 앱 암호). 사용자는 앱 관리 역할이라 팀 API 키를 만들 수 없고, Expo 프로젝트는 조직 sh-app 소속. 인증서 등은 새로 만들어도 되지만 기존 인증서 폐기(Revoke)는 절대 하지 않는다(팀 담당자 확인). 안내는 `TESTFLIGHT-SETUP.md`.
- 앱 안인지 구분: `env.ts` `inExpoApp()`. 백업은 `shareBackupInApp`이 앱에 넘겨 공유 창을 열고, 앱이 `cq-backup` 이벤트로 결과를 알린다(앱 쪽은 `App.tsx` `onMessage`).
- `ios/`·`capacitor.config.json`·`testflight.yml`(25절)은 남아 있지만 쓰지 않음.
- 타입 검사·expo-doctor·iOS 번들 만들기까지 확인. **EAS 빌드·업로드와 실제 아이폰 동작은 아직 확인하지 않음.**

## 28. 줄바꿈·말줄임 규칙 (2026-12-18)
- 규칙은 index.css 맨 끝 "글자 규칙" 한 곳에 모음. 흩어져 있던 word-break·overflow-wrap·말줄임 선언은 여기로 옮김(바꾸기 전 원본: `unused/text-rules-backup-20261218/`).
- 기본(body): 한글은 낱말 단위로 줄바꿈(keep-all), 너무 긴 영어·숫자·주소만 아무 데서나 끊음(overflow-wrap: anywhere). 제목(h1~h4)은 text-wrap: balance, 문단은 pretty.
- 한 줄 말줄임 `.t-1`, 여러 줄 말줄임 `.t-2`·`.t-3`, 사용자가 쓴 여러 줄 글 `.t-pre`. 새 화면에서는 이 클래스를 쓰거나 "글자 규칙"의 선택자 목록에 추가하고, 각 규칙에 word-break 등을 따로 쓰지 않는다.
- 어디를 말줄임할지: 닉네임·칭호·상태메시지처럼 목록 한 줄에 들어가는 사용자 글은 한 줄 말줄임, 프로필·상세 화면에서는 전체를 줄바꿈해 보여 줌. 게시판 카드 제목 2줄, 본문 미리보기 3줄.

## 29. 백업 새 구성·iCloud 백업 (2026-12-18)
- 기록 탭 "설정 · 백업"을 두 묶음으로 나눔: ☁️ iCloud 백업(Expo 아이폰 앱에서만 보임) / 📄 파일 백업(예전 기능 그대로: 내려받기·파일 복원·복사·붙여 넣기). 파일 백업은 Safari·PC 사용자를 위해 지우지 않음.
- 아이폰 앱(cloud-quest-ios): `react-native-cloud-storage`로 이 앱 전용 iCloud 공간(app_data, 사용자에게 안 보임)에 `/stacktory-backup.json` 하나를 저장. 컨테이너 `iCloud.com.planetxsoft.cloudquest`. iCloud 기능 켜기와 컨테이너 등록은 EAS가 빌드할 때 Apple에 자동으로 함(eas-cli capability sync).
- 통로: 앱이 페이지 로드 전에 `window.CQ_APP = { icloud: true }`를 넣고, 웹 앱은 `{type:'native', id, op}`(op: icloud-info·icloud-save·icloud-load)를 보내면 `cq-native` 이벤트로 답을 받음(`src/icloud.ts`). 예전 빌드에는 CQ_APP이 없어 버튼이 숨겨짐.
- 자동 백업: 기기마다 켬(`cloud-quest-icloud-auto-v1`, 새 저장 키). 켜 두면 기록이 바뀌고 10초 뒤 iCloud에 저장(App.tsx). 새 기기에서는 꺼진 채 시작해 다른 기기의 iCloud 백업을 덮어쓰지 않음. 켤 때·수동 백업으로 덮어쓸 때 확인 창.
- 확인: 가짜 통로로 백업·불러오기·덮어쓰기 확인·자동 백업·iCloud 꺼짐 표시·Safari에서 숨김을 미리보기로 확인. **실제 iCloud 저장과 EAS 빌드는 아직 확인 안 함.**

## 30. 계정 삭제 (2026-12-18)
- App Store 규칙(계정을 만들 수 있는 앱은 앱 안에서 삭제 가능해야 함). 기록 탭 계정 카드 맨 아래 작은 "계정 삭제" → 지워지는 것 안내 + 비밀번호 확인 → 삭제.
- 서버: Edge Function `supabase/functions/delete-account/index.ts`. 토큰을 `admin.auth.getUser`로 확인하고 그 사람만 `admin.auth.admin.deleteUser`. 계정을 가리키는 표는 모두 on delete cascade(공지사항 글쓴이만 set null)라 함께 지워짐. 배포 방법은 SERVER-SETUP.md "계정 삭제 함수".
- 앱: `cloud.ts` `deleteAccount(password)` — 비밀번호로 다시 로그인해 본인 확인 → 함수 호출 → 이 기기 로그인과 계정 메타(`cloud-quest-account-v1`)를 비움. 이 기기도 처음 상태로 비움(31절 `clearDevice`). iCloud 백업은 남김.
- 검사: test-board.ts(함수가 토큰 주인만 지우는지, 계정을 가리키는 참조가 모두 cascade/set null인지), 가짜 서버로 틀린 비밀번호·삭제·다시 로그인 실패·기기 기록 유지 확인. 2026-12-18 실제 Supabase에 함수를 올리고 테스트 페이지에서 테스트 계정 삭제를 사용자가 확인함.

## 31. 로그아웃하면 기기를 처음 상태로 (2026-12-18) — 11절 동기화 규칙의 로그아웃 부분보다 우선
- 로그아웃하면 이 기기의 기록(progress)을 처음 상태(`emptyProgress`)로 비우고, 계정 메타를 비워 어느 계정에도 속하지 않은 기기로 만듦. 진행 중인 프로젝트도 비우고 iCloud 자동 백업도 끔(빈 기록이 iCloud 백업을 덮어쓰지 않게). `cloud.ts` `clearDevice`.
- 기록은 계정(서버)에 남아 있어 다시 로그인하면 불러옴(기기가 비어 있으면 서버 기록 사용).
- 로그인하지 않고 쌓은 기록은 가입하면(서버 기록 없는 새 계정) 그 계정에 올라감. 서버 기록이 있는 기존 계정에 로그인하면 합치지 않고 계정 기록으로 바꿈(`adopt`, 기기 기록은 버림).
- 로그아웃 전 확인 창은 없음. 올릴 기록이 있으면 한 번 올려 보고 바로 로그아웃.
- 계정 삭제 뒤에도 같은 방식으로 기기를 처음 상태로 비움(iCloud 백업은 그대로).
- 검사: test-sync.ts 8·8-1·10번(로그아웃 → 기기 비움·서버 그대로, 기존 계정 로그인은 합치지 않음, 새 계정 가입은 기기 기록 저장). 가짜 서버로 손님 플레이 → 가입 저장 → 로그아웃 비움 → 로그인 불러옴 확인.

## 32. 만졌을 때의 느낌·아이패드 (2026-12-19)
- 참고: emilkowalski/skills의 apple-design(MIT, 설치하지 않고 내용만 참고). 배치·색·그림은 그대로 두고 움직임만 바꿈. 스타일은 `src/feel.css`(index.css 다음에 불러옴).
- 누르는 순간 반응: 모든 버튼이 `:active`에서 `scale` 속성으로 0.97(넓은 카드 0.985, 손잡이·사무실 물건 1). transform이 아니라 scale을 써서 이미 transform으로 자리 잡은 버튼도 밀리지 않음. 아이폰은 main.tsx의 빈 touchstart 리스너가 있어야 :active가 보임.
- 시트: 아래에서 올라오고 닫을 때 아래로 내려감. 머리글(`.sheet-head`)·사무실 손잡이(`.o-grip`)·동료 꾸미기 위쪽(`.me-top`)을 끌면 손가락을 따라 내려가고, 놓을 때 속도로 닫을지 정함(위로는 고무줄). `components/useSheet.ts`(back·sheet ref, close, grab). 확인 창이 있는 창(공지 쓰기, 저장 안 한 동료 꾸미기)은 끌어서 닫기를 붙이지 않음. 새 시트를 만들면 이 훅을 쓸 것.
- 동작 줄이기(prefers-reduced-motion): 시트는 짧은 페이드, 반복 애니메이션은 한 번만, 눌림 축소 없음.
- 아이패드·넓은 화면(900px 이상): 프로젝트 목록·개념 노트 목록을 두 줄로. 나머지는 예전 PC용 배치 그대로(최대 폭 980px 가운데).
- 아이폰 앱(cloud-quest-ios app.json): `supportsTablet: true`, 아이패드만 네 방향 회전(`UISupportedInterfaceOrientations~ipad`), 아이폰은 세로 고정. 맥(Apple 실리콘)에서는 아이패드 앱으로 열려 창 크기를 바꿀 수 있음. `ios-upload.bat`으로 다시 올려야 반영되고, 앱 심사 때는 아이패드 스크린숏도 필요.
- 확인: 미리보기 375px에서 시트 열기·닫기 애니메이션, 끌어서 닫기(천천히 조금 끌면 제자리, 빠르게 내리면 닫힘, 위로는 고무줄), 사무실 패널 끌어서 닫기, 1180×820·820×1180에서 가로 넘침 없음과 두 줄 목록. 실제 아이폰·아이패드·맥 동작은 아직 확인 안 함.
