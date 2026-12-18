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
src/components/FakeMap.tsx  시안용 다크 지도 (나중에 카카오맵 자리)
src/components/EventOverlay.tsx  ① 도착 · ③ 완료
src/screens/                ② 지도 · ④ 목록 · ⑤ 작성 · ⑥ 설정
```

## 서버 (Firebase)

- 프로젝트 `quest-8bb59`. 설정값은 [`src/firebase/config.ts`](src/firebase/config.ts).
- 익명 로그인 + Firestore 로 둘이 실시간으로 주고받아요. 구조와 접근 규칙은 [`src/firebase/cloud.ts`](src/firebase/cloud.ts), [`firestore.rules`](firestore.rules).
- 규칙을 바꾸면 Firebase 콘솔 > Firestore Database > 규칙 에 붙여 넣고 게시하거나, `firebase deploy --only firestore:rules`.
- `EXPO_PUBLIC_FIREBASE_API_KEY=` (빈 값)으로 실행하면 서버 없이 체험 모드로 떠요.

## 지금 되는 것

- 퀘스트 쓰기: 대상(상대/나), 제목, 목표 문장(단어를 눌러 노란 강조), 장소, 마감
- 지도: 장소가 있는 미완료 퀘스트를 노란 원으로, 나·상대 위치, 목표까지 점선, 진행 중 목록, 완료 버튼
- 목록: 받은 / 내 할일 / 보낸, 상세와 완료, 지도에서 보기
- 도착·완료 장면, 닉네임·내 코드·파트너 연결·연결 끊기, 알림·효과음 옵션
- 코드로 파트너 연결(이미 파트너가 있으면 막힘), 연결 끊기, 실시간 퀘스트 주고받기
- 상대가 보낸 퀘스트가 오면 ① 도착 장면, 내가 보낸 퀘스트를 상대가 끝내면 ③ 완료 장면

지도와 장소는 아직 시안용이에요.

## 다음 단계

1. **푸시:** Firebase Cloud Messaging + Cloud Functions로 새 퀘스트·완료 알림. 앱이 켜져 있으면 푸시 대신 ①③ 장면.
2. **지도:** `FakeMap`을 카카오맵 다크 스타일로 바꾸고, 장소는 검색으로 고르기.
3. **(선택) 길 안내:** 카카오 도보 경로로 노란 점선.

정하지 않은 것: 연결 때 상대 수락 단계, 완료 퀘스트 보관 기간.
