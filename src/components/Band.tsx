import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** 가운데만 짙고 양 끝은 사라지는 가로 띠 (중앙 대형 문구 배경) */
export function Band({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.band, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 10">
        <Defs>
          <LinearGradient id="band" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#000" stopOpacity="0" />
            <Stop offset="0.2" stopColor="#000" stopOpacity="0.78" />
            <Stop offset="0.8" stopColor="#000" stopOpacity="0.78" />
            <Stop offset="1" stopColor="#000" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="10" fill="url(#band)" />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { paddingVertical: 22, alignItems: 'center', justifyContent: 'center' },
});
