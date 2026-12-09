// Approval card UI (row 10: ask, yes/no, record) using only src/look/themes.ts tokens and respecting reduce-motion.
// Shows exact action, target, kind, and 12-hour Eastern expiration time; slide-to-confirm rewinds with theme.motion.rewind.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import type { ApprovalView } from '../jobs/approval.ts';
import type { Colors, Mode, Theme } from '../look/themes.ts';
import { formatStamp } from '../shell/thread.ts';
import { GlassSurface } from './GlassSurface.tsx';
import { MotionButton } from './MotionButton.tsx';
import { animateTo } from './animate.ts';

const THUMB = 48;

type Props = {
  approval: ApprovalView;
  theme: Theme;
  colors: Colors;
  mode: Mode;
  reduceMotion: boolean;
  onApprove: (id: string, how: 'slide' | 'faceid') => void;
  onDecline: (id: string) => void;
  onDismissOutcome: () => void;
};

export function ApprovalCard({
  approval,
  theme,
  colors,
  mode,
  reduceMotion,
  onApprove,
  onDecline,
  onDismissOutcome,
}: Props) {
  const { current, queued, sending, lastOutcome } = approval;
  const [trackWidth, setTrackWidth] = useState(240);
  const dragX = useRef(new Animated.Value(0)).current;
  const maxX = Math.max(1, trackWidth - THUMB - 8);
  const latest = useRef({ current, maxX, sending, reduceMotion, theme, onApprove });
  latest.current = { current, maxX, sending, reduceMotion, theme, onApprove };

  useEffect(() => {
    dragX.setValue(0);
  }, [current?.id, dragX]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !latest.current.sending && latest.current.current !== null,
        onMoveShouldSetPanResponder: (_, g) => !latest.current.sending && Math.abs(g.dx) > 4,
        onPanResponderMove: (_, g) => {
          const clamped = Math.max(0, Math.min(latest.current.maxX, g.dx));
          dragX.setValue(clamped);
        },
        onPanResponderRelease: (_, g) => {
          const { current: ask, maxX: limit, reduceMotion: rm, theme: th, onApprove: yes } = latest.current;
          if (!ask) return;
          if (g.dx >= limit * 0.78) {
            animateTo(dragX, limit, th.motion.quick, rm).start();
            yes(ask.id, 'slide');
          } else {
            animateTo(dragX, 0, th.motion.rewind, rm).start();
          }
        },
        onPanResponderTerminate: () => {
          const { reduceMotion: rm, theme: th } = latest.current;
          animateTo(dragX, 0, th.motion.rewind, rm).start();
        },
      }),
    [dragX],
  );

  if (!current && !lastOutcome) return null;

  return (
    <View style={styles.stack}>
      {current && (
        <GlassSurface testID="approval.card" role="card" theme={theme} colors={colors} mode={mode} style={[styles.card, { borderColor: colors.signal }]}>
          <View style={styles.header}>
            <Text style={[styles.kind, { color: colors.signalInk }]} testID="approval.kind">
              Approval needed · {current.kind}{queued > 0 ? ` (+${queued} waiting)` : ''}
            </Text>
            <Text style={[styles.until, { color: colors.sub }]} testID="approval.until">
              Until {formatStamp(current.until)}
            </Text>
          </View>
          <Text style={[styles.action, { color: colors.ink }]} testID="approval.action">{current.action}</Text>
          <Text style={[styles.target, { color: colors.sub }]} testID="approval.target">{current.target}</Text>

          {reduceMotion ? (
            <MotionButton
              testID="approval.yes"
              theme={theme}
              reduceMotion={reduceMotion}
              disabled={sending}
              delayLongPress={600}
              onLongPress={() => onApprove(current.id, 'slide')}
              style={[styles.holdBtn, { backgroundColor: colors.accent, borderColor: colors.accent }]}
            >
              <Text style={[styles.btnText, { color: colors.onAccent }]}>
                {sending ? 'Sending...' : 'Hold to approve'}
              </Text>
            </MotionButton>
          ) : (
            <View
              testID="approval.slider"
              style={[styles.track, { backgroundColor: colors.signalSoft, borderColor: colors.signalTrack }]}
              onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
            >
              <Text style={[styles.trackLabel, { color: colors.signalInk }]} pointerEvents="none">
                {sending ? 'Sending...' : 'Slide right to approve'}
              </Text>
              <Animated.View
                {...pan.panHandlers}
                testID="approval.thumb"
                style={[
                  styles.thumb,
                  {
                    backgroundColor: colors.signal,
                    transform: [{ translateX: dragX }],
                  },
                ]}
              >
                <Text style={[styles.thumbText, { color: colors.onSignal }]}>Go</Text>
              </Animated.View>
            </View>
          )}

          <MotionButton
            testID="approval.no"
            theme={theme}
            reduceMotion={reduceMotion}
            disabled={sending}
            onPress={() => onDecline(current.id)}
            style={[styles.noBtn, { backgroundColor: colors.soft, borderColor: colors.line }]}
          >
            <Text style={[styles.btnText, { color: colors.badInk }]}>Decline</Text>
          </MotionButton>
        </GlassSurface>
      )}

      {lastOutcome && (
        <GlassSurface testID="approval.result" role="notif" theme={theme} colors={colors} mode={mode} style={styles.outcome}>
          <Text style={[styles.outcomeText, { color: lastOutcome.held ? colors.okInk : colors.badInk }]}>
            {lastOutcome.message}
          </Text>
          <MotionButton
            testID="approval.result.dismiss"
            theme={theme}
            reduceMotion={reduceMotion}
            onPress={onDismissOutcome}
            style={[styles.dismissBtn, { borderColor: colors.line, backgroundColor: colors.surface }]}
          >
            <Text style={[styles.dismissText, { color: colors.sub }]}>OK</Text>
          </MotionButton>
        </GlassSurface>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  card: { padding: 12, borderRadius: 14, borderWidth: 1, gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  kind: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  until: { fontSize: 11 },
  action: { fontSize: 16, fontWeight: '600' },
  target: { fontSize: 13 },
  track: { height: 52, borderRadius: 26, borderWidth: 1, justifyContent: 'center', padding: 4 },
  trackLabel: { textAlign: 'center', fontSize: 13, fontWeight: '600' },
  thumb: { position: 'absolute', left: 4, width: THUMB, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  thumbText: { fontSize: 13, fontWeight: '700' },
  holdBtn: { height: 46, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  noBtn: { paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 14, fontWeight: '600' },
  outcome: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  outcomeText: { fontSize: 13, flex: 1 },
  dismissBtn: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1 },
  dismissText: { fontSize: 12, fontWeight: '600' },
});
