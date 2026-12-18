import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { elapsedLabel, josa, nameOf, QuestEvent, useQuests } from '../store';
import { body, colors, display, onMapShadow, SUBTITLE_BOTTOM, timing } from '../theme';
import { Band } from './Band';
import { Objective } from './Objective';

/**
 * ① 퀘스트 도착 · ③ 퀘스트 완료
 * 0.3초 페이드인, 2.5초 유지, 0.4초 페이드아웃. 누르면 바로 넘어가요.
 */
export function EventOverlay() {
  const { state, dismissEvent } = useQuests();
  const event = state.events[0];
  if (!event) return null;
  return <EventView key={event.key} event={event} onDone={dismissEvent} />;
}

function EventView({ event, onDone }: { event: QuestEvent; onDone: () => void }) {
  const { state } = useQuests();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(10)).current;
  const done = useRef(false);
  const quest = state.quests.find((q) => q.id === event.questId);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onDone();
  };

  useEffect(() => {
    if (event.kind === 'arrive' && state.settings.sound && Platform.OS !== 'web') Vibration.vibrate(60);
    const anim = Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, { toValue: 1, duration: timing.fadeIn, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(rise, { toValue: 0, duration: timing.fadeIn, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.delay(timing.hold),
      Animated.timing(opacity, { toValue: 0, duration: timing.fadeOut, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    anim.start(({ finished }) => finished && finish());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skip = () => {
    Animated.timing(opacity, { toValue: 0, duration: timing.fadeOut, useNativeDriver: true }).start(finish);
  };

  if (!quest) return null;
  const arrive = event.kind === 'arrive';
  const fromPartner = quest.from === 'partner';
  const meta = [
    elapsedLabel(quest),
    event.by === 'partner'
      ? `${josa(nameOf(state, 'partner'), '이', '가')} ${quest.completer === 'from' ? '확인' : '완료'}`
      : `보낸 사람 ${nameOf(state, quest.from)}`,
  ].filter(Boolean) as string[];

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
      <Pressable style={[StyleSheet.absoluteFill, styles.dim]} onPress={skip} accessibilityRole="button">
        <Animated.View style={{ transform: [{ translateY: rise }] }}>
          <Band>
            {arrive ? (
              <>
                <Text style={[display(13, 0.35), { color: fromPartner ? colors.partner : colors.me }]}>새 퀘스트</Text>
                <Text style={[display(34, 0.05), styles.title]}>{quest.title}</Text>
                <Text style={[body(13), { opacity: 0.8, marginTop: 6 }]}>
                  {fromPartner ? `${josa(nameOf(state, 'partner'), '이', '가')} 보낸 퀘스트` : '나에게 쓴 퀘스트'}
                </Text>
              </>
            ) : (
              <>
                <Text style={[display(38, 0.05), { color: colors.done }]}>퀘스트 완료</Text>
                <Text style={[display(15, 0.15), { marginTop: 8 }]}>{quest.title}</Text>
                <View style={styles.meta}>
                  {meta.map((m) => (
                    <Text key={m} style={[body(12), { opacity: 0.85 }]}>
                      {m}
                    </Text>
                  ))}
                </View>
              </>
            )}
          </Band>
        </Animated.View>
        {arrive && (
          <View style={[styles.subtitle, { bottom: insets.bottom + SUBTITLE_BOTTOM }]}>
            <Objective
              text={quest.objective}
              highlights={quest.highlights}
              style={[body(15), onMapShadow, { textAlign: 'center' }]}
            />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center' },
  title: { marginTop: 6, textAlign: 'center', paddingHorizontal: 24 },
  meta: { flexDirection: 'row', gap: 18, marginTop: 12 },
  subtitle: { position: 'absolute', left: 24, right: 24 },
});
