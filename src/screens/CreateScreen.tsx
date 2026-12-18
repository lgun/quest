import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Cycle, Row } from '../components/Rows';
import { nameOf, PLACES, useQuests, Who, words } from '../store';
import { body, colors } from '../theme';

type Due = 'none' | 'hour' | 'tonight' | 'tomorrow';
const DUES: Due[] = ['none', 'hour', 'tonight', 'tomorrow'];
const DUE_LABEL: Record<Due, string> = { none: '없음', hour: '1시간 뒤', tonight: '오늘 21:00', tomorrow: '내일 12:00' };

const dueAt = (d: Due) => {
  const t = new Date();
  if (d === 'none') return undefined;
  if (d === 'hour') return Date.now() + 60 * 60 * 1000;
  if (d === 'tonight') t.setHours(21, 0, 0, 0);
  if (d === 'tomorrow') {
    t.setDate(t.getDate() + 1);
    t.setHours(12, 0, 0, 0);
  }
  return t.getTime();
};

const PLACE_OPTIONS = ['', ...PLACES.map((p) => p.id)];

/** ⑤ 퀘스트 작성: 입력 칸 대신 게임 설정 화면처럼 한 줄씩 */
export function CreateScreen({ onSent }: { onSent?: (to: Who) => void }) {
  const { state, createQuest } = useQuests();
  const insets = useSafeAreaInsets();
  const targets = useMemo<Who[]>(() => (state.partner ? ['partner', 'me'] : ['me']), [state.partner]);

  const [to, setTo] = useState<Who>(targets[0]);
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [highlights, setHighlights] = useState<number[]>([]);
  const [placeId, setPlaceId] = useState('');
  const [due, setDue] = useState<Due>('none');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!targets.includes(to)) setTo('me');
  }, [targets, to]);

  useEffect(() => {
    const n = words(objective).length;
    setHighlights((h) => h.filter((i) => i < n));
  }, [objective]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 2500);
    return () => clearTimeout(t);
  }, [notice]);

  const toggle = (i: number) => setHighlights((h) => (h.includes(i) ? h.filter((x) => x !== i) : [...h, i].sort((a, b) => a - b)));

  const ready = title.trim().length > 0 && objective.trim().length > 0;

  const send = () => {
    createQuest({
      title: title.trim(),
      objective: objective.trim(),
      highlights,
      placeId: placeId || undefined,
      due: dueAt(due),
      to,
    });
    if (to === 'partner') setNotice(`${nameOf(state, 'partner')}에게 퀘스트를 보냈어요.`);
    setTitle('');
    setObjective('');
    setHighlights([]);
    setPlaceId('');
    setDue('none');
    onSent?.(to);
  };

  const whoColor = (w: Who) => (w === 'partner' ? colors.partner : colors.me);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 110 + insets.bottom }}>
        <Row label="대상" onPress={() => targets.length > 1 && setTo(to === 'partner' ? 'me' : 'partner')}>
          {targets.map((w, i) => (
            <Text key={w} style={[body(15), { color: w === to ? whoColor(w) : colors.faint, fontWeight: w === to ? '700' : '400' }]}>
              {i > 0 ? '/ ' : ''}
              {w === 'me' ? '나' : nameOf(state, w)}
            </Text>
          ))}
        </Row>

        <Row label="제목">
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="예: 아이스크림 원정"
            placeholderTextColor={colors.faint}
            maxLength={24}
            style={[styles.input, styles.inputRight]}
          />
        </Row>

        <View style={styles.block}>
          <Text style={styles.label}>목표 문장</Text>
          <TextInput
            value={objective}
            onChangeText={setObjective}
            placeholder="예: 편의점에 가서 초코 아이스크림 사오기"
            placeholderTextColor={colors.faint}
            multiline
            maxLength={60}
            style={[styles.input, styles.objectiveInput]}
          />
          {objective.trim().length > 0 && (
            <View style={styles.chips}>
              {words(objective).map((w, i) => {
                const on = highlights.includes(i);
                return (
                  <Pressable
                    key={`${i}-${w}`}
                    onPress={() => toggle(i)}
                    style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={[body(15), on && { color: colors.goal, fontWeight: '700' }]}>{w}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          <Text style={styles.hint}>강조할 단어를 눌러 노란색으로</Text>
        </View>

        <Cycle
          label="장소"
          options={PLACE_OPTIONS}
          value={placeId}
          onChange={setPlaceId}
          render={(id) => PLACES.find((p) => p.id === id)?.name ?? '없음'}
        />
        <Cycle label="마감" options={DUES} value={due} onChange={setDue} render={(d) => DUE_LABEL[d]} />
      </ScrollView>

      {!!notice && (
        <View style={styles.notice}>
          <Text style={[body(13), { textAlign: 'center' }]}>{notice}</Text>
        </View>
      )}

      <View style={[styles.footer, { bottom: insets.bottom + 16 }]}>
        <Button kind="goal" label={to === 'me' ? '나에게 퀘스트 쓰기' : '퀘스트 보내기'} onPress={send} disabled={!ready} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  input: {
    color: colors.text,
    fontSize: 15,
    padding: 0,
    // 웹에서 기본 파란 테두리 없애기
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  inputRight: { textAlign: 'right', minWidth: 160, flexShrink: 1 },
  block: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  label: { color: colors.text, fontSize: 15, marginBottom: 8 },
  objectiveInput: { minHeight: 44, opacity: 0.9, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  chipOn: { backgroundColor: 'rgba(242,194,48,0.12)', borderBottomColor: colors.goal },
  hint: { color: colors.muted, fontSize: 11, marginTop: 8 },
  notice: { position: 'absolute', left: 20, right: 20, bottom: 86, backgroundColor: colors.hud, paddingVertical: 10 },
  footer: { position: 'absolute', left: 20, right: 20, flexDirection: 'row' },
});
