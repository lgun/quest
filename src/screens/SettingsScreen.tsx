import Constants from 'expo-constants';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cycle, onOff, onOffLabel, Row } from '../components/Rows';
import { useQuests } from '../store';
import { body, colors, display } from '../theme';

const CONNECT_ERROR = {
  invalid: '코드는 영문·숫자 6자리예요.',
  self: '내 코드는 입력할 수 없어요.',
  notfound: '그 코드를 가진 사람이 없어요.',
  taken: '둘 중 한 명에게 이미 파트너가 있어요.',
  error: '연결하지 못했어요. 잠시 뒤 다시 해 주세요.',
} as const;

/** 앱 버전은 app.json 의 version 을 그대로 보여요. */
const APP_VERSION = Constants.expoConfig?.version ?? '';
const CONTACT = 'zjavbxj15913@naver.com';

/** ⑥ 설정 · 연결: 토글 대신 게임 옵션처럼 ‹ 켜짐 › */
export function SettingsScreen({ onDemoArrive }: { onDemoArrive: () => void }) {
  const { state, setNickname, connectPartner, disconnectPartner, updateSettings, receiveDemoQuest, receiveDemoReactions } = useQuests();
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

  const [connecting, setConnecting] = useState(false);
  const connect = async () => {
    if (connecting) return;
    setConnecting(true);
    const r = await connectPartner(code);
    setConnecting(false);
    if (r === 'ok') {
      setCode('');
      setCodeError('');
    } else setCodeError(CONNECT_ERROR[r]);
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
            <Text style={[styles.label, { flex: 0, flexShrink: 0, marginRight: 12 }]}>상대 코드 입력</Text>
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
              style={[styles.input, display(16, 0.2), { flex: 1, textAlign: 'right', minWidth: 0, color: colors.partner }]}
            />
            <Pressable onPress={connect} style={({ pressed }) => [styles.connect, pressed && { opacity: 0.7 }]}>
              <Text style={[display(12, 0.12), { color: '#000' }]}>{connecting ? '…' : '연결'}</Text>
            </Pressable>
          </View>
          {!!codeError && <Text style={[body(12), { color: colors.partner, marginTop: 8 }]}>{codeError}</Text>}
        </View>
      )}

      <Cycle label="알림" options={onOff} value={state.settings.push} onChange={(v) => updateSettings({ push: v })} render={onOffLabel} />
      <Cycle
        label="완료 알림"
        options={onOff}
        value={state.settings.completeNotify}
        onChange={(v) => updateSettings({ completeNotify: v })}
        render={onOffLabel}
        disabled={!state.settings.push}
      />
      <Cycle label="도착 진동" options={onOff} value={state.settings.sound} onChange={(v) => updateSettings({ sound: v })} render={onOffLabel} />

      {state.partner && (
        <Row label={confirmCut ? '한 번 더 누르면 연결이 끊겨요' : '파트너 연결 끊기'} onPress={cut} labelStyle={{ color: colors.partner }} />
      )}

      {state.mode === 'local' && <Text style={[display(11, 0.2), styles.section]}>체험</Text>}
      {state.mode === 'local' && <Row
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
      </Row>}
      {state.mode === 'local' && (
        <Row
          label="밀린 이모티콘 받아보기"
          onPress={
            state.partner
              ? () => {
                  receiveDemoReactions();
                  onDemoArrive();
                }
              : undefined
          }
          labelStyle={{ opacity: state.partner ? 1 : 0.4 }}
        >
          <Text style={styles.arrow}>›</Text>
        </Row>
      )}

      {state.cloudError ? (
        <Text style={[body(12), styles.note, { opacity: 1 }]}>
          서버에 연결하지 못했어요. ({state.cloudError})
        </Text>
      ) : (
        <Text style={[body(12), styles.note]}>
          {state.mode === 'local'
            ? '체험 모드예요. 이 기기 안에만 저장돼요.'
            : state.partner
              ? '퀘스트는 파트너와 실시간으로 주고받아요.'
              : '상대에게 내 코드를 알려 주거나, 상대 코드를 입력해 연결해 주세요.'}
        </Text>
      )}

      <Text style={[display(11, 0.2), styles.section]}>정보</Text>
      <Row label="버전">
        <Text style={[body(15), styles.info]}>{APP_VERSION}</Text>
      </Row>
      {/* 누르면 메일 앱이 열려요. 메일 앱이 없으면 아무 일도 없어요. */}
      <Row label="문의 · 의견" onPress={() => Linking.openURL(`mailto:${CONTACT}`).catch(() => {})}>
        <Text numberOfLines={1} style={[body(15), styles.info]}>
          {CONTACT}
        </Text>
      </Row>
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
  info: { color: colors.muted, flexShrink: 1 },
  note: { opacity: 0.5, paddingHorizontal: 20, paddingTop: 18 },
});
