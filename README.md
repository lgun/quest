# Quest

둘이서 서로에게 퀘스트를 주는 앱. 하는 일은 평범한 심부름이지만, 화면은 오픈월드 게임의 미션 화면처럼 깔끔하고 절제되게 만들었어요.
게임 로고·이름·서체·그래픽은 쓰지 않고, 화면 구성 방식만 참고한 오리지널 디자인이에요.

| ① 퀘스트 도착 | ② 지도 | ③ 퀘스트 완료 |
| --- | --- | --- |
| ![](docs/screens/1-arrive.png) | ![](docs/screens/2-map.png) | ![](docs/screens/3-complete.png) |

| ④ 퀘스트 목록 | ⑤ 퀘스트 작성 | ⑥ 설정 · 연결 |
| --- | --- | --- |
| ![](docs/screens/4-quests.png) | ![](docs/screens/5-create.png) | ![](docs/screens/6-settings.png) |

## 실행

```bash
npm install
npm start          # Expo Go 앱으로 QR 코드를 찍으면 폰에서 바로 열려요
npm run web        # 브라우저에서 보기
npm run typecheck
```

## 디자인 원칙

- 화면은 지도가 주인공. UI는 가장자리에만, 중앙은 퀘스트 도착·완료 때만 써요.
- 검은 반투명 패널 + 흰 글씨. 모서리 0, 테두리·그림자 대신 여백과 명암.
- 색은 의미로만: 노랑 `#F2C230` 목표, 파랑 `#4AA8FF` 나, 분홍 `#FF4F8B` 상대, 초록 `#3ECF6E` 완료.
- 목표는 자막처럼 하단 중앙 한 줄, 핵심 단어만 노란색.
- 도착·완료 장면: 0.3초 페이드인, 2.5초 유지, 0.4초 페이드아웃. 누르면 바로 넘어가요.
- 선택된 항목은 흰 배경 + 검정 글씨 반전. 토글 대신 `‹ 켜짐 ›` 좌우 선택. 탭 전환은 즉시.

값은 모두 [`src/theme.ts`](src/theme.ts)에 있어요.

## 구조

```
App.tsx                     지도 ↔ 일시정지 메뉴(퀘스트·작성·설정) 전환, 도착·완료 장면
src/theme.ts                색·글자·움직임 값
src/store.tsx               퀘스트·파트너·설정 상태 (서버 모드 / 체험 모드)
src/firebase/               Firebase 설정, 로그인, Firestore 읽기·쓰기
src/push/                   휴대폰 알림 등록(register)과 상대에게 보내기(send)
src/components/FakeMap.tsx  시안용 다크 지도 (나중에 카카오맵 자리)
src/components/EventOverlay.tsx  ① 도착 · ③ 완료
src/screens/                ② 지도 · ④ 목록 · ⑤ 작성 · ⑥ 설정
```

## 서버 (Firebase)

- 프로젝트 `quest-8bb59`. 설정값은 [`src/firebase/config.ts`](src/firebase/config.ts).
- 익명 로그인 + Firestore 로 둘이 실시간으로 주고받아요. 구조와 접근 규칙은 [`src/firebase/cloud.ts`](src/firebase/cloud.ts), [`firestore.rules`](firestore.rules).
- 규칙을 바꾸면 Firebase 콘솔 > Firestore Database > 규칙 에 붙여 넣고 게시하거나, `firebase deploy --only firestore:rules`.
- `EXPO_PUBLIC_FIREBASE_API_KEY=` (빈 값)으로 실행하면 서버 없이 체험 모드로 떠요.

## 휴대폰 알림

새 퀘스트가 오거나 내가 보낸 퀘스트를 상대가 끝내면 휴대폰 알림이 와요. 앱을 보고 있을 때는 알림 배너 대신 ①③ 장면이 떠요.

- 보내기는 무료인 Expo 푸시 서비스를 앱에서 바로 불러요. Cloud Functions 를 쓰지 않아서 Firebase 유료 요금제(Blaze)가 필요 없어요.
- 각자 알림 주소와 설정(푸시 알림·완료 알림)은 `users/{uid}/private/push` 에 있고, 나와 지금 파트너만 읽을 수 있어요.
- 웹에서는 알림을 받지 않아요. Expo Go 에서도 안드로이드 알림은 안 와서, 개발용 빌드나 실제 빌드가 필요해요.

휴대폰에서 받으려면 한 번만 준비하면 돼요.

1. Expo 계정을 만들고 `npx eas init` 으로 이 앱을 연결해요. 만들어진 프로젝트 ID 가 `app.json` 의 `extra.eas.projectId` 에 들어가요.
2. **안드로이드:** Firebase 콘솔 > 프로젝트 설정 > 앱 추가 > Android, 패키지 이름 `com.lgun.quest`. 받은 `google-services.json` 을 저장소 맨 위에 두면 [`app.config.js`](app.config.js) 가 알아서 넣어요. FCM 서비스 계정 키를 Expo 에 올려요 (`npx eas credentials`).
3. **아이폰:** 유료 Apple Developer 계정이 필요해요. `npx eas credentials` 가 알림 인증서를 만들어 줘요.
4. `npx eas build -p android --profile preview` 로 설치 파일(APK)을 만들어 두 휴대폰에 설치해요. expo.dev 에서 GitHub 저장소를 연결하면 웹에서 바로 빌드할 수도 있어요.

## 지금 되는 것

- 퀘스트 쓰기: 대상(상대/나), 제목, 목표 문장(단어를 눌러 노란 강조), 장소, 마감
- 지도: 장소가 있는 미완료 퀘스트를 노란 원으로, 나·상대 위치, 목표까지 점선, 진행 중 목록, 완료 버튼
- 목록: 받은 / 내 할일 / 보낸, 상세와 완료, 지도에서 보기
- 도착·완료 장면, 닉네임·내 코드·파트너 연결·연결 끊기, 알림·효과음 옵션
- 휴대폰 알림: 새 퀘스트, 상대의 완료 (설정의 푸시 알림·완료 알림을 따라요)
- 코드로 파트너 연결(이미 파트너가 있으면 막힘), 연결 끊기, 실시간 퀘스트 주고받기
- 상대가 보낸 퀘스트가 오면 ① 도착 장면, 내가 보낸 퀘스트를 상대가 끝내면 ③ 완료 장면

지도와 장소는 아직 시안용이에요.

## 다음 단계

1. **지도:** `FakeMap`을 카카오맵 다크 스타일로 바꾸고, 장소는 검색으로 고르기.
2. **(선택) 길 안내:** 카카오 도보 경로로 노란 점선.
3. **(선택) 마감 알림:** 마감 30분 전 내 휴대폰에 알림.

정하지 않은 것: 연결 때 상대 수락 단계, 완료 퀘스트 보관 기간.
