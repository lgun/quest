/**
 * Firebase 웹 앱 설정값 (Firebase 콘솔 > 프로젝트 설정 > 내 앱).
 * apiKey 는 앱 안에 그대로 들어가는 공개용 식별자라 저장소에 있어도 괜찮아요.
 * 실제 접근은 firestore.rules 로 막아요.
 * EXPO_PUBLIC_FIREBASE_API_KEY 를 빈 값으로 주면 서버 없이 이 기기 안에서만 동작해요(체험 모드).
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? 'AIzaSyDZxXJMF7mpBenO-7mojCpjZoUUalj_M0Y',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'quest-8bb59.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? 'quest-8bb59',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'quest-8bb59.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '337315275877',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '1:337315275877:web:cdec8ea9b3196593b8928c',
};

export const cloudEnabled = !!firebaseConfig.apiKey && !!firebaseConfig.appId;
