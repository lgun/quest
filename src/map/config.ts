/**
 * 지도 그림: OpenFreeMap (OpenStreetMap 자료, 키·요금 없음). 길과 건물만 우리 색으로 그려요.
 * 카카오맵·구글 지도는 한국에서 어두운 색·가게 이름 숨기기를 지원하지 않아서 쓰지 않아요.
 */
export const MAP_TILES = 'https://tiles.openfreemap.org/planet';
export const MAP_FONTS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
/** 지도를 그리는 라이브러리 (MapLibre GL JS). 버전을 고정해 둬요. */
export const MAPLIBRE = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl';

/**
 * 장소 검색: 카카오 로컬 검색. JavaScript 키 (developers.kakao.com > 내 애플리케이션 > 앱 키).
 * 앱 안에 그대로 들어가는 공개용 키라 저장소에 있어도 괜찮아요.
 * 카카오 콘솔에 등록한 주소(JavaScript SDK 도메인)에서만 동작해요.
 * REST API 키는 쓰지 않아요 (주소 제한이 없어 저장소에 두면 안 돼요).
 */
export const KAKAO_JS_KEY = process.env.EXPO_PUBLIC_KAKAO_JS_KEY ?? '74e488b849269d53b3e2cfc387a22ef3';

/**
 * 폰에서는 페이지를 이 주소에서 연 것처럼 띄워요 (실제로 접속하지는 않아요).
 * 카카오 콘솔에 등록돼 있어야 장소 검색이 돼요. 웹 개발 서버는 http://localhost:8081 을 그대로 써요.
 */
export const PAGE_ORIGIN = 'https://localhost';
