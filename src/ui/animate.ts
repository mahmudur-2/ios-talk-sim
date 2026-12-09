// Run a React Native Animated transition from a theme's Motion token, respecting reduce-motion.
import { Animated, Easing } from 'react-native';
import { motionConfig } from '../look/motion.ts';
import type { Motion } from '../look/themes.ts';

export function animateTo(
  value: Animated.Value,
  toValue: number,
  motion: Motion,
  reduceMotion: boolean,
): Animated.CompositeAnimation {
  const cfg = motionConfig(motion, reduceMotion);
  if (cfg.kind === 'instant') {
    return Animated.timing(value, { toValue, duration: 0, useNativeDriver: true });
  }
  if (cfg.kind === 'timing') {
    const [x1, y1, x2, y2] = cfg.bezier;
    return Animated.timing(value, {
      toValue,
      duration: cfg.duration,
      easing: Easing.bezier(x1, y1, x2, y2),
      useNativeDriver: true,
    });
  }
  return Animated.spring(value, {
    toValue,
    mass: cfg.mass,
    stiffness: cfg.stiffness,
    damping: cfg.damping,
    useNativeDriver: true,
  });
}
