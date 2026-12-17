# TestFlight에 올리기

Windows PC에서는 아이폰 앱을 만들 수 없어서, GitHub의 Mac 서버가 앱을 만들고 바로 TestFlight에 올립니다.
1~5번은 처음 한 번만 하면 됩니다.

## 1. 앱 ID 등록
1. https://developer.apple.com/account/resources/identifiers/list 에서 **+** 를 누릅니다.
2. **App IDs** → **App** 을 고릅니다.
3. Description은 `Cloud Quest`, Bundle ID는 **Explicit** 을 고르고 `com.planetxsoft.cloudquest` 를 적습니다.
4. 아래 기능(Capabilities)은 아무것도 켜지 않고 Continue → Register.

> 앱을 한 번 올린 뒤에는 Bundle ID를 바꿀 수 없습니다. 다른 이름을 원하면 등록하기 **전에** `capacitor.config.json`의 `appId`와 `ios/App/App.xcodeproj/project.pbxproj`의 `PRODUCT_BUNDLE_IDENTIFIER` 두 곳을 같이 바꿔야 합니다.

## 2. App Store Connect에 앱 만들기
1. https://appstoreconnect.apple.com → **앱** → **+** → **신규 앱**.
2. 플랫폼 iOS, 이름 `클라우드퀘스트`(이미 쓰는 이름이면 다른 이름), 기본 언어 한국어, 번들 ID는 1번에서 만든 것, SKU는 `cloudquest`.
3. "계약에 동의하라"는 안내가 나오면 **비즈니스** 메뉴에서 계정 소유자가 먼저 동의해야 합니다.

## 3. 업로드용 API 키 만들기
1. App Store Connect → **사용자 및 액세스** → **통합** → **App Store Connect API** → **팀 키**. 처음이면 **액세스 요청**을 먼저 누릅니다.
2. 키를 만듭니다. 이름은 `github`, 액세스는 **관리(Admin)**. Apple 서버의 배포 인증서로 서명하려면 이 권한이 필요합니다.
3. **Issuer ID**, **키 ID**를 적어 두고 `.p8` 파일을 내려받습니다. 이 파일은 **한 번만** 받을 수 있습니다.
4. **팀 ID**(10자리)는 https://developer.apple.com/account 의 멤버십 세부사항에 있습니다.

> `.p8` 파일은 비밀번호와 같습니다. 채팅, 코드, 이 프로젝트 폴더에 넣지 마세요. 폴더에 넣으면 bat 파일이 공개 저장소에 올려 버릴 수 있습니다.

## 4. GitHub Secrets에 넣기
`cloud-quest` 저장소(테스트 저장소 아님) → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** 을 네 번 합니다.

| Name | 넣을 값 |
|---|---|
| `ASC_KEY_ID` | 키 ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8` | `.p8` 파일을 메모장으로 열어 전체 복사(BEGIN, END 줄 포함) |
| `APPLE_TEAM_ID` | 팀 ID 10자리 |

## 5. 코드 올리기
`git-test.bat`으로 확인한 뒤 `git-save.bat`을 실행합니다.

## 6. 앱 만들어 올리기 (새 버전을 올릴 때마다)
1. `cloud-quest` 저장소 → **Actions** → 왼쪽 **TestFlight** → **Run workflow**.
2. 초록 체크가 뜨면 업로드된 것입니다. Apple이 처리를 마치면 메일이 옵니다.

## 7. 아이폰에 설치
1. App Store Connect → 앱 → **TestFlight** → 내부 테스팅 **+** 로 그룹을 만들고 나를 추가합니다.
2. 아이폰에 **TestFlight** 앱을 깔고 초대 메일에서 수락합니다.

## 알아 둘 점
- 올린 버전은 90일 동안 쓸 수 있습니다.
- `git-save.bat`은 웹 앱만 바꿉니다. 아이폰 앱은 6번을 다시 해야 바뀝니다.
- 웹 앱과 저장 공간이 따로입니다. 같은 계정으로 로그인하면 기록이 이어집니다.
