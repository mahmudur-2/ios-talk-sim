// An answer that goes deeper: her sentence; under it a paragraph; under that a drawing, whose boxes he can move and touch. A spread of two fingers
// or the sign at the lower right opens the next level, a pinch goes one back. How deep he went stays while the app lives.
import { useMemo, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import type { Thing, ThingOf } from '../../contract/things.ts';
import { deeper, sheet } from '../../look/measures.ts';
import { THING } from '../../look/words.ts';
import { useGlass } from '../here.ts';
import { thin } from '../light/paint.ts';
import { Press, T, useLook } from '../look.tsx';
import { run } from '../move.ts';
import { Fold } from '../places/Fold.tsx';
import { OWN_STROKES } from '../Scroll.tsx';
import { Words } from '../Words.tsx';
import { Turn } from './Turn.tsx';

const LEVELS = new Map<string, number>(), seen = new Set<() => void>(), watch = (f: () => void) => { seen.add(f); return () => { seen.delete(f); }; };
type Drawn = NonNullable<ThingOf<'deeper'>['body']['drawn']>;
function useLevel(x: ThingOf<'deeper'>) {
  const level = useSyncExternalStore(watch, () => LEVELS.get(x.id) ?? 1), all = 1 + (x.body.more ? 1 : 0) + (x.body.drawn ? 1 : 0);
  return { level: Math.min(level, all), all, to: (n: number) => { LEVELS.set(x.id, Math.min(all, Math.max(1, n))); seen.forEach((f) => f()); } };
}

export function Deeper({ thing: x }: { thing: ThingOf<'deeper'> }) {
  const { level } = useLevel(x), wide = useGlass().size.width - 2 * sheet.side, { text, more, drawn } = x.body;
  return (
    <View>
      <Words as="inside" text={text} max={wide} left still />
      {more ? <Fold arrives open={level > 1}><View testID="level-2" style={{ paddingTop: deeper.level }}><Words as="older" text={more} max={wide} left still /></View></Fold> : null}
      {drawn ? <Fold arrives open={level > (more ? 2 : 1)}><View testID="level-3" style={{ paddingTop: deeper.level }}><Drawing drawn={drawn} wide={wide} /></View></Fold> : null}
    </View>
  );
}

// anywhere on the sheet two fingers spread for more and pinch for less
export function Spread({ thing, children }: { thing: ThingOf<'deeper'>; children: ReactNode }) {
  const { level, to } = useLevel(thing), { height } = useGlass().size, turn = (by: number) => to(level + by);
  const pinch = Gesture.Pinch().onEnd((e) => { if (e.scale > deeper.spread) scheduleOnRN(turn, 1); else if (e.scale < deeper.pinch) scheduleOnRN(turn, -1); });
  return <GestureDetector gesture={pinch}><View collapsable={false} style={{ minHeight: height / 2 }}>{children}</View></GestureDetector>;
}

// two small arrows pointing apart; when all of it is open they point at each other, and a touch goes back to her sentence
export function Sign({ thing }: { thing: Thing & { kind: 'deeper' } }) {
  const { c } = useLook(), { level, all, to } = useLevel(thing), whole = level === all;
  if (all < 2) return null;
  return (
    <View style={{ alignItems: 'flex-end', marginBottom: deeper.over - (deeper.area - deeper.sign) / 2, marginRight: (deeper.sign - deeper.area) / 2 }}>
      <Press testID="deeper-sign" label={whole ? THING.back : THING.deeper} onPress={() => to(whole ? 1 : level + 1)} style={{ width: deeper.area, height: deeper.area, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={deeper.sign} height={deeper.sign} viewBox="0 0 22 22"><Path d={whole ? 'M18.5 3.5L12.8 9.2M12.8 4.6V9.2H17.4M3.5 18.5L9.2 12.8M9.2 17.4V12.8H4.6' : 'M12.6 9.4L18.4 3.6M13.8 3.6H18.4V8.2M9.4 12.6L3.6 18.4M8.2 18.4H3.6V13.8'} stroke={c.sub} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
      </Press>
    </View>
  );
}

// the boxes stand two by two, and the way through them turns at each end like a path down a hill, so that a chain never crosses itself
function Drawing({ drawn, wide }: { drawn: Drawn; wide: number }) {
  const boxes = drawn.boxes.slice(0, deeper.most), w = Math.min(deeper.wide, (wide - deeper.down) / 2), rows = Math.ceil(boxes.length / 2), tall = rows * deeper.high + (rows - 1) * deeper.down;
  const at = useSharedValue(boxes.flatMap((_, i) => { const row = Math.floor(i / 2); return [(i % 2 === row % 2 ? 0 : 1) * (wide - w), row * (deeper.high + deeper.down)]; })), [touched, touch] = useState<string | null>(null);
  const place = (id: string) => boxes.findIndex((b) => b.id === id), says = boxes.find((b) => b.id === touched)?.says;
  return (
    <View>
      <View style={{ height: tall }}>
        {drawn.arrows.map(([from, to]) => (place(from) < 0 || place(to) < 0 ? null : <Arrow key={`${from} ${to}`} at={at} from={place(from)} to={place(to)} w={w} />))}
        {boxes.map((b, i) => <Box key={b.id} box={b} i={i} at={at} w={w} room={[wide - w, tall - deeper.high]} on={touched === b.id} touch={touch} />)}
      </View>
      <Turn by={touched ?? ''}><View style={{ paddingTop: says ? deeper.level : 0 }}>{says ? <Words testID="box-says" as="older" text={says} max={wide} left still /> : null}</View></Turn>
    </View>
  );
}

function Box({ box, i, at, w, room, on, touch }: { box: Drawn['boxes'][number]; i: number; at: SharedValue<number[]>; w: number; room: readonly [number, number]; on: boolean; touch: (id: string) => void }) {
  const l = useLook(), from = useSharedValue([0, 0]);
  const gesture = useMemo(() => {
    const drag = Gesture.Pan().minDistance(4).onStart(() => { from.value = [at.value[2 * i], at.value[2 * i + 1]]; }).onUpdate((e) => {
      const next = at.value.slice(), inside = (v: number, most: number) => Math.min(most, Math.max(0, v));
      next[2 * i] = inside(from.value[0] + e.translationX, room[0]); next[2 * i + 1] = inside(from.value[1] + e.translationY, room[1]);
      at.value = next;
    });
    return Gesture.Exclusive(drag, Gesture.Tap().onEnd(() => { scheduleOnRN(touch, box.id); }));
  }, [at, box.id, from, i, room[0], room[1], touch]);
  const stands = useAnimatedStyle(() => ({ transform: [{ translateX: at.value[2 * i] }, { translateY: at.value[2 * i + 1] }] }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View {...OWN_STROKES} testID={`box-${box.id}`} accessible accessibilityRole="button" accessibilityLabel={box.words} accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={() => touch(box.id)}
        style={[{ position: 'absolute', left: 0, top: 0, width: w, height: deeper.high, paddingHorizontal: deeper.pad, borderRadius: l.shape.block, borderWidth: 1, borderColor: on ? l.c.accent : l.c.line, backgroundColor: l.ground, alignItems: 'center', justifyContent: 'center' }, stands]}>
        <T as="caption" colour={on ? 'ink' : 'sub'} numberOfLines={2} style={{ textAlign: 'center' }}>{box.words}</T>
      </Animated.View>
    </GestureDetector>
  );
}

// from the edge of one box to the edge of the other; it follows a box that he drags with the look's `move`
function Arrow({ at, from, to, w }: { at: SharedValue<number[]>; from: number; to: number; w: number }) {
  const l = useLook(), { move } = l.t.motion, still = l.still, follow = (k: number) => { 'worklet'; return still ? at.value[k] : run(at.value[k], move, 0); };
  const ax = useDerivedValue(() => follow(2 * from)), ay = useDerivedValue(() => follow(2 * from + 1)), bx = useDerivedValue(() => follow(2 * to)), by = useDerivedValue(() => follow(2 * to + 1));
  const lies = useAnimatedStyle(() => {
    const dx = bx.value - ax.value, dy = by.value - ay.value, far = Math.hypot(dx, dy) || 1, cut = Math.min(w / 2 / Math.max(Math.abs(dx), 0.01), deeper.high / 2 / Math.max(Math.abs(dy), 0.01)) * far, long = Math.max(0, far - 2 * cut - 6);
    const mx = (ax.value + bx.value + w) / 2, my = (ay.value + by.value + deeper.high) / 2;
    return { opacity: long > deeper.head ? 1 : 0, width: long, transform: [{ translateX: mx - long / 2 }, { translateY: my - deeper.head / 2 }, { rotate: `${Math.atan2(dy, dx)}rad` }] };
  });
  const ink = thin(l.c.ink, deeper.arrow);
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, height: deeper.head, justifyContent: 'center' }, lies]}>
      <View style={{ height: 1, backgroundColor: ink }} />
      <View style={{ position: 'absolute', right: 0, top: 0 }}><Svg width={deeper.head} height={deeper.head} viewBox="0 0 8 8"><Path d="M3.4 0.8L7.5 4L3.4 7.2" stroke={ink} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg></View>
    </Animated.View>
  );
}
