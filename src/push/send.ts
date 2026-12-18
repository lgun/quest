// 상대 휴대폰으로 알림을 보내요. Expo 푸시 서비스는 무료라서 Firebase 유료 요금제가 필요 없어요.
// 실패해도 앱 사용에는 영향이 없게 조용히 넘어가요 (퀘스트 자체는 서버로 이미 전달돼요).
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export type PushMessage = { title: string; body?: string; data?: Record<string, string> };

export async function sendPush(token: string, msg: PushMessage): Promise<boolean> {
  if (!/^Expo(nent)?PushToken\[.+\]$/.test(token)) return false;
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: token, sound: 'default', channelId: 'quest', priority: 'high', ...msg }),
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { data?: { status?: string } };
    return json.data?.status === 'ok';
  } catch {
    return false;
  }
}
