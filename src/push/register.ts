// 웹에서는 푸시 알림을 받지 않아요. 휴대폰 앱에서만 받아요 (register.native.ts).
export async function registerForPush(): Promise<string | null> {
  return null;
}

export function setForegroundHandler() {}
