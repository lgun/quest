/**
 * 이모티콘: 지도 화면에서 눌러 상대에게 보내는 짧은 감정 표현이에요.
 * 서버에는 id 만 오가요. 모르는 id (더 새 버전에서 온 것)는 그냥 넘겨요.
 * 문구는 게임의 알림 줄처럼 "~합니다"로 써요 (예: 🥰 꼬앵이가 행복해합니다).
 */
export type Reaction = { id: string; emoji: string; verb: string };

export const REACTIONS: readonly Reaction[] = [
  // 감정
  { id: 'happy', emoji: '🥰', verb: '행복해합니다' },
  { id: 'content', emoji: '🙂', verb: '만족해합니다' },
  { id: 'love', emoji: '❤️', verb: '사랑을 보냅니다' },
  { id: 'sad', emoji: '🥲', verb: '슬퍼합니다' },
  { id: 'cry', emoji: '😭', verb: '울고 있습니다' },
  { id: 'angry', emoji: '😡', verb: '화를 냅니다' },
  // 상황
  { id: 'thanks', emoji: '🙏', verb: '고마워합니다' },
  { id: 'cheer', emoji: '💪', verb: '응원합니다' },
];

export const reactionOf = (id: string) => REACTIONS.find((r) => r.id === id);

/** 상대 휴대폰 알림은 이 간격에 한 번만 보내요. 연달아 눌러도 알림이 쏟아지지 않게요. */
export const REACTION_PUSH_GAP = 60_000;
/** 앱을 켰을 때 밀려 있던 이모티콘은 마지막 몇 개만 보여 줘요. */
export const REACTION_QUEUE_MAX = 8;
