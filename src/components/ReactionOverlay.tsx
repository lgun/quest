import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { reactionOf } from '../reactions';
import { josa, nameOf, ReactionToast, useQuests } from '../store';
import { body, colors, REACTION_BOTTOM, reactionTiming } from '../theme';

/** 앱을 보고 있을 때만 true. 안 보는 동안 온 이모티콘은 돌아왔을 때 보여 줘요. */
function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);
  return active;
}

/**
 * 이모티콘 줄: "🥰 꼬앵이가 행복해합니다"
 * 자막 위에 아래에서 올라와 2.5초 머물고 위로 사라져요.
 * 밀린 게 여러 개면 앞의 것들은 0.3초씩 휙휙 지나가고, 마지막 것만 머물러요.
 * 머무는 중에 새 것이 오면 지금 것은 바로 사라지고 새 것이 떠요.
 */
export function ReactionOverlay() {
  const { state, dismissReaction } = useQuests();
  const active = useAppActive();
  const insets = useSafeAreaInsets();
  const head = state.reactions[0];
  // 도착·완료 장면이 떠 있으면 그게 끝난 뒤에 보여요.
  if (!head || !active || state.events.length > 0) return null;
  return (
    <View style={[styles.wrap, { bottom: insets.bottom + REACTION_BOTTOM }]} pointerEvents="none">
      <Line key={head.key} toast={head} hasNext={state.reactions.length > 1} onDone={dismissReaction} />
    </View>
  );
}

function Line({ toast, hasNext, onDone }: { toast: ReactionToast; hasNext: boolean; onDone: () => void }) {
  const { state } = useQuests();
  const opacity = useRef(new Animated.Value(0)).current;
  const y = useRef(new Animated.Value(14)).current;
  const leaving = useRef(false);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: reactionTiming.in, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: reactionTiming.in, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 머무는 중에 새 이모티콘이 오면 바로 자리를 비켜 줘요.
  // 한꺼번에 밀려온 것들은 하나씩 잠깐(quick)은 보이고 넘어가요.
  useEffect(() => {
    const shown = Date.now() - shownAt.current;
    const wait = hasNext ? Math.max(0, reactionTiming.quick - shown) : toast.dir === 'in' ? reactionTiming.hold : reactionTiming.sent;
    const t = setTimeout(() => {
      if (leaving.current) return;
      leaving.current = true;
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: reactionTiming.out, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        Animated.timing(y, { toValue: -18, duration: reactionTiming.out, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]).start(onDone);
    }, wait);
    return () => {
      if (!leaving.current) clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasNext]);

  const r = reactionOf(toast.reaction);
  if (!r) return null;
  const partner = nameOf(state, 'partner');

  return (
    <Animated.View style={[styles.line, { opacity, transform: [{ translateY: y }] }]}>
      <Text style={styles.emoji}>{r.emoji}</Text>
      {toast.dir === 'in' ? (
        <Text numberOfLines={1} style={[body(14), styles.text]}>
          <Text style={styles.partner}>{partner}</Text>
          {josa(partner, '이', '가').slice(partner.length)} {r.verb}
        </Text>
      ) : (
        <Text numberOfLines={1} style={[body(14), styles.text, styles.own]}>
          {toast.dir === 'out' ? `${partner}에게 보냈어요` : '보내지 못했어요'}
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    backgroundColor: colors.hud,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  emoji: { fontSize: 18, lineHeight: 24, flexShrink: 0 },
  text: { flexShrink: 1 },
  partner: { color: colors.partner, fontWeight: '700' },
  own: { opacity: 0.75 },
});
