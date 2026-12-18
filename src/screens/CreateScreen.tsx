import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlacePicker } from '../components/PlacePicker';
import { Button, Cycle, Row, rowStyles } from '../components/Rows';
import { distanceLabel, distanceM, Place } from '../geo';
import { josa, nameOf, useQuests, Who, words } from '../store';
import { body, colors } from '../theme';

// ── 마감: 날짜는 ‹ › 로, 시간은 30분씩 ‹ › 로 옮기거나 직접 숫자로 ─────────────
/** -1 은 마감 없음, 0 은 오늘, 1 은 내일 … */
const DAYS = [-1, 0, 1, 2, 3, 4, 5, 6] as const;
const WEEK = '일월화수목금토';
const dayLabel = (d: number) => {
  if (d < 0) return '없음';
  if (d <= 2) return ['오늘', '내일', '모레'][d];
  const t = new Date();
  t.setDate(t.getDate() + d);
  return `${t.getMonth() + 1}/${t.getDate()} (${WEEK[t.getDay()]})`;
};
const pad = (n: number) => String(n).padStart(2, '0');
const timeLabel = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
/** "930" · "9:30" · "21" → 하루 중 몇 분째인지. 읽을 수 없으면 null */
const parseTime = (raw: string) => {
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length > 4) return null;
  const h = digits.length <= 2 ? Number(digits) : Number(digits.slice(0, -2));
  const m = digits.length <= 2 ? 0 : Number(digits.slice(-2));
  return h <= 23 && m <= 59 ? h * 60 + m : null;
};
/** 처음 고를 때: 오늘이면 한 시간쯤 뒤(30분 단위), 다른 날이면 낮 12시 */
const defaultTime = (day: number) => {
  if (day !== 0) return 12 * 60;
  const now = new Date();
  return Math.min(23 * 60 + 30, Math.ceil((now.getHours() * 60 + now.getMinutes() + 60) / 30) * 30);
};
const dueAt = (day: number, min: number) => {
  if (day < 0) return undefined;
  const t = new Date();
  t.setDate(t.getDate() + day);
  t.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return t.getTime();
};

const COMPLETERS = ['to', 'from'] as const;

/** ⑤ 퀘스트 작성: 입력 칸 대신 게임 설정 화면처럼 한 줄씩 */
export function CreateScreen({ onSent }: { onSent?: (to: Who) => void }) {
  const { state, here, createQuest } = useQuests();
  const insets = useSafeAreaInsets();
  const targets = useMemo<Who[]>(() => (state.partner ? ['partner', 'me'] : ['me']), [state.partner]);

  const [to, setTo] = useState<Who>(targets[0]);
  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [highlights, setHighlights] = useState<number[]>([]);
  const [place, setPlace] = useState<Place>();
  const [picking, setPicking] = useState(false);
  const [day, setDay] = useState<number>(-1);
  const [time, setTime] = useState(21 * 60);
  const [timeText, setTimeText] = useState(timeLabel(21 * 60));
  /** 누가 완료시키는지: 받은 사람이 직접(to) 또는 내가 확인(from). 상대에게 보낼 때만 골라요. */
  const [completer, setCompleter] = useState<'to' | 'from'>('to');
  const [notice, setNotice] = useState('');

  // 안드로이드는 키보드가 떠도 화면이 줄지 않아서, 키보드 높이만큼 아래를 비우고
  // 마감 시간 칸이 키보드 위로 보이게 직접 올려요.
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const timeRowY = useRef(0);
  const timeFocused = useRef(false);
  const [keyboard, setKeyboard] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const revealTime = () => scroll.current?.scrollTo({ y: Math.max(0, timeRowY.current - 96), animated: true });

  useEffect(() => {
    if (!keyboard || !timeFocused.current) return;
    // 아래 여백이 늘어난 다음에 옮겨야 끝까지 올라가요.
    const t = setTimeout(revealTime, 50);
    return () => clearTimeout(t);
  }, [keyboard]);

  useEffect(() => {
    if (!targets.includes(to)) setTo(targets[0]);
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

  const applyTime = (min: number) => {
    setTime(min);
    setTimeText(timeLabel(min));
  };
  const changeDay = (d: number) => {
    if (day < 0 && d >= 0) applyTime(defaultTime(d));
    setDay(d);
  };
  /** 30분 눈금으로 앞뒤로 */
  const stepTime = (dir: 1 | -1) => {
    const next = dir > 0 ? Math.floor(time / 30) * 30 + 30 : Math.ceil(time / 30) * 30 - 30;
    applyTime((next + 1440) % 1440);
  };
  const commitTime = () => applyTime(parseTime(timeText) ?? time);

  const due = dueAt(day, time);
  const late = due !== undefined && due <= Date.now();
  const ready = title.trim().length > 0 && objective.trim().length > 0 && !late;

  const send = () => {
    createQuest({ title: title.trim(), objective: objective.trim(), highlights, place, due, to, completer: to === 'partner' ? completer : 'to' });
    if (to === 'partner') setNotice(`${nameOf(state, 'partner')}에게 퀘스트를 보냈어요.`);
    setTitle('');
    setObjective('');
    setHighlights([]);
    setPlace(undefined);
    setDay(-1);
    setCompleter('to');
    onSent?.(to);
  };

  const whoStyle = { color: to === 'partner' ? colors.partner : colors.me, fontWeight: '700' } as const;
  const whoName = (w: Who) => (w === 'me' ? '나' : nameOf(state, w));

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 110 + insets.bottom + keyboard }}
      >
        {targets.length > 1 ? (
          <Cycle label="대상" options={targets} value={to} onChange={setTo} render={whoName} valueStyle={whoStyle} />
        ) : (
          <Row label="대상">
            <Text style={[body(15), whoStyle]}>나</Text>
          </Row>
        )}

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
            <>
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
              <Text style={styles.hint}>강조할 단어를 누르면 노란색이 돼요.</Text>
            </>
          )}
        </View>

        <Row label="장소" onPress={() => setPicking(true)}>
          <Text numberOfLines={1} style={[body(15), styles.placeValue, !place && { color: colors.muted }]}>
            {place ? place.name : '검색해서 고르기'}
          </Text>
          {place && here && <Text style={[body(13), styles.placeDist]}>{distanceLabel(distanceM(here, place))}</Text>}
          <Text style={[rowStyles.arrow, styles.fixed]}>›</Text>
        </Row>

        <Cycle label="마감" options={DAYS} value={day} onChange={changeDay} render={dayLabel} />
        {day >= 0 && (
          <View onLayout={(e) => (timeRowY.current = e.nativeEvent.layout.y)}>
            <Row label="마감 시간">
              <Pressable onPress={() => stepTime(-1)} hitSlop={10} accessibilityLabel="30분 앞으로">
                <Text style={rowStyles.arrow}>‹</Text>
              </Pressable>
              <TextInput
                value={timeText}
                onChangeText={setTimeText}
                onFocus={() => {
                  timeFocused.current = true;
                  if (keyboard) revealTime();
                }}
                onBlur={() => {
                  timeFocused.current = false;
                  commitTime();
                }}
                onSubmitEditing={commitTime}
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={5}
                accessibilityLabel="마감 시간 직접 입력"
                style={[styles.input, styles.timeInput]}
              />
              <Pressable onPress={() => stepTime(1)} hitSlop={10} accessibilityLabel="30분 뒤로">
                <Text style={rowStyles.arrow}>›</Text>
              </Pressable>
            </Row>
          </View>
        )}
        {day >= 0 && (
          <Text style={[styles.hint, styles.dueHint]}>
            {late ? '이미 지난 시간이에요. 시간을 뒤로 옮겨 주세요.' : '‹ › 는 30분씩 옮겨요. 숫자를 눌러 직접 적어도 돼요.'}
          </Text>
        )}

        {to === 'partner' && (
          <>
            <Cycle
              label="완료"
              options={COMPLETERS}
              value={completer}
              onChange={setCompleter}
              render={(c) => (c === 'to' ? `${josa(nameOf(state, 'partner'), '이', '가')} 직접` : '내가 확인')}
            />
            <Text style={[styles.hint, styles.dueHint]}>
              {completer === 'to'
                ? `${josa(nameOf(state, 'partner'), '이', '가')} 완료를 누르면 바로 끝나요.`
                : `${josa(nameOf(state, 'partner'), '이', '가')} "다 했어요"를 누르면, 내가 확인해야 끝나요.`}
            </Text>
          </>
        )}
      </ScrollView>

      {!!notice && (
        <View style={styles.notice}>
          <Text style={[body(13), { textAlign: 'center' }]}>{notice}</Text>
        </View>
      )}

      <View style={[styles.footer, { bottom: insets.bottom + 16 }]}>
        <Button kind="goal" label={to === 'me' ? '나에게 퀘스트 쓰기' : '퀘스트 보내기'} onPress={send} disabled={!ready} />
      </View>

      {picking && (
        <PlacePicker
          here={here}
          current={place}
          onPick={(p) => {
            setPlace(p);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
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
  timeInput: { width: 58, textAlign: 'center' },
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
  dueHint: { paddingHorizontal: 20, marginTop: 10 },
  placeValue: { flexShrink: 1, textAlign: 'right' },
  placeDist: { color: colors.muted, flexShrink: 0 },
  fixed: { flexShrink: 0 },
  notice: { position: 'absolute', left: 20, right: 20, bottom: 86, backgroundColor: colors.hud, paddingVertical: 10 },
  footer: { position: 'absolute', left: 20, right: 20, flexDirection: 'row' },
});
