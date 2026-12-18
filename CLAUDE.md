# Quest — 에이전트 안내

둘이서 서로에게 심부름을 "퀘스트"로 보내는 안드로이드 앱이에요. 하는 일은 평범한 심부름이지만, 화면은 오픈월드 게임의 미션 화면처럼 깔끔하고 절제되게 만들어요. **UI가 깔끔한 게 이 프로젝트의 핵심 중 핵심**이에요.

- 게임 로고·이름·서체·그래픽·에셋은 절대 쓰지 않아요. 화면 구성 방식(가장자리 HUD, 하단 자막, 중앙 연출)만 참고한 오리지널 디자인이에요.
- 사용자는 한국어를 써요. 앱 문구, 주석, 커밋 설명의 한국어 부분은 존댓말 "~해요" 체로 맞춰요.
- 남은 일과 진행 상황은 [`docs/TODO.md`](docs/TODO.md)에 있어요. 작업을 시작하기 전에 먼저 읽어 주세요.

## 스택

- Expo SDK 58, React Native 0.88, React 19, TypeScript (strict)
- Firebase JS SDK 13: 익명 로그인 + Firestore (프로젝트 `quest-8bb59`)
- 알림: `expo-notifications` + Expo 푸시 서비스 (Cloud Functions 없음, Firebase 유료 요금제 불필요)
- 지도: MapLibre GL JS + OpenFreeMap (OpenStreetMap 자료, 키·요금 없음) 을 `react-native-webview` 안에서 그려요. 카카오맵·구글 지도는 한국에서 어두운 색과 가게 이름 숨기기가 안 돼서 쓰지 않아요.
- 장소 검색: 카카오 로컬 검색 (JavaScript 키만 씀, REST 키는 쓰지 않음). 카카오 콘솔의 JavaScript SDK 도메인에 `http://localhost:8081`(웹 확인용), `https://localhost`(폰 앱용) 이 등록돼 있어요.
- 위치: `expo-location` (앱을 볼 때만, 내 위치는 서버에 올리지 않음)
- 빌드: EAS (Expo 프로젝트 ID는 `app.json` 의 `extra.eas.projectId`), 안드로이드 패키지 `com.lgun.quest`
- 대상 기기: 안드로이드 두 대 (아이폰 없음)

## 실행과 확인

```bash
npm install
npm start                 # 개발 서버. 알림은 Expo Go에서 안 되니 개발/프리뷰 빌드 필요
npm run web               # 브라우저 (알림 없음, 화면 확인용)
npm run typecheck         # tsc --noEmit
npx expo export -p android --output-dir /tmp/out   # 번들 빌드 확인
npx eas-cli build -p android --profile preview      # 설치용 APK (eas.json)
```

- 새 패키지는 `npx expo install <이름>` 으로 SDK에 맞는 버전을 받아요.
- **설치 파일을 만들 때마다 버전을 올려요.** 빌드 전에 `npm run bump` (마지막 숫자 +1, `app.json` 과 `package.json`) 를 돌리고 그 변경을 함께 커밋해요. 설정 화면 맨 아래에 이 버전이 보여요.
- 설치용 APK 는 실제 휴대폰용 코드(arm64-v8a)만 넣어요 (`eas.json` 의 `reactNativeArchitectures`). 네 종류를 다 넣으면 73MB, 하나만 넣으면 그 3분의 1쯤이에요. 에뮬레이터(x86)에는 설치되지 않아요.
- 서버 규칙 시험: `node scripts/cloudtest.mjs` (연결·퀘스트·완료 확인·이모티콘 39개 항목), `node scripts/pushtest.mjs` (알림 설정 규칙). 둘 다 실제 서버에 익명 계정을 만들고 끝나면 지워요. `node scripts/listleft.mjs` 는 남은 시험 데이터를 보여줘요.
- 화면만 볼 때는 `EXPO_PUBLIC_FIREBASE_API_KEY= npx expo start --web` (체험 모드)로 띄워요. 그냥 띄우면 실제 서버에 익명 계정이 하나씩 생겨요.
- 시험 빌드에서 계정을 지우려면 `EXPO_PUBLIC_QA=1` 로 빌드하면 브라우저 콘솔에 `__questQA.deleteAccount()` 가 생겨요. 일반 빌드에는 들어가지 않아요.

## 구조

```
App.tsx                         지도 ↔ 일시정지 메뉴(퀘스트·작성·설정) 전환, 도착·완료 장면
src/theme.ts                    색·글자·움직임 값 (디자인 값은 전부 여기)
src/store.tsx                   상태: 서버 모드(Firebase) / 체험 모드(기기 안에만), 이벤트 큐, 알림 보내기
src/geo.ts                      장소(Place)·거리 계산
src/reactions.ts                이모티콘 목록(id·그림·문구), 알림 간격
src/location.ts                 내 위치 따라가기 (허용 상태, 다시 묻기)
src/map/config.ts               지도 타일 주소, 카카오 JavaScript 키, 폰에서 쓰는 페이지 주소
src/map/mapPage.ts              지도 페이지 HTML (지도 모양·마커·점선), 앱과 주고받는 메시지
src/map/searchPage.ts           보이지 않는 장소 검색 페이지 HTML (카카오)
src/map/Frame(.web).tsx         페이지를 띄우는 틀: 폰은 WebView, 웹은 iframe (public/map-frame.html)
src/firebase/config.ts          Firebase 웹 설정 (공개 식별자, EXPO_PUBLIC_FIREBASE_* 로 덮어쓰기 가능)
src/firebase/auth(.native).ts   웹/폰 로그인 유지 방식
src/firebase/cloud.ts           Firestore 읽기·쓰기, 연결/끊기 트랜잭션, 알림 설정 저장
src/push/register(.native).ts   알림 허용 + Expo 푸시 주소 받기 (웹은 아무것도 안 함)
src/push/send.ts                상대 주소로 Expo 푸시 서비스 호출
src/components/                 Objective(하단 자막), MenuTabs, Rows(행·‹ › 선택), Band, EventOverlay, ReactionOverlay(이모티콘 줄), GameMap(지도), PlacePicker(장소 검색)
src/screens/                    MapScreen, QuestsScreen, CreateScreen, SettingsScreen
firestore.rules                 보안 규칙 (콘솔에 붙여 넣어 게시)
app.config.js                   google-services.json 과 EAS 프로젝트 ID 를 있을 때만 덧붙임
scripts/                        실제 서버 대상 규칙 시험
assets/                         앱 아이콘 (지도 위 파란 화살표 → 노란 점선 → 노란 목표 원), 알림 아이콘
docs/screens/                   화면 시안 캡처
```

### 데이터 (Firestore)

```
users/{uid}               { nickname, code, partnerUid | null, createdAt }
codes/{code}              { uid }                     코드 ABC-123 형식, 코드로 사람 찾기
quests/{id}               { members[], fromUid, toUid, title, objective, highlights[],
                            place { name, lat, lng, address? } | null, due | null, createdAt(ms), completedAt | null,
                            completer 'to' | 'from', reportedAt | null }
users/{uid}/private/push  { token | null, quest, complete, updatedAt }   나와 파트너만 읽음
reactions/{id}            { fromUid, toUid, emoji(id), createdAt(ms) }     이모티콘. 받은 쪽이 띄운 뒤 지움
```

- 연결은 트랜잭션으로 양쪽 `partnerUid` 를 함께 바꿔요. 규칙이 한쪽만 바꾸는 걸 막아요.
- 목록은 "나에게 쓴 퀘스트 + 지금 파트너와 주고받은 퀘스트"만 보여요.
- 완료시킬 사람은 보낼 때 골라요 (`completer`). `to`(기본): 받은 사람이 "완료"를 누르면 끝. `from`: 받은 사람이 "다 했어요"(`reportedAt`)를 누르고, 보낸 사람이 "완료 확인"을 눌러야 끝. 규칙도 그 사람만 완료시킬 수 있게 막아요.
- 도착 장면: 파트너가 나에게 보낸 퀘스트가 실시간으로 추가될 때. 완료 장면: 내가 완료시켰을 때, 그리고 파트너가 완료시켰을 때 (`by: 'partner'`, "건희가 완료" 또는 "건희가 확인").
- 알림: 보낼 때와 완료할 때 상대의 `private/push` 를 읽어 켜져 있으면 Expo 푸시로 보내요. 앱을 보고 있을 땐 배너 없이 화면 연출만 떠요.
- 이모티콘: 지도 화면 왼쪽 아래 버튼으로 보내요. 받은 쪽은 `reactions` 를 실시간으로 받아 한 줄("🥰 꼬앵이가 행복해합니다")로 띄우고 문서를 지워요. 앱을 안 보는 동안 온 건 켰을 때 한꺼번에 와요 (마지막 8개까지). 휴대폰 알림은 보내는 쪽에서 1분에 한 번만 보내요 (`REACTION_PUSH_GAP`).

## 디자인 규칙 (꼭 지켜요)

- 지도가 주인공이에요. UI는 가장자리에만 두고, 화면 중앙은 퀘스트 도착·완료 연출 때만 써요.
- 검은 반투명 패널(`colors.hud`) + 흰 글씨. **모서리 0**, 테두리·그림자 대신 여백과 명암.
- 색은 의미로만: 노랑 `#F2C230` 목표, 파랑 `#4AA8FF` 나, 분홍 `#FF4F8B` 상대, 초록 `#3ECF6E` 완료. 그 밖에는 흑백.
- 지도에는 땅·물·공원·건물·길과 옅은 길 이름·역 이름만 그려요. 가게 이름은 그리지 않아요. 모양은 `src/map/mapPage.ts` 의 `style`, 색은 `theme.ts` 의 `map*`.
- 지도 왼쪽 아래 출처 글자(OpenFreeMap · OpenStreetMap)는 지우면 안 돼요 (이용 조건).
- 지금 목표는 영화 자막처럼 하단 중앙 한 줄(`SUBTITLE_BOTTOM`), 핵심 단어만 노란색.
- 도착·완료 연출: 0.3초 페이드인, 2.5초 유지, 0.4초 페이드아웃 (`timing`). 누르면 바로 넘어가요.
- 이모티콘 줄: 자막 바로 위(`REACTION_BOTTOM`)에 아래에서 올라와 2.5초 머물고 위로 사라져요 (`reactionTiming`). 밀린 게 여러 개면 앞의 것은 0.3초씩 지나가고 마지막만 머물러요. 머무는 중에 새 것이 오면 바로 바뀌어요. 이 줄의 문구만 게임 알림처럼 "~합니다"로 써요 (사용자가 정한 말투).
- 지도 위 버튼(완료, 퀘스트 쓰기, 이모티콘 ✕)은 흰 배경을 쓰지 않아요. HUD 배경(`colors.hud`) + 노란 글씨로, 지도의 목표 표시와 맞춰요.
- 선택된 항목은 흰 배경 + 검정 글씨로 반전. 켜기/끄기와 고르기는 토글 대신 `‹ 켜짐 ›` 좌우 선택 (대상·마감 날짜도). 탭 전환은 애니메이션 없이 즉시.
- 제목·탭은 `display()` (굵은 좁은 고딕, 넓은 자간), 본문은 `body()`. 지도 위 글자에는 `onMapShadow`.
- 새 색이나 값은 화면에 직접 쓰지 말고 `src/theme.ts` 에 추가해서 써요.
- 지도와 메뉴는 늘 띄워 두고 숨기기만 해요 (`App.tsx`). 지도를 다시 불러오지 않고, 쓰던 퀘스트가 탭을 옮겨도 남게요.
- 화면을 바꾸면 웹으로 띄워 캡처해 보고, 글자가 세로로 꺾이거나(라벨에 `flexShrink: 0`) 연출이 자막과 겹치지 않는지 확인해요.

## 지켜야 할 것

- 비밀은 저장소에 올리지 않아요. Firebase 서비스 계정 비공개 키(JSON)는 `.gitignore` 로 막혀 있고, Expo 웹의 Credentials 에만 올려요. `google-services.json` 과 `src/firebase/config.ts` 의 API 키는 공개 식별자라 괜찮아요 (보호는 보안 규칙이 해요).
- `firestore.rules` 를 바꾸면 사용자가 Firebase 콘솔 > Firestore Database > 규칙에 붙여 넣고 게시해야 반영돼요. 바꿨으면 꼭 알려 주세요.
- 결제가 필요한 것(Firebase Blaze 요금제 등), 새 계정, 콘솔 설정은 사용자가 직접 해요.
- 커밋은 기능 단위로, 브랜치 + PR 로 올려요.
