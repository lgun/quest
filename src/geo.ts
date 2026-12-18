/** 장소와 거리 계산. 화면과 서버 코드가 함께 써요. */

export type LatLng = { lat: number; lng: number };

/** 퀘스트 목표 장소. 카카오 장소 검색에서 골라요. */
export type Place = LatLng & { name: string; address?: string };

/** 지금 내 위치. heading 은 내가 바라보는 방향(도), 모르면 null */
export type Here = LatLng & { heading: number | null };

/** 두 지점 사이 거리 (미터) */
export const distanceM = (a: LatLng, b: LatLng) => {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
};

/** 380m · 1.2km */
export const distanceLabel = (m: number) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)}m` : `${(m / 1000).toFixed(1)}km`);

/** "역삼 편의점 · 380m". 내 위치를 모르면 이름만 */
export const placeLabel = (place: Place, here: LatLng | null) =>
  here ? `${place.name} · ${distanceLabel(distanceM(here, place))}` : place.name;

/** 서버에서 읽은 값이 장소 모양일 때만 돌려줘요. */
export const readPlace = (v: unknown): Place | null => {
  const p = v as Partial<Place> | null;
  if (!p || typeof p.name !== 'string' || typeof p.lat !== 'number' || typeof p.lng !== 'number') return null;
  return { name: p.name, lat: p.lat, lng: p.lng, ...(typeof p.address === 'string' ? { address: p.address } : {}) };
};
