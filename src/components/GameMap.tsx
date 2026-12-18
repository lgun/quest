import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Here, Place } from '../geo';
import { Frame } from '../map/Frame';
import { mapPage } from '../map/mapPage';
import type { FrameHandle, FrameMessage } from '../map/types';
import { body, onMapShadow } from '../theme';

export type Padding = { top: number; right: number; bottom: number; left: number };
export type GameMapHandle = { centerOnMe: () => void };

/**
 * 어두운 지도. 목표 장소는 노란 원, 나는 파란 화살표, 고른 목표까지 노란 점선.
 * 고른 퀘스트가 바뀌면 나와 목표가 함께 보이게 맞춰요. padding 은 가장자리 HUD 가 가리는 만큼이에요.
 */
export const GameMap = forwardRef<
  GameMapHandle,
  {
    goals: { id: string; place: Place }[];
    selectedId?: string;
    onSelect?: (id: string) => void;
    here: Here | null;
    padding: Padding;
    /** 화면 아래 안전 영역 (지도 출처 글자를 그만큼 올려요) */
    safeBottom: number;
  }
>(function GameMap({ goals, selectedId, onSelect, here, padding, safeBottom }, ref) {
  const frame = useRef<FrameHandle>(null);
  const html = useMemo(() => mapPage(), []);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const message = {
    type: 'state',
    goals: goals.map((g) => ({ id: g.id, lat: g.place.lat, lng: g.place.lng })),
    selectedId: selectedId ?? null,
    me: here,
    pad: padding,
    safeBottom,
  };
  const key = JSON.stringify(message);
  const latest = useRef(message);
  latest.current = message;
  const select = useRef(onSelect);
  select.current = onSelect;

  useEffect(() => {
    if (ready) frame.current?.send(latest.current);
  }, [ready, key]);

  useImperativeHandle(ref, () => ({ centerOnMe: () => frame.current?.send({ type: 'center' }) }), []);

  const onMessage = (m: FrameMessage) => {
    if (m.type === 'ready') setReady(true);
    else if (m.type === 'select' && typeof m.id === 'string') select.current?.(m.id);
    else if (m.type === 'error') setFailed(true);
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Frame ref={frame} html={html} onMessage={onMessage} style={StyleSheet.absoluteFill} />
      {failed && (
        <Text style={[body(12), onMapShadow, styles.failed, { top: padding.top }]} pointerEvents="none">
          지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.
        </Text>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  // 오른쪽 위 "진행 중" 칸과 겹치지 않게 왼쪽에만
  failed: { position: 'absolute', left: 18, right: 220, opacity: 0.6 },
});
