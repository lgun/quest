import React from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

import { colors, display } from '../theme';

/** 설정 화면처럼 한 줄: 왼쪽 이름, 오른쪽 값 */
export function Row({
  label,
  children,
  onPress,
  labelStyle,
  style,
}: {
  label: string;
  children?: React.ReactNode;
  onPress?: () => void;
  labelStyle?: TextStyle;
  style?: ViewStyle;
}) {
  const content = (
    <>
      <Text style={[styles.label, labelStyle]}>{label}</Text>
      <View style={styles.value}>{children}</View>
    </>
  );
  // 누를 수 없는 줄은 그냥 View 로. (비활성 버튼으로 두면 안의 입력 칸까지 "사용 안 함"으로 읽혀요.)
  if (!onPress) return <View style={[styles.row, style]}>{content}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed, style]}>
      {content}
    </Pressable>
  );
}

/** 토글 대신 게임 옵션처럼 ‹ 켜짐 › 좌우 선택 */
export const rowStyles = { arrow: { color: colors.muted, fontSize: 20, lineHeight: 22, paddingHorizontal: 2 } } as const;

export function Cycle<T>({
  label,
  options,
  value,
  onChange,
  render,
  valueStyle,
  disabled,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  render: (v: T) => string;
  /** 값 글자 모양 (예: 대상이 상대면 분홍) */
  valueStyle?: TextStyle;
  /** 지금은 바꿔도 소용없는 줄: 흐리게 보이고 눌리지 않아요 */
  disabled?: boolean;
}) {
  const i = Math.max(0, options.indexOf(value));
  const step = (d: number) => onChange(options[(i + d + options.length) % options.length]);
  return (
    <Row label={label} onPress={disabled ? undefined : () => step(1)} style={disabled ? styles.off : undefined}>
      <Pressable onPress={() => step(-1)} hitSlop={10} disabled={disabled}>
        <Text style={styles.arrow}>‹</Text>
      </Pressable>
      <Text style={[styles.cycleValue, valueStyle]}>{render(options[i])}</Text>
      <Pressable onPress={() => step(1)} hitSlop={10} disabled={disabled}>
        <Text style={styles.arrow}>›</Text>
      </Pressable>
    </Row>
  );
}

export const onOff = [true, false] as const;
export const onOffLabel = (v: boolean) => (v ? '켜짐' : '꺼짐');

/** 각진 버튼. kind: solid(흰 반전) · outline · goal(노랑) */
export function Button({
  label,
  onPress,
  kind = 'solid',
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'solid' | 'outline' | 'goal';
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const bg = kind === 'solid' ? '#fff' : kind === 'goal' ? colors.goal : 'transparent';
  const fg = kind === 'outline' ? '#fff' : '#000';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg },
        kind === 'outline' && styles.outline,
        (pressed || disabled) && { opacity: disabled ? 0.35 : 0.75 },
        style,
      ]}
    >
      <Text style={[display(13, 0.12), { color: fg, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    gap: 16,
  },
  pressed: { backgroundColor: 'rgba(255,255,255,0.06)' },
  off: { opacity: 0.4 },
  label: { color: colors.text, fontSize: 15, flexShrink: 0 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  arrow: { color: colors.muted, fontSize: 20, lineHeight: 22, paddingHorizontal: 2 },
  cycleValue: { color: colors.text, fontSize: 15, minWidth: 58, textAlign: 'center' },
  btn: { paddingVertical: 14, paddingHorizontal: 16, flex: 1 },
  outline: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
});
