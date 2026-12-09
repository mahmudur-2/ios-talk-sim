// Voice light indicator driven by theme light/lightRing/lightTrack/ok/signal tokens and enter/move motion tokens.
// Stops all pulsing and snaps calmly when the phone's reduce-motion setting is enabled.
import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { voiceLightSpec } from '../look/motion.ts';
import type { Colors, Theme } from '../look/themes.ts';
import type { HerState } from '../talk/lines.ts';
import { animateTo } from './animate.ts';

type Props = {
  state: HerState;
  theme: Theme;
  colors: Colors;
  reduceMotion: boolean;
  testID?: string;
};

export function VoiceLight({ state, theme, colors, reduceMotion, testID }: Props) {
  const spec = voiceLightSpec(state, colors, reduceMotion);
  const coreScale = useRef(new Animated.Value(1)).current;
  const ringScale = useRef(new Animated.Value(1)).current;
  const ringOpacity = useRef(new Animated.Value(spec.ringOpacity)).current;

  useEffect(() => {
    if (reduceMotion || !spec.animate) {
      coreScale.setValue(spec.targetScale);
      ringScale.setValue(1);
      ringOpacity.setValue(spec.ringOpacity);
      return;
    }
    const settle = animateTo(coreScale, spec.targetScale, theme.motion.move, false);
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          animateTo(ringScale, spec.pulseScale, theme.motion.enter, false),
          animateTo(ringOpacity, 0.25, theme.motion.enter, false),
        ]),
        Animated.parallel([
          animateTo(ringScale, 1, theme.motion.move, false),
          animateTo(ringOpacity, spec.ringOpacity, theme.motion.move, false),
        ]),
      ]),
    );
    settle.start();
    pulse.start();
    return () => {
      settle.stop();
      pulse.stop();
    };
  }, [state, theme, reduceMotion, spec.animate, spec.targetScale, spec.pulseScale, spec.ringOpacity]);

  return (
    <View testID={testID} style={[styles.track, { backgroundColor: spec.trackColor, borderColor: spec.ringColor }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            borderColor: spec.ringColor,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.core,
          {
            backgroundColor: spec.coreColor,
            transform: [{ scale: coreScale }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
  },
  core: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
});
