import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { GameMap, GameMapHandle } from '../components/GameMap';
import { Objective } from '../components/Objective';
import { placeLabel } from '../geo';
import { canReport, nameOf, Quest, useQuests, waitingConfirm } from '../store';
import { body, colors, display, onMapShadow, SUBTITLE_BOTTOM } from '../theme';

const isToday = (t?: number) => !!t && new Date(t).toDateString() === new Date().toDateString();

/**
 * ② 지도 (기본 화면)
 * UI는 가장자리에만: 왼쪽 위 메뉴, 오른쪽 위 진행 중 목록, 아래 가운데 지금 목표.
 */
export function MapScreen({
  selectedId,
  onSelect,
  onOpenMenu,
  onCreate,
  hidden,
}: {
  /** 메뉴에 가려져 있을 때: 화면 읽기 프로그램이 지도 화면을 읽지 않게 해요 */
  hidden?: boolean;
  selectedId?: string;
  onSelect: (id: string) => void;
  onOpenMenu: () => void;
  onCreate: () => void;
}) {
  const { state, here, locationStatus, retryLocation, completeQuest, reportQuest } = useQuests();
  const map = useRef<GameMapHandle>(null);
  const insets = useSafeAreaInsets();

  const mine = state.quests.filter((q) => q.to === 'me');
  const active = mine.filter((q) => !q.completedAt).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
  const doneToday = mine.filter((q) => isToday(q.completedAt)).slice(0, 2);
  const tracked: Quest | undefined = active.find((q) => q.id === selectedId) ?? active[0];
  const place = tracked?.place;

  const goals = active.flatMap((q) => (q.place ? [{ id: q.id, place: q.place }] : []));
  // 가장자리 HUD 가 가리는 만큼 비워 두고, 그 안에 나와 목표가 함께 보이게 맞춰요.
  const padding = { top: insets.top + 64, right: 56, bottom: insets.bottom + 168, left: 56 };

  return (
    <View style={styles.root} aria-hidden={hidden} pointerEvents={hidden ? 'none' : 'auto'}>
      <GameMap
        ref={map}
        goals={goals}
        selectedId={tracked?.id}
        onSelect={onSelect}
        here={here}
        padding={padding}
        safeBottom={insets.bottom}
      />

      {/* 왼쪽 위: 일시정지 메뉴 열기 */}
      <Pressable onPress={onOpenMenu} hitSlop={12} style={[styles.menu, { top: insets.top + 14 }]}>
        <Text style={[display(12, 0.2), onMapShadow, { opacity: 0.9 }]}>❚❚  퀘스트 {active.length}</Text>
      </Pressable>

      {/* 오른쪽 위: 진행 중 */}
      {(active.length > 0 || doneToday.length > 0) && (
        <View style={[styles.objectives, { top: insets.top + 44 }]}>
          <Text style={[display(10, 0.2), { opacity: 0.6, marginBottom: 4 }]}>진행 중</Text>
          {doneToday.map((q) => (
            <View key={q.id} style={styles.objRow}>
              <View style={[styles.square, styles.squareDone]} />
              <Text numberOfLines={1} style={[body(12), styles.objDone]}>
                {q.title}
              </Text>
            </View>
          ))}
          {active.map((q) => {
            const on = q.id === tracked?.id;
            return (
              <Pressable key={q.id} onPress={() => onSelect(q.id)} style={styles.objRow} hitSlop={4}>
                <View style={[styles.square, on && { borderColor: colors.goal }]} />
                <Text numberOfLines={1} style={[body(12), { flex: 1, opacity: on ? 1 : 0.75 }]}>
                  {q.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* 아래 가운데: 지금 목표 (자막처럼 한 줄) */}
      <View style={[styles.subtitle, { bottom: insets.bottom + SUBTITLE_BOTTOM }]} pointerEvents="none">
        {tracked ? (
          <Objective
            text={tracked.objective}
            highlights={tracked.highlights}
            style={[body(15), onMapShadow, { textAlign: 'center' }]}
          />
        ) : (
          <Text style={[body(15), onMapShadow, { textAlign: 'center', opacity: 0.8 }]}>진행 중인 퀘스트가 없어요.</Text>
        )}
      </View>

      {/* 아래: 내 위치 · 장소 · 완료 */}
      <View style={[styles.bottom, { bottom: insets.bottom + 28 }]}>
        <Pressable
          onPress={() => (here ? map.current?.centerOnMe() : retryLocation())}
          accessibilityRole="button"
          accessibilityLabel={here ? '내 위치로 지도 옮기기' : '내 위치 켜기'}
          style={({ pressed }) => [styles.locate, pressed && { opacity: 0.75 }]}
        >
          <Svg width={20} height={20} viewBox="-13 -13 26 26" opacity={here ? 1 : 0.4}>
            <Path d="M0 -11 L8 8 L0 3 L-8 8 Z" fill={here ? colors.me : 'none'} stroke="#fff" strokeWidth={1.5} strokeLinejoin="round" />
          </Svg>
        </Pressable>
        <View style={styles.placeText}>
          {!!(place || tracked) && (
            <Text numberOfLines={1} style={[body(13), onMapShadow, { opacity: 0.9 }]}>
              {place ? placeLabel(place, here) : '장소 없음'}
            </Text>
          )}
          {tracked && waitingConfirm(tracked) && (
            <Text numberOfLines={1} style={[body(11), onMapShadow, { opacity: 0.6 }]}>
              {nameOf(state, 'partner')}의 확인을 기다리는 중
            </Text>
          )}
          {locationStatus !== 'on' && (
            <Text numberOfLines={1} style={[body(11), onMapShadow, { opacity: 0.6 }]}>
              {locationStatus === 'asking' ? '내 위치 찾는 중…' : '내 위치 꺼짐 · 화살표를 눌러 켜기'}
            </Text>
          )}
        </View>
        {tracked && waitingConfirm(tracked) ? (
          // 내가 "다 했어요"를 눌렀고, 보낸 사람이 확인해야 끝나요.
          <View style={[styles.complete, styles.waiting]}>
            <Text style={display(13, 0.12)}>확인 대기</Text>
          </View>
        ) : tracked ? (
          <Pressable
            onPress={() => (canReport(tracked) ? reportQuest(tracked.id) : completeQuest(tracked.id))}
            style={({ pressed }) => [styles.complete, pressed && { opacity: 0.75 }]}
          >
            <Text style={[display(13, 0.12), { color: '#000' }]}>{canReport(tracked) ? '다 했어요' : '완료 ✓'}</Text>
          </Pressable>
        ) : (
          <Pressable onPress={onCreate} style={({ pressed }) => [styles.complete, pressed && { opacity: 0.75 }]}>
            <Text style={[display(13, 0.12), { color: '#000' }]}>퀘스트 쓰기</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.mapGround },
  menu: { position: 'absolute', left: 18 },
  objectives: {
    position: 'absolute',
    right: 14,
    width: 178,
    backgroundColor: colors.hud,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  objRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 3 },
  square: { width: 10, height: 10, borderWidth: 1.5, borderColor: '#fff' },
  squareDone: { backgroundColor: colors.done, borderColor: colors.done },
  objDone: { flex: 1, opacity: 0.5, textDecorationLine: 'line-through' },
  subtitle: { position: 'absolute', left: 24, right: 24 },
  bottom: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  locate: { width: 44, height: 44, backgroundColor: colors.hud, alignItems: 'center', justifyContent: 'center' },
  placeText: { flex: 1, paddingBottom: 2 },
  complete: { backgroundColor: '#fff', paddingVertical: 11, paddingHorizontal: 16 },
  waiting: { backgroundColor: colors.hud },
});
