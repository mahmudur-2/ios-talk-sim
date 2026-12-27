// The one point that travels over the glass, above everything else: a line of his that became a thing, what he kept on its way to Teach, her light on
// its way to the spot of a picture. It flies as itself, and it is gone in the moment it lands: who sent it draws what stands there from then on. With
// less movement nothing flies, and that moment comes at once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef, RefObject } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { Five } from '../contract/things.ts';
import { fly as size } from '../look/measures.ts';
import type { PlaceId, Where } from '../look/places.ts';
import type { Colors } from '../look/themes.ts';
import { arc } from './arc.ts';
import { Bullet } from './home/Bullet.tsx';
import { pointAt } from './light/Light.tsx';
import { useLook } from './look.tsx';
import { run } from './move.ts';

// a point of the screen; the middle of a part that is drawn; the sign of a place on the bar, or her light ('home'); the place of a string in her light
type Part = RefObject<ComponentRef<typeof View> | null>;
export type Spot = readonly [x: number, y: number] | Part | Where | Five;
// tint: a thing's, or a colour of the look. of: the thing it is, which is not drawn in her light meanwhile. size: its px at both ends. gathers: it comes
// together first, where nothing stood
export type Fly = (from: Spot, to: Spot, tint: Five | keyof Colors, o?: { of?: string; size?: readonly [from: number, to: number]; gathers?: boolean }) => Promise<void>;
export type HerPlace = { x: number; y: number; k: number };                // her middle on the screen, and her stage's scale (0: she sits in the bar)
type At = readonly [x: number, y: number] | Five | 'home';
type Flight = { n: number; from: At; to: At; tint: Five | keyof Colors; of?: string; size: readonly [number, number]; gathers: boolean; lands: () => void };

export function useFly(signs: Readonly<Record<PlaceId, readonly [number, number]>>): { fly: Fly; flights: readonly Flight[] } {
  const { still } = useLook(), [flights, setFlights] = useState<readonly Flight[]>([]), n = useRef(0), bar = useRef(signs);
  bar.current = signs;
  const fly: Fly = useCallback(async (from, to, tint, o = {}) => {
    if (still) return;
    const at = async (s: Spot): Promise<At> => (typeof s === 'number' || s === 'home' ? s : typeof s === 'string' ? bar.current[s] : 'current' in s ? middleOf(s) : s);
    const [a, b] = await Promise.all([at(from), at(to)]);
    await new Promise<void>((lands) => { const mine = ++n.current; setFlights((all) => [...all, { n: mine, from: a, to: b, tint, of: o.of, size: o.size ?? [size.point, size.point], gathers: !!o.gathers, lands: () => { setFlights((x) => x.filter((f) => f.n !== mine)); lands(); } }]); });
  }, [still]);
  return useMemo(() => ({ fly, flights }), [fly, flights]);
}
const middleOf = (part: Part) => new Promise<readonly [number, number]>((ok) => { if (!part.current) ok([0, 0]); else part.current.measureInWindow((x, y, w, h) => ok([x + w / 2, y + h / 2])); });

export function Flights({ all, her }: { all: readonly Flight[]; her: SharedValue<HerPlace> }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>{all.map((f) => <Flies key={f.n} flight={f} her={her} />)}</View>;
}
function Flies({ flight: f, her }: { flight: Flight; her: SharedValue<HerPlace> }) {
  const { c, d, t } = useLook(), { enter, move } = t.motion, k = useSharedValue(0), show = useSharedValue(f.gathers ? 0 : 1), large = Math.max(...f.size), { from, to } = f, body = d.body, ends = [f.size[0] / large, f.size[1] / large] as const;
  const lands = useRef(f.lands);
  useEffect(() => {
    const arrives = () => lands.current(), goes = () => { 'worklet'; k.value = run(1, typeof to === 'object' ? move : enter, size.far, false, () => { 'worklet'; scheduleOnRN(arrives); }); };
    if (f.gathers) show.value = withTiming(1, { duration: size.gathersMs }, goes); else goes();
  }, [f.gathers, to, enter, move, k, show]);
  const flies = useAnimatedStyle(() => {
    const at = (s: At): readonly [number, number] => {
      const { x, y, k: big } = her.value;
      if (typeof s === 'object') return s;
      if (s === 'home') return [x, y];
      const [dx, dy] = pointAt(body, s);
      return [x + dx * big, y + dy * big];
    };
    const [ax, ay] = at(from), [bx, by] = at(to), [x, y] = arc(ax, ay, bx, by, k.value);
    return { opacity: show.value, transform: [{ translateX: x }, { translateY: y }, { scale: (ends[0] + (ends[1] - ends[0]) * k.value) * show.value }] };
  });
  return (
    <Animated.View testID="flies" style={[styles.at, flies]}>
      <View style={styles.middle}>{typeof f.tint === 'number' ? <Bullet tint={f.tint} size={large} /> : <View style={{ width: large, height: large, borderRadius: large / 2, backgroundColor: c[f.tint] }} />}</View>
    </Animated.View>
  );
}
const styles = StyleSheet.create({ at: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 }, middle: { position: 'absolute', left: -20, top: -20, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' } });
