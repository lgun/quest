// 웹: 브라우저 기본 저장소에 로그인 상태를 남겨요.
import { FirebaseApp } from 'firebase/app';
import { browserLocalPersistence, initializeAuth } from 'firebase/auth';

export const makeAuth = (app: FirebaseApp) => initializeAuth(app, { persistence: browserLocalPersistence });
