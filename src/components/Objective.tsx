import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';

import { colors } from '../theme';
import { words } from '../store';

/** 목표 문장. 강조한 단어만 노란색으로, 나머지는 흰 글씨. */
export function Objective({
  text,
  highlights,
  style,
  onPressWord,
}: {
  text: string;
  highlights: number[];
  style?: StyleProp<TextStyle>;
  onPressWord?: (index: number) => void;
}) {
  const list = words(text);
  return (
    <Text style={style}>
      {list.map((w, i) => {
        const on = highlights.includes(i);
        return (
          <Text
            key={`${i}-${w}`}
            onPress={onPressWord ? () => onPressWord(i) : undefined}
            style={on ? { color: colors.goal, fontWeight: '700' } : undefined}
          >
            {w}
            {i < list.length - 1 ? ' ' : ''}
          </Text>
        );
      })}
    </Text>
  );
}
