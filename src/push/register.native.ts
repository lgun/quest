import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * 이 휴대폰의 푸시 주소(Expo 푸시 토큰)를 받아요.
 * 실제 기기, 알림 허용, EAS 프로젝트 ID가 모두 있어야 해요. 하나라도 없으면 null.
 */
export async function registerForPush(): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('quest', {
      name: '퀘스트',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 120, 80, 120],
      lightColor: '#F2C230',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  const status = current.status === 'granted' ? current.status : (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;

  const projectId =
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return null;

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

/**
 * 앱을 보고 있을 때는 화면 연출이 대신 뜨니까, 위쪽 배너는 띄우지 않고 알림 목록에만 남겨요.
 * 이모티콘은 화면에 떴다 사라지면 끝이라 목록에도 남기지 않아요.
 */
export function setForegroundHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => ({
      shouldShowBanner: false,
      shouldShowList: n.request.content.data?.kind !== 'reaction',
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}
