// iOS·Android: 앱을 껐다 켜도 같은 익명 계정으로 남도록 AsyncStorage 에 저장해요.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { initializeAuth, Persistence } from 'firebase/auth';

// getReactNativePersistence 는 React Native 빌드에만 있어서 타입 정의(웹 기준)에는 빠져 있어요.
const { getReactNativePersistence } = FirebaseAuth as unknown as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
};

export const makeAuth = (app: FirebaseApp) =>
  initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
