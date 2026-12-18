import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, display } from '../theme';

export type Tab = 'map' | 'quests' | 'create' | 'settings';

const TABS: { id: Tab; label: string }[] = [
  { id: 'map', label: '지도' },
  { id: 'quests', label: '퀘스트' },
  { id: 'create', label: '작성' },
  { id: 'settings', label: '설정' },
];

/** 일시정지 메뉴 상단 탭. 전환은 애니메이션 없이 즉시. */
export function MenuTabs({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <View style={styles.bar}>
      {TABS.map((t) => {
        const on = t.id === current;
        return (
          <Pressable key={t.id} onPress={() => onChange(t.id)} hitSlop={8} style={styles.tab}>
            <Text style={[display(13, 0.14), { opacity: on ? 1 : 0.45 }]}>{t.label}</Text>
            <View style={[styles.underline, on && { backgroundColor: colors.goal }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 22,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.18)',
  },
  tab: { paddingBottom: 0 },
  underline: { height: 2, marginTop: 8 },
});
