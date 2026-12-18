# 남은 작업

2026-12-18 기준이에요. 위에서부터 순서대로 하면 돼요.

## 끝난 것

- **1단계, 화면:** 지도·도착·완료·목록·작성·설정 여섯 화면, 체험 모드 (PR 없이 첫 커밋)
- **2단계, 서버 연결 (PR #1):** 익명 로그인, 내 코드, 코드로 파트너 연결·끊기, 실시간 퀘스트 주고받기, 보안 규칙
  - 실제 서버에서 두 사용자 규칙 시험 21개 통과 (`scripts/cloudtest.mjs`)
  - 브라우저 두 개로 연결 → 보내기 → 도착 연출 → 완료 → 보낸 쪽 "완료" 연출까지 확인
- **3단계, 휴대폰 알림 (PR #2):** 새 퀘스트·완료 알림, 설정의 푸시 알림·완료 알림 반영
- **빌드 설정 (PR #3, #4):** `eas.json` preview(APK) 프로필, `google-services.json`, Expo 프로젝트 ID, 안드로이드 prebuild 확인

## 사용자가 콘솔에서 할 일 (아직 안 됨)

1. **보안 규칙 게시:** `firestore.rules` 전체를 Firebase 콘솔 > Firestore Database > 규칙에 붙여 넣고 게시.
   12-18 05:27 확인 때까지 예전 규칙이라 `users/{uid}/private/push` 쓰기가 막혀 있어요 (알림 설정이 저장 안 됨).
   게시 후 `node scripts/pushtest.mjs` 로 확인해요.
2. **첫 안드로이드 빌드:** 컴퓨터에서 `npx eas-cli login` → `npx eas-cli build -p android --profile preview`.
   keystore 를 만들지 물으면 **Y** (Expo 가 만들어서 보관). expo.dev 웹의 "Choose Android upload keystore" 화면은 기존 키를 올리는 곳이라 쓰지 않아요.
   웹에서 GitHub 로 빌드하는 기능은 이 첫 빌드가 성공한 뒤에 쓸 수 있어요.
3. **FCM V1 키 올리기:** Firebase 콘솔 > 프로젝트 설정 > 서비스 계정 > 새 비공개 키 생성 (사용자가 이미 받아 둠).
   첫 빌드 뒤 expo.dev > Project settings > Credentials > Android `com.lgun.quest` > FCM V1 service account key 에 올려요.
   또는 `npx eas-cli credentials` → Android → production → Google Service Account → FCM V1 → Upload. 이 파일은 절대 저장소에 올리지 않아요.
4. **두 휴대폰에 APK 설치:** 빌드 끝에 나오는 링크·QR 로 설치 (출처를 알 수 없는 앱 허용).
5. **남은 시험 계정 지우기:** Firestore `users` 의 닉네임 "플레이어" 문서 하나, `codes/NJ6-4WX`, 같은 ID 의 익명 Authentication 사용자. 시험 도중 멈춘 실행이 남긴 것이고, 규칙상 본인만 지울 수 있어 콘솔에서 지워야 해요.

## 시험하지 못한 것

- **실제 휴대폰 알림 수신:** 개발 환경에서 Expo 푸시 서비스에 닿을 수 없어서 못 봤어요. 두 폰에 설치한 뒤 확인할 것:
  - 앱을 처음 열면 알림 허용을 묻는지
  - Firestore `users/{uid}/private/push` 에 `ExponentPushToken[...]` 이 저장되는지
  - 앱을 닫은 상태에서 상대가 보내면 "새 퀘스트 · 제목" 알림이 오는지, 완료하면 "퀘스트 완료" 알림이 오는지
  - 앱을 보고 있을 땐 배너 없이 도착·완료 연출만 뜨는지
  - 설정에서 푸시 알림 / 완료 알림을 끄면 안 오는지
- **알림을 눌렀을 때 동작:** 지금은 앱만 열려요. 해당 퀘스트로 바로 가게 하려면 `Notifications.addNotificationResponseReceivedListener` 로 `data.questId` 를 받아 처리해야 해요.
- **웹에서 보낸 알림:** 브라우저에서 Expo 푸시 API 를 부르면 CORS 로 막힐 수 있어요. 웹은 화면 확인용이라 실제로는 폰끼리만 써요.

## 알려진 작은 문제

- `deleteAccount()` (시험용) 뒤에 열려 있던 구독이 권한 오류 경고를 남겨요. 실제 "계정 지우기" 기능으로 쓰려면 지우기 전에 구독을 먼저 끊어야 해요.
- 웹 시험에서 연결·도착이 몇 초 늦게 보인 적이 있어요 (개발 환경 프록시 탓으로 보여요). 연결은 성공 즉시 화면에 반영하도록 고쳐 뒀어요.
- `npm audit` 경고가 있어요 (Expo 의존성). `--force` 는 쓰지 마세요.

## 다음 기능 (사용자와 아직 정하지 않음)

1. **지도:** `FakeMap` 을 카카오맵 다크 스타일로 바꾸고, 장소는 검색으로 고르기. 카카오 개발자 앱 키가 필요해요 (사용자가 발급).
   지금 장소는 `src/store.tsx` 의 `PLACES` (가짜 좌표)예요.
2. **내 위치:** `expo-location` 으로 실제 위치, 목표까지 거리.
3. **(선택) 길 안내:** 카카오 도보 경로로 노란 점선.
4. **(선택) 마감 알림:** 마감 30분 전 내 휴대폰에 로컬 알림.
5. **(선택) 계정 지우기·코드 다시 만들기** 설정 메뉴.
