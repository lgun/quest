import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cycle, onOff, onOffLabel, Row } from '../components/Rows';
import { useQuests } from '../store';
import { body, colors, display } from '../theme';

/** ⑥ 설정 · 연결: 토글 대신 게임 옵션처럼 ‹ 켜짐 › */
export function SettingsScreen({ onDemoArrive }: { onDemoArrive: () => void }) {
  const { state, setNickname, connectPartner, disconnectPartner, updateSettings, receiveDemoQuest } = useQuests();
  const insets = useSafeAreaInsets();
  const [nick, setNick] = useState(state.me.nickname);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [confirmCut, setConfirmCut] = useState(false);

  useEffect(() => setNick(state.me.nickname), [state.me.nickname]);
  useEffect(() => {
    if (!confirmCut) return;
    const t = setTimeout(() => setConfirmCut(false), 3000);
    return () => clearTimeout(t);
  }, [confirmCut]);

  const saveNick = () => {
    const v = nick.trim();
    if (v) setNickname(v);
    else setNick(state.me.nickname);
  };

  const connect = () => {
    const r = connectPartner(code);
    if (r === 'ok') {
      setCode('');
      setCodeError('');
    } else setCodeError(r === 'self' ? '내 코드는 입력할 수 없어요.' : '코드는 영문·숫자 6자리예요.');
  };

  const cut = () => {
    if (confirmCut) {
      disconnectPartner();
      setConfirmCut(false);
    } else setConfirmCut(true);
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 + insets.bottom }}>
      <Row label="닉네임">
        <TextInput
          value={nick}
          onChangeText={setNick}
          onBlur={saveNick}
          onSubmitEditing={saveNick}
          maxLength={10}
          style={[styles.input, { textAlign: 'right', minWidth: 120 }]}
        />
        <Text style={styles.arrow}>›</Text>
      </Row>
      <Row label="내 코드">
        <Text style={[display(16, 0.2), { color: colors.goal }]}>{state.me.code}</Text>
      </Row>

      {state.partner ? (
        <Row label="파트너">
          <Text style={[body(15), { color: colors.partner, fontWeight: '700' }]}>{state.partner.nickname}</Text>
        </Row>
      ) : (
        <View style={styles.block}>
          <View style={styles.codeLine}>
            <Text style={styles.label}>상대 코드 입력</Text>
            <TextInput
              value={code}
              onChangeText={(v) => {
                setCode(v.toUpperCase());
                setCodeError('');
              }}
              placeholder="ABC-123"
              placeholderTextColor={colors.faint}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              onSubmitEditing={connect}
              style={[styles.input, display(16, 0.2), { textAlign: 'right', minWidth: 110, color: colors.partner }]}
            />
            <Pressable onPress={connect} style={({ pressed }) => [styles.connect, pressed && { opacity: 0.7 }]}>
              <Text style={[display(12, 0.12), { color: '#000' }]}>연결</Text>
            </Pressable>
          </View>
          {!!codeError && <Text style={[body(12), { color: colors.partner, marginTop: 8 }]}>{codeError}</Text>}
        </View>
      )}

      <Cycle label="푸시 알림" options={onOff} value={state.settings.push} onChange={(v) => updateSettings({ push: v })} render={onOffLabel} />
      <Cycle
        label="완료 알림"
        options={onOff}
        value={state.settings.completeNotify}
        onChange={(v) => updateSettings({ completeNotify: v })}
        render={onOffLabel}
      />
      <Cycle label="효과음" options={onOff} value={state.settings.sound} onChange={(v) => updateSettings({ sound: v })} render={onOffLabel} />

      {state.partner && (
        <Row label={confirmCut ? '한 번 더 누르면 연결이 끊겨요' : '파트너 연결 끊기'} onPress={cut} labelStyle={{ color: colors.partner }} />
      )}

      <Text style={[display(11, 0.2), styles.section]}>체험</Text>
      <Row
        label="상대가 보낸 퀘스트 받아보기"
        onPress={
          state.partner
            ? () => {
                receiveDemoQuest();
                onDemoArrive();
              }
            : undefined
        }
        labelStyle={{ opacity: state.partner ? 1 : 0.4 }}
      >
        <Text style={styles.arrow}>›</Text>
      </Row>

      <Text style={[body(12), styles.note]}>
        지금은 이 폰 안에서만 저장돼요. 둘이 실제로 주고받는 동기화와 푸시는 다음 단계에서 붙여요.
        {'\n'}연결 전에는 파트너 줄 대신 상대 코드 입력이 보여요.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  input: {
    color: colors.text,
    fontSize: 15,
    padding: 0,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  arrow: { color: colors.muted, fontSize: 20, lineHeight: 22 },
  block: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  codeLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { color: colors.text, fontSize: 15, flex: 1 },
  connect: { backgroundColor: '#fff', paddingVertical: 8, paddingHorizontal: 14 },
  section: { opacity: 0.5, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 6 },
  note: { opacity: 0.5, paddingHorizontal: 20, paddingTop: 18 },
});
