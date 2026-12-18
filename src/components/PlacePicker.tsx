import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { distanceLabel, distanceM, Here, Place } from '../geo';
import { Frame } from '../map/Frame';
import { searchPage } from '../map/searchPage';
import type { FrameHandle, FrameMessage } from '../map/types';
import { body, colors, display } from '../theme';

type Found = Place & { category: string };

const same = (a?: Place, b?: Place) => !!a && !!b && a.name === b.name && a.lat === b.lat && a.lng === b.lng;

/** 퀘스트 장소 고르기: 카카오 장소 검색. 내 위치를 알면 가까운 곳부터 보여요. */
export function PlacePicker({
  here,
  current,
  onPick,
  onClose,
}: {
  here: Here | null;
  current?: Place;
  onPick: (p: Place | undefined) => void;
  onClose: () => void;
}) {
  const frame = useRef<FrameHandle>(null);
  const html = useMemo(() => searchPage(), []);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [items, setItems] = useState<Found[]>([]);
  const reqId = useRef(0);
  const hereRef = useRef(here);
  hereRef.current = here;

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      reqId.current++;
      setItems([]);
      setStatus('idle');
      return;
    }
    setStatus('busy');
    if (!ready) return; // 준비되면 다시 돌아요
    const t = setTimeout(() => {
      const id = ++reqId.current;
      const h = hereRef.current;
      frame.current?.send({ type: 'search', id, query: q, near: h ? { lat: h.lat, lng: h.lng } : null });
    }, 300);
    return () => clearTimeout(t);
  }, [query, ready]);

  const onMessage = (m: FrameMessage) => {
    if (m.type === 'ready') setReady(true);
    else if (m.type === 'error') setFailed(true);
    else if (m.type === 'results' && m.id === reqId.current) {
      if (Array.isArray(m.items)) {
        setItems(m.items as Found[]);
        setStatus('done');
      } else setStatus('error');
    }
  };

  const note = failed
    ? '장소 검색을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'
    : status === 'idle'
      ? here
        ? '가까운 곳부터 보여요. 예: 편의점, 세탁소, 역삼역'
        : '예: 편의점, 세탁소, 역삼역'
      : status === 'busy' && items.length === 0
        ? '찾는 중…'
        : status === 'done' && items.length === 0
          ? '찾는 장소가 없어요.'
          : status === 'error'
            ? '검색하지 못했어요. 잠시 뒤 다시 해 주세요.'
            : '';

  return (
    <View style={styles.root}>
      <View style={styles.search}>
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="장소 이름이나 주소"
          placeholderTextColor={colors.faint}
          returnKeyType="search"
          style={styles.input}
        />
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={[display(12, 0.16), styles.close]}>닫기</Text>
        </Pressable>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <Pressable onPress={() => onPick(undefined)} style={({ pressed }) => [styles.row, !current && styles.rowOn, pressed && styles.pressed]}>
          <Text style={[body(15), { color: current ? colors.muted : '#000' }]}>장소 없음</Text>
        </Pressable>
        {current && !items.some((it) => same(it, current)) && (
          <View style={[styles.row, styles.rowOn]}>
            <Text numberOfLines={1} style={[body(15), styles.name, { color: '#000' }]}>
              {current.name}
            </Text>
          </View>
        )}
        {items.map((it, i) => {
          const on = same(it, current);
          const sub = [it.category, it.address].filter(Boolean).join(' · ');
          return (
            <Pressable
              key={`${i}-${it.name}`}
              onPress={() => onPick({ name: it.name, lat: it.lat, lng: it.lng, ...(it.address ? { address: it.address } : {}) })}
              style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && !on && styles.pressed]}
            >
              <View style={styles.texts}>
                <Text numberOfLines={1} style={[body(15), styles.name, on && { color: '#000' }]}>
                  {it.name}
                </Text>
                {!!sub && (
                  <Text numberOfLines={1} style={[body(12), { color: on ? 'rgba(0,0,0,0.6)' : colors.muted }]}>
                    {sub}
                  </Text>
                )}
              </View>
              {here && (
                <Text style={[body(12), styles.dist, { color: on ? '#000' : colors.muted }]}>{distanceLabel(distanceM(here, it))}</Text>
              )}
            </Pressable>
          );
        })}
        {!!note && <Text style={[body(13), styles.note]}>{note}</Text>}
      </ScrollView>

      {/* 검색만 하는 보이지 않는 페이지 */}
      <Frame ref={frame} html={html} onMessage={onMessage} style={styles.hidden} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.bg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.goal,
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    paddingVertical: 14,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  close: { opacity: 0.75, flexShrink: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowOn: { backgroundColor: '#fff' },
  pressed: { backgroundColor: 'rgba(255,255,255,0.06)' },
  texts: { flex: 1, gap: 2 },
  name: { color: colors.text },
  dist: { flexShrink: 0 },
  note: { color: colors.muted, paddingHorizontal: 20, paddingVertical: 16 },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0, left: 0, bottom: 0 },
});
