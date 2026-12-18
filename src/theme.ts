import { Platform, TextStyle } from 'react-native';

/**
 * 스타일 규칙 (기획 페이지 그대로)
 * - 색은 의미로만: 노랑 = 목표, 파랑 = 나, 분홍 = 상대, 초록 = 완료. 그 외엔 흑백.
 * - 모서리 0, 테두리·그림자 대신 여백과 명암.
 */
export const colors = {
  bg: '#0D0D0F',
  hud: 'rgba(8,8,10,0.78)',
  dim: 'rgba(0,0,0,0.5)',
  text: '#FFFFFF',
  muted: 'rgba(255,255,255,0.55)',
  faint: 'rgba(255,255,255,0.35)',
  line: 'rgba(255,255,255,0.12)',
  goal: '#F2C230',
  me: '#4AA8FF',
  partner: '#FF4F8B',
  done: '#3ECF6E',
  /** 목표 원 안쪽을 옅게 채우는 노랑 */
  goalSoft: 'rgba(242,194,48,0.18)',
  // 지도: 땅 · 길 · 물 · 건물 · 공원. 가게 이름 같은 건 그리지 않아요.
  mapGround: '#1C1F22',
  mapRoad: '#2D3237',
  mapWater: '#17262F',
  mapBlock: '#22262A',
  mapGreen: '#1E2A24',
  /** 지도 위 길 이름 · 역 이름 */
  mapLabel: 'rgba(255,255,255,0.38)',
  mapLabelStrong: 'rgba(255,255,255,0.6)',
} as const;

/** 퀘스트 도착·완료: 0.3초 페이드인, 2.5초 유지, 0.4초 페이드아웃 */
export const timing = {
  fadeIn: 300,
  hold: 2500,
  fadeOut: 400,
} as const;

/**
 * 이모티콘 줄: 아래에서 올라와 2.5초 머물고 위로 사라져요.
 * 뒤에 밀린 게 있으면 0.3초(quick + out)만에 넘어가요. sent 는 내가 보냈을 때의 확인 줄.
 */
export const reactionTiming = {
  in: 120,
  out: 120,
  quick: 180,
  hold: 2500,
  sent: 1200,
} as const;

const condensed = Platform.select({
  ios: 'AvenirNextCondensed-Heavy',
  android: 'sans-serif-condensed',
  default: '"Arial Narrow", "Helvetica Neue", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
});

/** 제목·탭: 굵은 좁은 고딕, 자간 넓게 */
export const display = (size: number, spacing = 0.06): TextStyle => ({
  fontFamily: condensed,
  fontWeight: '800',
  fontSize: size,
  letterSpacing: size * spacing,
  color: colors.text,
});

/** 본문·자막: 일반 고딕 14–15, 지도 위에선 그림자로 가독성 확보 */
export const body = (size = 15): TextStyle => ({
  fontSize: size,
  lineHeight: Math.round(size * 1.45),
  color: colors.text,
});

/** 지도 위 자막(지금 목표)의 아래 여백. 도착 장면과 지도에서 같은 자리에 떠요. */
export const SUBTITLE_BOTTOM = 92;

/** 이모티콘 줄의 아래 여백. 자막(두 줄까지) 바로 위에 떠요. */
export const REACTION_BOTTOM = SUBTITLE_BOTTOM + 64;

export const onMapShadow: TextStyle = {
  textShadowColor: 'rgba(0,0,0,0.9)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 3,
};
