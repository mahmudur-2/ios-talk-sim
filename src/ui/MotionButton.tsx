// Pressable button driven by the active theme's press and quick motion tokens, respecting reduce-motion.
import type { ReactNode } from 'react';
import { useRef } from 'react';
import { Animated, Pressable } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { pressTransform } from '../look/motion.ts';
import type { Theme } from '../look/themes.ts';
import { animateTo } from './animate.ts';

type Props = {
  theme: Theme;
  reduceMotion: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  delayLongPress?: number;
  disabled?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function MotionButton({
  theme,
  reduceMotion,
  onPress,
  onLongPress,
  delayLongPress,
  disabled,
  testID,
  accessibilityLabel,
  style,
  children,
}: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;

  const animatePress = (pressed: boolean) => {
    const target = pressTransform(theme.motion.press, pressed, reduceMotion);
    if (reduceMotion) {
      scale.setValue(target.scale);
      opacity.setValue(target.opacity);
      return;
    }
    Animated.parallel([
      animateTo(scale, target.scale, theme.motion.quick, reduceMotion),
      animateTo(opacity, target.opacity, theme.motion.quick, reduceMotion),
    ]).start();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      delayLongPress={delayLongPress}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => animatePress(true)}
      onPressOut={() => animatePress(false)}
    >
      <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
