# TestFlight에 올리기 (Expo 사용)

Mac 없이 Expo의 서버(EAS)가 아이폰 앱을 만들어 TestFlight에 올립니다. 앱 폴더는 `C:\Users\김소현\cloud-quest-ios`이고, 앱을 열면 앱 안에 담아 둔 화면이 열립니다. 인터넷이 없어도 공부할 수 있고, 문의와 공지만 인터넷이 필요합니다.

## 처음 한 번만
1. `git-save.bat`으로 최신 웹 앱을 올립니다. 아이폰 앱에는 실제 앱에 올라간 것과 같은 커밋만 담기 때문입니다.
2. https://expo.dev/signup 에서 무료로 가입합니다.
3. App Store Connect → 오른쪽 위 내 이름 → **프로필 편집** → **개별 API 키** → **키 생성** → `.p8` 파일을 내려받아 **다운로드 폴더에 그대로** 둡니다. 한 번만 받을 수 있습니다. 채팅이나 프로젝트 폴더에 넣지 마세요.
   - 키를 만들 수 없으면 https://account.apple.com → **로그인 및 보안** → **앱 암호**를 대신 써도 됩니다.

## 올리기
0. 웹을 고쳤다면 먼저 화면을 다시 담습니다. `cloud-quest-ios` 폴더에서 `npm run bundle-web -- <웹 폴더>`를 실행하고, 바뀐 `assets/web`을 커밋합니다. 담은 커밋이 실제 앱(main)과 다르면 ios-upload.bat이 만들기 전에 멈춥니다.
1. `cloud-quest-ios` 폴더의 **ios-upload.bat**을 두 번 누릅니다.
2. Expo 아이디와 비밀번호로 로그인합니다.
3. 프로젝트를 만들지 물으면 **Y**.
4. 다운로드 폴더의 `.p8` 파일을 찾아 씁니다. 없으면 앱 암호를 물어봅니다.
5. Apple 계정 로그인을 물으면 **Y** → Apple ID, 비밀번호, 아이폰에 온 인증 번호를 넣고 팀은 **PlanetXSoft**를 고릅니다.
6. 프로젝트는 Expo 조직 **sh-app**에 있습니다. 새로 만들기(Generate a new 인증서·프로파일·푸시 키)는 **Y**로 괜찮습니다.
   - **기존 인증서를 지우는 질문(Revoke, Select certificates to revoke)은 절대 고르지 말고 Ctrl + C**로 멈춥니다. 같은 팀의 다른 앱이 깨집니다.
7. 끝나면 App Store Connect → CloudQuest → **TestFlight**에 빌드가 나타납니다.

## 아이폰에 설치
1. TestFlight 화면 왼쪽 **내부 테스팅 +** → 그룹을 만들고 나를 추가합니다.
2. 아이폰에 **TestFlight** 앱을 깔고 초대를 수락합니다.

## 알아 둘 점
- 게임을 고친 뒤 `git-save.bat`만 실행하면 웹만 바뀝니다. 아이폰 앱도 바꾸려면 화면을 다시 담아 `ios-upload.bat`으로 올립니다.
- Safari 홈 화면 앱과 저장 공간이 따로입니다. Safari 쪽 기록 탭에서 파일로 백업한 뒤 앱에서 그 파일로 복원하세요.
- 앱을 지우면 앱 안의 기록과 사본이 함께 지워집니다. 지우기 전에 백업하세요.
- 예전 GitHub 방식 안내: `unused/testflight-github-20261218/`

## 아이패드·맥 (2026-12-19)
- 아이폰 앱 설정에서 아이패드 지원을 켰어요(supportsTablet). ios-upload.bat으로 다시 올리면 아이패드에서 전체 화면으로, 맥에서는 아이패드 앱으로 열려요.
- 아이패드에서는 가로·세로 모두 돌아가고, 아이폰은 그대로 세로 고정이에요.
- 앱을 심사에 낼 때 App Store Connect에 아이패드 스크린숏(13인치)도 올려야 해요(TestFlight만 쓸 때는 필요 없어요).
