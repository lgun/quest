import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Objective } from '../components/Objective';
import { Button } from '../components/Rows';
import { placeLabel } from '../geo';
import { canComplete, canReport, dueLabel, elapsedLabel, josa, nameOf, Quest, useQuests, waitingConfirm } from '../store';
import { body, colors, display } from '../theme';

type Box = 'received' | 'self' | 'sent';

const BOXES: { id: Box; label: string; match: (q: Quest) => boolean }[] = [
  { id: 'received', label: '받은', match: (q) => q.from === 'partner' && q.to === 'me' },
  { id: 'self', label: '내 할 일', match: (q) => q.from === 'me' && q.to === 'me' },
  { id: 'sent', label: '보낸', match: (q) => q.from === 'me' && q.to === 'partner' },
];

const EMPTY: Record<Box, string> = {
  received: '받은 퀘스트가 없어요.',
  self: '나에게 쓴 퀘스트가 없어요.',
  sent: '보낸 퀘스트가 없어요.',
};

/**
 * ④ 퀘스트 목록: 게임 일시정지 메뉴처럼.
 * 위는 분류, 가운데는 목록(고른 줄은 흰 배경 반전), 아래는 고른 퀘스트 상세.
 */
export function QuestsScreen({ onShowOnMap, initialId }: { onShowOnMap: (id: string) => void; initialId?: string }) {
  const { state, here, completeQuest, reportQuest } = useQuests();
  const insets = useSafeAreaInsets();

  const initialBox = useMemo<Box>(() => {
    const q = state.quests.find((x) => x.id === initialId);
    return (q && BOXES.find((b) => b.match(q))?.id) || 'received';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [box, setBox] = useState<Box>(initialBox);
  const [selectedId, setSelectedId] = useState<string | undefined>(initialId);

  const list = useMemo(() => {
    const m = BOXES.find((b) => b.id === box)!.match;
    const items = state.quests.filter(m);
    const open = items.filter((q) => !q.completedAt);
    const done = items.filter((q) => q.completedAt).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));
    return [...open, ...done];
  }, [state.quests, box]);

  useEffect(() => {
    if (!list.find((q) => q.id === selectedId)) setSelectedId(list[0]?.id);
  }, [list, selectedId]);

  const sel = list.find((q) => q.id === selectedId);
  const place = sel?.place;
  const canAct = sel && (canComplete(sel) || canReport(sel));
  const partner = nameOf(state, 'partner');
  const sentToPartner = !!sel && sel.from === 'me' && sel.to === 'partner';

  return (
    <View style={styles.root}>
      <View style={styles.boxes}>
        {BOXES.map((b) => {
          const n = state.quests.filter((q) => b.match(q) && !q.completedAt).length;
          const on = b.id === box;
          return (
            <Pressable key={b.id} onPress={() => setBox(b.id)} hitSlop={8}>
              <Text style={[display(12, 0.12), { opacity: on ? 1 : 0.45 }]}>
                {b.label} {n}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 + insets.bottom }}>
        {list.length === 0 && <Text style={[body(14), styles.empty]}>{EMPTY[box]}</Text>}
        {list.map((q) => {
          const on = q.id === sel?.id;
          const done = !!q.completedAt;
          return (
            <Pressable key={q.id} onPress={() => setSelectedId(q.id)} style={[styles.item, on && styles.itemOn]}>
              <Text numberOfLines={1} style={[body(15), { flex: 1, color: on ? '#000' : '#fff', opacity: done && !on ? 0.45 : 1 }]}>
                {q.title}
                {done ? '  ✓' : ''}
              </Text>
              {/* 상대가 "다 했어요"를 눌러 내 확인을 기다리는 퀘스트 */}
              {!done && q.from === 'me' && q.to === 'partner' && !!q.reportedAt && <View style={[styles.dot, { backgroundColor: colors.partner }]} />}
              {!done && q.place && <View style={[styles.dot, { backgroundColor: colors.goal }]} />}
            </Pressable>
          );
        })}

        {sel && (
          <View style={styles.detail}>
            <Text style={display(20, 0.04)}>{sel.title}</Text>
            <Text style={[body(13), styles.meta]}>
              {[`${nameOf(state, sel.from)} → ${nameOf(state, sel.to)}`, dueLabel(sel.due)].filter(Boolean).join(' · ')}
            </Text>
            <Objective text={sel.objective} highlights={sel.highlights} style={body(15)} />
            {place && (
              <View style={styles.placeRow}>
                <View style={styles.placeMark} />
                <Text style={[body(14), { opacity: 0.75 }]}>
                  {placeLabel(place, here)}
                </Text>
              </View>
            )}
            {sel.completedAt ? (
              <Text style={[body(13), { color: colors.done, marginTop: 14 }]}>
                완료 · {elapsedLabel(sel)}
              </Text>
            ) : sentToPartner ? (
              <Text style={[body(13), { color: colors.partner, marginTop: 14 }]}>
                {sel.completer !== 'from'
                  ? `${josa(partner, '이', '가')} 진행 중`
                  : sel.reportedAt
                    ? `${josa(partner, '이', '가')} 다 했대요. 확인해 주세요.`
                    : `${josa(partner, '이', '가')} 진행 중 · 내가 확인하면 끝나요`}
              </Text>
            ) : waitingConfirm(sel) ? (
              <Text style={[body(13), { color: colors.partner, marginTop: 14 }]}>{partner}의 확인을 기다리는 중</Text>
            ) : canReport(sel) ? (
              <Text style={[body(13), { color: colors.partner, marginTop: 14 }]}>
                다 하고 알리면 {josa(partner, '이', '가')} 확인해요
              </Text>
            ) : null}
          </View>
        )}
      </ScrollView>

      {canAct && (
        <View style={[styles.actions, { bottom: insets.bottom + 16 }]}>
          {place && sel.to === 'me' && <Button kind="outline" label="지도에서 보기" onPress={() => onShowOnMap(sel.id)} />}
          {canReport(sel) ? (
            <Button label="다 했어요" onPress={() => reportQuest(sel.id)} />
          ) : (
            <Button label={sentToPartner ? '완료 확인 ✓' : '완료 ✓'} onPress={() => completeQuest(sel.id)} />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  boxes: { flexDirection: 'row', gap: 18, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10 },
  empty: { opacity: 0.5, paddingHorizontal: 20, paddingVertical: 18 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingLeft: 17,
    paddingRight: 20,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  itemOn: { backgroundColor: '#fff', borderLeftColor: colors.goal },
  dot: { width: 7, height: 7 },
  detail: {
    marginHorizontal: 20,
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.18)',
  },
  meta: { opacity: 0.6, marginTop: 2, marginBottom: 10 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  placeMark: { width: 8, height: 8, backgroundColor: colors.goal },
  actions: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', gap: 10 },
});
