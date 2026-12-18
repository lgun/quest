import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import type { Here } from './geo';

/** asking: 허용을 묻거나 위치를 찾는 중 · on: 위치를 알고 있음 · off: 허용하지 않았거나 찾지 못함 */
export type LocationStatus = 'asking' | 'on' | 'off';

/**
 * 앱을 보는 동안 내 위치를 따라가요. 허용하지 않으면 here 는 null 이고, 그때는 거리 없이 장소 이름만 보여요.
 * 앱이 꺼져 있을 때는 위치를 쓰지 않아요. retry() 로 다시 허용을 물어요.
 */
export function useHere(): { here: Here | null; status: LocationStatus; retry: () => void } {
  const [here, setHere] = useState<Here | null>(null);
  const [status, setStatus] = useState<LocationStatus>('asking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    let stop: (() => void) | undefined;
    const got = ({ coords }: Location.LocationObject) => {
      if (!alive) return;
      setHere({
        lat: coords.latitude,
        lng: coords.longitude,
        heading: coords.heading != null && coords.heading >= 0 ? coords.heading : null,
      });
      setStatus('on');
    };
    (async () => {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!alive) return;
      if (!granted) return setStatus('off');
      // 먼저 한 번 받아 보고(못 받으면 꺼짐으로), 그 뒤로는 움직일 때마다 따라가요.
      got(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 10, timeInterval: 5000 },
        got,
      );
      if (alive) stop = () => sub.remove();
      else sub.remove();
    })().catch((e) => {
      console.warn('[quest] location', e);
      if (alive) setStatus('off');
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('asking');
    setAttempt((n) => n + 1);
  }, []);

  return { here, status, retry };
}
