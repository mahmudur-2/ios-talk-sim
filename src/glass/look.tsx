// What every part of the glass reads: the look he chose, the one text and the one press. A screen types no colour, no size and no family;
// it says whose hand writes (look/letters.ts) and which colour of the look by its name.
import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import type { GestureResponderEvent, StyleProp, TextProps, TextStyle, ViewStyle } from 'react-native';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { DRESS } from '../look/dress.ts';
import type { Dress } from '../look/dress.ts';
import { HANDS, styleOf } from '../look/letters.ts';
import type { HandId } from '../look/letters.ts';
import { page, press as size } from '../look/measures.ts';
import { pressTransform } from '../look/motion.ts';
import { SHAPE } from '../look/shape.ts';
import { THEMES } from '../look/themes.ts';
import type { Colors, Mode, Theme, ThemeId } from '../look/themes.ts';
import { groundAt } from './ground.ts';
import { over } from './light/paint.ts';
import { run } from './move.ts';

// ground: the solid colour that the look's glass has over its page (the pill, a sheet); at: the page's own colour at a height (0: its upper edge, 1: its
// lower one), for what fades into it; foot: that colour under the bar
export type Look = { id: ThemeId; mode: Mode; c: Colors; t: Theme; d: Dress; shape: (typeof SHAPE)[ThemeId]; ground: string; at: (y: number) => string; foot: string; still: boolean; text: (hand: HandId) => TextStyle; choose: (l: { id: ThemeId; mode: Mode }) => void };
const Here = createContext<Look | null>(null);
export const useLook = () => { const l = useContext(Here); if (!l) throw new Error('outside of the glass'); return l; };

export function lookOf(id: ThemeId, mode: Mode, still: boolean, choose: Look['choose'] = () => {}): Look {
  const t = THEMES[id], c = t.color[mode], d = DRESS[id] ?? DRESS.nightblue!, fill = d.fill[mode];
  const at = (y: number) => groundAt(fill, c.page, y);
  const made: Partial<Record<HandId, TextStyle>> = {};
  return { id, mode, c, t, d, shape: SHAPE[id], ground: over(c.raised, c.page), at, foot: at(0.97), still, choose, text: (h) => (made[h] ??= styleOf(id, h, c)) };
}
export function LookOf({ id, mode, still, choose, children }: { id: ThemeId; mode: Mode; still: boolean; choose: Look['choose']; children: ReactNode }) {
  return <Here.Provider value={useMemo(() => lookOf(id, mode, still, choose), [id, mode, still, choose])}>{children}</Here.Provider>;
}

// words on the glass. `as` names the hand. What he reads as sentences grows with the phone's letters, up to 1.3 times
export function T({ as, colour, style, ...rest }: TextProps & { as: HandId; colour?: keyof Colors }) {
  const l = useLook(), still = 'still' in HANDS[as];
  return <Text allowFontScaling={!still} maxFontSizeMultiplier={still ? 1 : page.grows} {...rest} style={[l.text(as), colour ? { color: l.c[colour] } : null, style]} />;
}

// everything he can press answers in the look's own way, and at once. The touch area is at least 44 high and wide, also when the sign is small
// value: what the phone reads aloud after the label
type PressProps = { label?: string; value?: string; onPress?: (e: GestureResponderEvent) => void; onLongPress?: () => void; testID?: string; role?: 'button' | 'link' | 'tab' | 'none'; style?: StyleProp<ViewStyle>; box?: StyleProp<ViewStyle>; small?: boolean; disabled?: boolean; children?: ReactNode };
export function Press({ label, value, onPress, onLongPress, testID, role = 'button', style, box, small, disabled, children }: PressProps) {
  const l = useLook(), p = l.t.motion.press, down = pressTransform(p, true, l.still), scale = useSharedValue(1), seen = useSharedValue(1);
  const to = (on: boolean) => { scale.value = run(on ? down.scale : 1, l.t.motion.quick, 0, false); seen.value = run(on ? down.opacity : 1, l.t.motion.quick, 0, false); };
  const moves = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ scale: scale.value }] }));
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={label} aria-valuetext={value} testID={testID} disabled={disabled} hitSlop={small ? size.slop : undefined} onPress={onPress} onLongPress={onLongPress} onPressIn={() => to(true)} onPressOut={() => to(false)} style={box} {...({ delayPressIn: 0 } as object)}>
      {small ? <View style={{ position: 'absolute', left: -size.slop, right: -size.slop, top: -size.slop, bottom: -size.slop }} /> : null}
      <Animated.View style={[style, moves]}>{children}</Animated.View>
    </Pressable>
  );
}

// the two buttons of a thing or of Home. The first is ink on the page's ground, the second is soft. wide: it takes its part of the row; high: a height of its own
export function Button({ words, onPress, second, testID, wide, high = wide ? size.wide : size.button }: { words: string; onPress: () => void; second?: boolean; testID?: string; wide?: boolean; high?: number }) {
  const { c, shape, text, mode, id } = useLook(), zinc = id === 'zinc', lined = second && (zinc || (mode === 'light' && (id === 'clean' || id === 'orbit')));
  return (
    <Press label={words} onPress={onPress} testID={testID} box={wide ? { flex: 1 } : null} style={[{ height: high, paddingHorizontal: wide ? size.tight : size.pad, borderRadius: Math.min(shape.button, high / 2), alignItems: 'center', justifyContent: 'center' },
      second ? { backgroundColor: zinc ? undefined : lined ? c.surface : c.soft } : { backgroundColor: c.ink }, lined ? { borderWidth: 1, borderColor: c.line } : null]}>
      <Text allowFontScaling={false} numberOfLines={1} style={[text('button'), second ? null : { color: c.page }]}>{words}</Text>
    </Press>
  );
}
