import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { ME_POS, PARTNER_POS, Place } from '../store';
import { colors } from '../theme';

/**
 * 시안용 다크 지도. 4단계에서 카카오맵(다크 스타일)으로 바꿀 자리예요.
 * 좌표는 0~1 비율이라 실제 지도에선 위도·경도로만 바꾸면 돼요.
 */

type Pt = { x: number; y: number };

// 큰길 (비율 좌표)
const ROADS: Pt[][] = [
  [{ x: 0, y: 0.3 }, { x: 1, y: 0.37 }],
  [{ x: 0, y: 0.64 }, { x: 1, y: 0.6 }],
  [{ x: 0.3, y: 0 }, { x: 0.42, y: 1 }],
  [{ x: 0.76, y: 0 }, { x: 0.66, y: 1 }],
];
// 골목
const LANES: Pt[][] = [
  [{ x: 0, y: 0.13 }, { x: 1, y: 0.17 }],
  [{ x: 0, y: 0.47 }, { x: 1, y: 0.49 }],
  [{ x: 0, y: 0.8 }, { x: 1, y: 0.76 }],
  [{ x: 0.1, y: 0 }, { x: 0.16, y: 1 }],
  [{ x: 0.54, y: 0 }, { x: 0.54, y: 1 }],
  [{ x: 0.92, y: 0 }, { x: 0.88, y: 1 }],
];

export function FakeMap({
  goals,
  selectedId,
  onSelect,
  mini,
}: {
  goals: { id: string; place: Place }[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  mini?: boolean;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
  };
  const { w, h } = size;
  const P = (p: Pt) => ({ x: p.x * w, y: p.y * h });
  const line = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${P(p).x.toFixed(1)} ${P(p).y.toFixed(1)}`).join(' ');

  const selected = goals.find((g) => g.id === selectedId);
  const me = P(ME_POS);
  const partner = P(PARTNER_POS);
  const k = mini ? 0.35 : 1; // 미니맵은 선·마커를 작게

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents={mini ? 'none' : 'box-none'}>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Rect width={w} height={h} fill={colors.mapGround} />
          {/* 강 */}
          <Path
            d={`M0 ${h * 0.9} C${w * 0.3} ${h * 0.86} ${w * 0.55} ${h * 0.97} ${w} ${h * 0.9} L${w} ${h} L0 ${h} Z`}
            fill={colors.mapWater}
          />
          {/* 공원 */}
          <Rect x={w * 0.44} y={h * 0.4} width={w * 0.08} height={h * 0.05} fill="#1E2A24" />
          <G stroke={colors.mapRoad} fill="none" strokeLinecap="square">
            {LANES.map((r, i) => (
              <Path key={`l${i}`} d={line(r)} strokeWidth={4 * k} />
            ))}
            {ROADS.map((r, i) => (
              <Path key={`r${i}`} d={line(r)} strokeWidth={11 * k} />
            ))}
          </G>

          {/* 목표까지 노란 점선 (5단계에서 카카오 도보 경로로 바꿔요) */}
          {selected && (
            <Path
              d={`M${me.x} ${me.y} L${me.x} ${P(selected.place).y} L${P(selected.place).x} ${P(selected.place).y}`}
              stroke={colors.goal}
              strokeWidth={3 * k}
              strokeDasharray={`${6 * k} ${5 * k}`}
              fill="none"
            />
          )}

          {/* 목표 장소: 노란 원 */}
          {goals.map((g) => {
            const p = P(g.place);
            const on = g.id === selectedId;
            return (
              <G key={g.id} opacity={on || mini ? 1 : 0.55}>
                <Circle cx={p.x} cy={p.y} r={(on ? 17 : 12) * k} fill="rgba(242,194,48,0.18)" stroke={colors.goal} strokeWidth={2 * k} />
                <Circle cx={p.x} cy={p.y} r={(on ? 5 : 4) * k} fill={colors.goal} />
              </G>
            );
          })}

          {/* 상대: 분홍 사각형 */}
          <Rect
            x={partner.x - 7 * k}
            y={partner.y - 7 * k}
            width={14 * k}
            height={14 * k}
            fill={colors.partner}
            stroke="#fff"
            strokeWidth={1.5 * k}
          />
          {/* 나: 파란 화살표 */}
          <Path
            d={`M${me.x} ${me.y - 11 * k} L${me.x + 8 * k} ${me.y + 8 * k} L${me.x} ${me.y + 3 * k} L${me.x - 8 * k} ${me.y + 8 * k} Z`}
            fill={colors.me}
            stroke="#fff"
            strokeWidth={1.5 * k}
            strokeLinejoin="round"
          />
        </Svg>
      )}

      {!mini && w > 0 && selected && <Pulse x={P(selected.place).x} y={P(selected.place).y} />}

      {!mini &&
        w > 0 &&
        onSelect &&
        goals.map((g) => {
          const p = P(g.place);
          return (
            <Pressable
              key={`hit-${g.id}`}
              onPress={() => onSelect(g.id)}
              accessibilityLabel="목표 장소"
              style={[styles.hit, { left: p.x - 24, top: p.y - 24 }]}
            />
          );
        })}
    </View>
  );
}

/** 고른 목표 장소에서 천천히 퍼지는 링 */
function Pulse({ x, y }: { x: number; y: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  const R = 17;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          left: x - R,
          top: y - R,
          width: R * 2,
          height: R * 2,
          borderRadius: R,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  hit: { position: 'absolute', width: 48, height: 48 },
  pulse: { position: 'absolute', borderWidth: 1.5, borderColor: colors.goal },
});
