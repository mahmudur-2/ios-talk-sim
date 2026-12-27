// A picture, and her light on the spot that matters. One point leaves her small light, lands there and opens as a ring; the rest of the picture steps
// back. When another spot matters (the next step), the same ring travels to it and changes its size on the way. Only place, size and opacity move: the
// ring is made of four corners that travel and four sides that stretch along themselves. With less movement it fades from one spot to the other.
import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { scrollTo, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useDerivedValue, useScrollOffset, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Sight as Seen } from '../contract/things.ts';
import { page, sheet, sight as size } from '../look/measures.ts';
import { useGlass } from './here.ts';
import { thin } from './light/paint.ts';
import { useLook } from './look.tsx';
import { appear, run } from './move.ts';
import { Picture } from './Picture.tsx';

const BASE = 100, CELL = size.line + size.band;                            // what stretches is drawn this long; a corner is this wide
type Part = ComponentRef<typeof View>;
type Box = { x: number; y: number; w: number; h: number };
const wait = (ms: number) => new Promise<void>((f) => { setTimeout(f, ms); });

// wide: the picture's width (without it: a sheet's). label: what the phone reads aloud
export function Sight({ sight, wide: asked, label }: { sight: Seen; wide?: number; label?: string }) {
  const l = useLook(), { size: screen, fly } = useGlass(), { move } = l.t.motion, { still } = l, wide = asked ?? screen.width - 2 * sheet.side, whole = Math.round(wide * sight.high), high = Math.min(size.high, whole);
  const spot = !!sight.spot, [px, py, pw, ph] = sight.spot ?? [0, 0, 0, 0], out = size.off + size.line, x = Math.max(0, Math.round(px * wide - out)), y = Math.max(0, Math.round(py * whole - out)), w = Math.min(wide, Math.round((px + pw) * wide + out)) - x, h = Math.min(whole, Math.round((py + ph) * whole + out)) - y;
  const list = useAnimatedRef<Animated.ScrollView>(), top = useScrollOffset(list), roll = useSharedValue(0), to = useSharedValue<Box>({ x, y, w, h }), from = useSharedValue<Box>({ x, y, w, h }), way = useSharedValue(1), opens = useSharedValue(0), seen = useSharedValue(0);
  const middle = useRef<Part>(null), landed = useRef(false), rolled = Math.round(Math.max(0, Math.min(whole - high, y + h / 2 - high / 2)));
  const [pictures, setPictures] = useState([sight.picture]);                // the one before stays under the new one while that fades in
  if (pictures.at(-1) !== sight.picture) setPictures([...pictures.slice(-1), sight.picture]);

  useEffect(() => {
    let on = true;
    const next: Box = { x, y, w, h };
    const lands = async () => {
      to.value = next; way.value = 1; list.current?.scrollTo({ y: rolled, animated: false });
      if (still) { opens.value = 1; seen.value = withTiming(1, { duration: page.stillMs }); landed.current = true; return; }
      await wait(size.restMs);                                             // the sheet is on its way up: her light starts when it stands
      for (let last = NaN, i = 0; on && i < size.tries; i++) { const now = await heightOf(middle.current); if (now === last) break; last = now; await wait(size.askMs); }
      if (on) await fly('home', middle, 'light', { size: [size.point, size.point] });
      if (!on) return;
      landed.current = true; seen.value = 1; opens.value = withTiming(1, { duration: size.opensMs });
    };
    if (!spot) { landed.current = false; opens.value = withTiming(0, { duration: page.stillMs }); seen.value = withTiming(0, { duration: page.stillMs }); }
    else if (!landed.current) void lands();
    else if (still) {                                                      // it goes out there and comes up here
      const { stillMs } = page;
      seen.value = withSequence(withTiming(0, { duration: stillMs }), withTiming(1, { duration: stillMs }));
      from.value = to.value; to.value = next; way.value = 0; way.value = withDelay(stillMs, withTiming(1, { duration: 0 })); list.current?.scrollTo({ y: rolled, animated: false });
    } else {
      from.value = between(from.value, to.value, way.value); to.value = next; way.value = 0; way.value = run(1, move, high);
      roll.value = top.value; roll.value = run(rolled, move, high);
    }
    return () => { on = false; };
  }, [spot, x, y, w, h, rolled, still, move, high, fly, list, top, roll, to, from, way, opens, seen]);
  useAnimatedReaction(() => roll.value, (now, before) => { if (before !== null && now !== before) scrollTo(list, 0, now, false); }, []);

  // it opens from the point to its whole size
  const box = useDerivedValue<Box>(() => { const b = between(from.value, to.value, way.value), k = opens.value, nw = size.point + (b.w - size.point) * k, nh = size.point + (b.h - size.point) * k; return { x: b.x + (b.w - nw) / 2, y: b.y + (b.h - nh) / 2, w: nw, h: nh }; });
  const stands = useAnimatedStyle(() => ({ opacity: seen.value })), dims = useAnimatedStyle(() => ({ opacity: opens.value }));
  const core = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - 2 * opens.value), transform: [{ translateX: box.value.x + (box.value.w - size.point) / 2 }, { translateY: box.value.y + (box.value.h - size.point) / 2 }] }));
  const above = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, top.value / page.fade)) })), below = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (whole - high - top.value) / page.fade)) }));
  const veil = thin(l.ground, 1 - size.dims), fade = (edge: 'top' | 'bottom') => ({ backgroundImage: `linear-gradient(to ${edge}, ${thin(l.ground, 0)}, ${l.ground})` }) as ViewStyle;
  return (
    <View testID="sight" style={{ width: wide, height: high, borderRadius: Math.min(l.shape.block, high / 4), overflow: 'hidden' }}>
      <Animated.ScrollView ref={list} testID="sight-list" scrollEnabled={whole > high} nestedScrollEnabled showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never" scrollEventThrottle={16}>
        <View style={{ width: wide, height: whole }}>
          {pictures.map((name, i) => <Animated.View key={name} style={[styles.at, i ? appear(page.comesMs) : null]}><Picture name={name} width={wide} height={whole} corners={0} label={i === pictures.length - 1 ? label : undefined} /></Animated.View>)}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, stands]}>
            <Animated.View style={[StyleSheet.absoluteFill, dims]}>{([0, 1, 2, 3] as const).map((i) => <Veil key={i} i={i} box={box} wide={wide} whole={whole} colour={veil} />)}</Animated.View>
            {([0, 1, 2, 3] as const).map((i) => <Side key={i} i={i} box={box} colour={l.c.light} veil={veil} />)}
            <Animated.View style={[styles.at, { width: size.point, height: size.point, borderRadius: size.point / 2, backgroundColor: l.c.light }, core]} />
          </Animated.View>
          <View ref={middle} testID="sight-spot" collapsable={false} pointerEvents="none" style={{ position: 'absolute', left: x + w / 2 - 1, top: y + h / 2 - 1, width: 2, height: 2 }} />
        </View>
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[styles.edge, { top: 0 }, fade('top'), above]} /><Animated.View pointerEvents="none" style={[styles.edge, { bottom: 0 }, fade('bottom'), below]} />
    </View>
  );
}
const heightOf = (part: Part | null) => new Promise<number>((ok) => { if (part) part.measureInWindow((_x, y) => ok(y)); else ok(0); });
const between = (a: Box, b: Box, k: number): Box => { 'worklet'; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k }; };

// what lies above the ring, under it, and at its left and right
function Veil({ i, box, wide, whole, colour }: { i: 0 | 1 | 2 | 3; box: SharedValue<Box>; wide: number; whole: number; colour: string }) {
  const lies = useAnimatedStyle(() => {
    const { x, y, w, h } = box.value, [left, up, far, down] = i === 0 ? [0, 0, wide, y] : i === 1 ? [0, y + h, wide, whole - y - h] : i === 2 ? [0, y, x, h] : [x + w, y, wide - x - w, h];
    return { transform: [{ translateX: left }, { translateY: up }, { scaleX: Math.max(0, far) / BASE }, { scaleY: Math.max(0, down) / BASE }] };
  });
  return <Animated.View style={[styles.at, { width: BASE, height: BASE, backgroundColor: colour }, lies]} />;
}

// one side of the ring and the corner it begins with: drawn as the upper one, from the left, and turned to its place
function Side({ i, box, colour, veil }: { i: 0 | 1 | 2 | 3; box: SharedValue<Box>; colour: string; veil: string }) {
  const stands = useAnimatedStyle(() => { const { x, y, w, h } = box.value; return { transform: [{ translateX: i === 1 || i === 2 ? x + w : x }, { translateY: i > 1 ? y + h : y }, { rotate: `${90 * i}deg` }] }; });
  const corner = useAnimatedStyle(() => ({ transform: [{ scale: Math.min(1, Math.min(box.value.w, box.value.h) / (2 * CELL)) }] }));
  const side = useAnimatedStyle(() => { const { w, h } = box.value, k = Math.min(1, Math.min(w, h) / (2 * CELL)), long = (i % 2 ? h : w) - 2 * CELL * k; return { transform: [{ translateX: CELL * k }, { scaleX: Math.max(0, long) / BASE }, { scaleY: k }] }; });
  return (
    <Animated.View style={[styles.at, { width: 0, height: 0 }, stands]}>
      <Animated.View style={[styles.at, { width: CELL, height: CELL }, corner]}><Corner colour={colour} veil={veil} /></Animated.View>
      <Animated.View style={[styles.at, { width: BASE, height: CELL }, side]}>
        <View style={{ height: size.line, backgroundColor: colour }} /><View style={{ height: size.band, backgroundImage: `linear-gradient(to bottom, ${thin(colour, size.glow)}, ${thin(colour, 0)})` } as ViewStyle} />
      </Animated.View>
    </Animated.View>
  );
}
// the corner stands still in itself: what lies outside of it, the band that fades inward (rings of 1 px, each a little clearer than the one before), the line
const bend = (o: number) => { const r = Math.max(0, size.corners - o); return `M${o} ${CELL}V${o + r}${r ? `A${r} ${r} 0 0 1 ${o + r} ${o}` : ''}H${CELL}`; };
const Corner = ({ colour, veil }: { colour: string; veil: string }) => (
  <Svg width={CELL} height={CELL} viewBox={`0 0 ${CELL} ${CELL}`}>
    <Path d={`M0 0H${size.corners}A${size.corners} ${size.corners} 0 0 0 0 ${size.corners}Z`} fill={veil} />
    {Array.from({ length: size.band }, (_, n) => <Path key={n} d={bend(size.line + n + 0.5)} stroke={thin(colour, size.glow * (1 - (n + 0.5) / size.band))} strokeWidth={1} fill="none" />)}
    <Path d={bend(size.line / 2)} stroke={colour} strokeWidth={size.line} fill="none" />
  </Svg>
);
const styles = StyleSheet.create({ at: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' }, edge: { position: 'absolute', left: 0, right: 0, height: page.fade } });
