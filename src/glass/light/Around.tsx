// What is round her in a talk, in the language of her card on the lock screen (look/card.ts): light goes into her while she listens, and out of her while she speaks. So rings come in to her, and his own voice
// lights them; then her light goes out to both sides of the screen and breathes with her words. Only on a page: her seat in the bar has no room for it. Nothing is drawn anew: only size and how visible
// ever move, on the thread that draws.
import { memo, useMemo } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { clear } from '../../look/bodies.ts';
import { WEARS } from '../../look/card.ts';
import type { Wear } from '../../look/card.ts';
import { DRESS } from '../../look/dress.ts';
import { light } from '../../look/measures.ts';
import { THEMES } from '../../look/themes.ts';
import type { Mode, ThemeId } from '../../look/themes.ts';
import { softDisc, thin } from './paint.ts';

// ear: 1 while she can hear him, 0 while her ear is shut: then no ring comes in
type Moves = { still: boolean; t: SharedValue<number>; fast: SharedValue<number>; slow: SharedValue<number>; mix: SharedValue<number[]>; seat: SharedValue<number>; ear: SharedValue<number> };
// by day both sides of her light are tints of what she holds (dress.ts): the first and the second, but in Lavender Dusk, where a warm one over her lilac would be mud, the third
const SECOND: Partial<Record<ThemeId, number>> = { dusk: 2 };
const middle = (across: number): ViewStyle => ({ position: 'absolute', left: (light.stage - across) / 2, top: (light.stage - across) / 2, width: across, height: across });
const onPage = (seat: number) => { 'worklet'; return 1 - Math.min(1, Math.max(0, seat)); };

export const Around = memo(function Around({ id, mode, m }: { id: ThemeId; mode: Mode; m: Moves }) {
  const wear = WEARS[id], tints = DRESS[id].points[mode], colour = mode === 'dark' ? wear.ringColour : THEMES[id].color.light.lightRing;
  const sides = wear.out === null ? null : mode === 'dark' && typeof wear.out !== 'string' ? wear.out : ([tints[0], tints[SECOND[id] ?? 1], 0.8] as const);      // her panel of lamps keeps her light to itself: there the lamps do both (Light.tsx)
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {sides ? <Out left={sides[0]} right={sides[1]} strong={sides[2] * light.out.strong} m={m} /> : null}
      {wear.ring === 'lamps' ? null : Array.from({ length: light.ear.rings }, (_, i) => <Comes key={i} i={i} kind={wear.ring} colour={colour} m={m} />)}
    </View>
  );
});

// one ring on its way in: it shows far out, under her name, comes faster the nearer it is, and is gone in her. Where the phone asks for less movement one stands round her
function Comes({ i, kind, colour, m }: { i: number; kind: Wear['ring']; colour: string; m: Moves }) {
  const { still, t, fast, mix, seat, ear } = m, { across, to, ms, rings, stands, shows: [low, high] } = light.ear;
  const comes = useAnimatedStyle(() => {
    const on = mix.value[1] * onPage(seat.value) * ear.value * (low + (high - low) * fast.value);
    if (still) return { opacity: i ? 0 : on, transform: [{ scale: stands }] };
    const k = ((1000 * t.value) / ms + i / rings) % 1;
    return { opacity: on * Math.min(1, 5 * k) * Math.min(1, 2.6 * (1 - k)), transform: [{ scale: 1 + (to - 1) * Math.pow(k, 1.4) }] };
  });
  return <Animated.View style={[middle(across), comes]}><Ring i={i} kind={kind} colour={colour} /></Animated.View>;
}
function Ring({ i, kind, colour }: { i: number; kind: Wear['ring']; colour: string }) {
  const { across, line, soft, star } = light.ear, round: ViewStyle = { width: across, height: across, borderRadius: across / 2 };
  if (kind === 'line') return <View style={[round, { borderWidth: line, borderColor: colour }]} />;
  if (kind === 'arc') return <View style={[round, { borderWidth: 2 * line, borderColor: clear, borderTopColor: colour, borderRightColor: colour, transform: [{ rotate: `${180 * i - 15}deg` }] }]} />;
  if (kind === 'stars') return <View style={round}>{[0, 72, 144, 216, 288].map((a) => <View key={a} style={{ position: 'absolute', left: (across / 2) * (1 + 0.97 * Math.sin(((a + 36 * i) * Math.PI) / 180)) - star / 2, top: (across / 2) * (1 - 0.97 * Math.cos(((a + 36 * i) * Math.PI) / 180)) - star / 2, width: star, height: star, borderRadius: star / 2, backgroundColor: colour }} />)}</View>;
  const s = (200 * soft) / across;
  return <View style={{ width: across, height: across, backgroundImage: `radial-gradient(circle closest-side at 50% 50%, ${thin(colour, 0)} ${(100 - 5 * s).toFixed(2)}%, ${thin(colour, 0.14)} ${(100 - 2.2 * s).toFixed(2)}%, ${thin(colour, 0.9)} ${(100 - s).toFixed(2)}%, ${thin(colour, 0)} 100%)` } as ViewStyle} />;
}

// her light to both sides. Each is one soft disc, drawn small and laid out large: it has no edge that could show
function Out({ left, right, strong, m }: { left: string; right: string; strong: number; m: Moves }) {
  const { still, slow, mix, seat } = m, { disc, grows, wide, apart, from, shows: [low, high] } = light.out;
  const discs = useMemo(() => [left, right].map((c) => softDisc(disc[0], disc[1], thin(c, 1))), [left, right, disc]);
  const goes = useAnimatedStyle(() => ({ opacity: mix.value[3] * onPage(seat.value) * (low + (high - low) * slow.value), transform: [{ scale: still ? 1 : from + (1 - from) * mix.value[3] + 0.16 * slow.value }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, goes]}>
      {discs.map((d, i) => <View key={i} style={[middle(d.across), { opacity: strong, backgroundImage: d.css, transform: [{ translateX: i ? apart : -apart }, { scaleX: grows * wide }, { scaleY: grows }] } as ViewStyle]} />)}
    </Animated.View>
  );
}
