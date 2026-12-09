// Glass container backed by theme blur tokens (bar, sheet, notif, card) and native UIVisualEffectView when blur > 0.
// Uses only theme tokens (no invented colours).
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { PhoneGlassNativeView } from '../../modules/look/index.ts';
import { glassSpec } from '../look/motion.ts';
import type { GlassRole } from '../look/motion.ts';
import type { Colors, Mode, Theme } from '../look/themes.ts';

type Props = {
  role: GlassRole;
  theme: Theme;
  colors: Colors;
  mode: Mode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children: ReactNode;
};

export function GlassSurface({ role, theme, colors, mode, style, testID, children }: Props) {
  const spec = glassSpec(role, theme, colors);
  return (
    <View
      testID={testID}
      style={[
        styles.base,
        { backgroundColor: spec.backgroundColor, borderColor: spec.borderColor },
        style,
      ]}
    >
      {spec.blur > 0 && PhoneGlassNativeView ? (
        <PhoneGlassNativeView
          blur={spec.blur}
          mode={mode}
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
});
