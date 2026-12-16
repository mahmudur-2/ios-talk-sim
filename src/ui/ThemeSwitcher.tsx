// 8-theme switcher preserving the exact order and names in src/look/themes.ts (zero invented colours).
import { StyleSheet, Text, View } from 'react-native';
import { THEMES, THEME_IDS, colorsOf } from '../look/themes.ts';
import type { Colors, Mode, Theme, ThemeId } from '../look/themes.ts';
import { MotionButton } from './MotionButton.tsx';

type Props = {
  selected: ThemeId;
  mode: Mode;
  theme: Theme;
  colors: Colors;
  reduceMotion: boolean;
  onSelect: (id: ThemeId) => void;
  onMode: (mode: Mode) => void;
};

export function ThemeSwitcher({ selected, mode, theme, colors, reduceMotion, onSelect, onMode }: Props) {
  return (
    <View style={styles.wrap} testID="settings.themes">
      <Text style={[styles.heading, { color: colors.sub }]}>Dark or light</Text>
      <View style={styles.grid}>
        {(['dark', 'light'] as const).map((m) => (
          <MotionButton
            key={m}
            testID={`settings.mode.${m}`}
            theme={theme}
            reduceMotion={reduceMotion}
            onPress={() => onMode(m)}
            style={[styles.modeChip, { backgroundColor: m === mode ? colors.tint : colors.surface, borderColor: m === mode ? colors.accent : colors.line }]}
          >
            <Text style={[styles.label, { flex: 0, color: m === mode ? colors.accentInk : colors.ink }]}>{m === 'dark' ? 'Dark' : 'Light'}</Text>
          </MotionButton>
        ))}
      </View>
      <Text style={[styles.heading, { color: colors.sub }]}>Theme</Text>
      <View style={styles.grid}>
        {THEME_IDS.map((id) => {
          const item = THEMES[id];
          const preview = colorsOf(id, mode);
          const active = id === selected;
          return (
            <View key={id} style={styles.cell}>
            <MotionButton
              testID={`settings.theme.${id}`}
              theme={theme}
              reduceMotion={reduceMotion}
              onPress={() => onSelect(id)}
              accessibilityLabel={`${item.name} theme`}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.tint : colors.surface,
                  borderColor: active ? colors.accent : colors.line,
                },
              ]}
            >
              <View style={styles.swatches}>
                <View style={[styles.dot, { backgroundColor: preview.page, borderColor: preview.line }]} />
                <View style={[styles.dot, { backgroundColor: preview.accent, borderColor: preview.line }]} />
                <View style={[styles.dot, { backgroundColor: preview.his, borderColor: preview.line }]} />
              </View>
              <Text style={[styles.label, { color: active ? colors.accentInk : colors.ink }]} numberOfLines={1}>
                {item.name}
              </Text>
            </MotionButton>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  heading: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: '48%' },   // on the cell: in the button a percent would count from the button's own width
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  modeChip: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 12, borderWidth: 1 },
  swatches: { flexDirection: 'row', gap: 3 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1 },
  label: { fontSize: 13, fontWeight: '500', flex: 1 },
});
