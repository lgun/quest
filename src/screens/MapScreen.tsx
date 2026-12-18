import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FakeMap } from '../components/FakeMap';
import { Objective } from '../components/Objective';
import { distanceFromMe, placeById, Quest, useQuests } from '../store';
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
}: {
  selectedId?: string;
  onSelect: (id: string) => void;
  onOpenMenu: () => void;
  onCreate: () => void;
}) {
  const { state, completeQuest } = useQuests();
  const insets = useSafeAreaInsets();

  const mine = state.quests.filter((q) => q.to === 'me');
  const active = mine.filter((q) => !q.completedAt).sort((a, b) => (a.due ?? Infinity) - (b.due ?? Infinity));
  const doneToday = mine.filter((q) => isToday(q.completedAt)).slice(0, 2);
  const tracked: Quest | undefined = active.find((q) => q.id === selectedId) ?? active[0];
  const place = placeById(tracked?.placeId);

  const goals = active
    .map((q) => ({ id: q.id, place: placeById(q.placeId) }))
    .filter((g): g is { id: string; place: NonNullable<typeof g.place> } => !!g.place);

  return (
    <View style={styles.root}>
      <FakeMap goals={goals} selectedId={tracked?.id} onSelect={onSelect} />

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

      {/* 아래: 미니맵 · 장소 · 완료 */}
      <View style={[styles.bottom, { bottom: insets.bottom + 16 }]}>
        <View style={styles.mini}>
          <FakeMap goals={goals} selectedId={tracked?.id} mini />
        </View>
        <Text numberOfLines={2} style={[body(12), onMapShadow, styles.placeText]}>
          {place ? `${place.name} · ${distanceFromMe(place)}m` : tracked ? '장소 없음' : ''}
        </Text>
        {tracked ? (
          <Pressable
            onPress={() => completeQuest(tracked.id)}
            style={({ pressed }) => [styles.complete, pressed && { opacity: 0.75 }]}
          >
            <Text style={[display(13, 0.12), { color: '#000' }]}>완료 ✓</Text>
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
  mini: { width: 104, height: 70, borderWidth: 2, borderColor: 'rgba(255,255,255,0.85)', overflow: 'hidden' },
  placeText: { flex: 1, opacity: 0.9, paddingBottom: 2 },
  complete: { backgroundColor: '#fff', paddingVertical: 11, paddingHorizontal: 16 },
});
