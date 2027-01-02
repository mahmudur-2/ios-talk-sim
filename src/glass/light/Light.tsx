// The one drawer of her light. It reads a body from look/bodies.ts and moves its parts by the time that really passed (never by a count of
// frames), on the thread that draws. It knows nothing of the talk: it is given her state, how loud he and she are, and where she sits.
import { Fragment, memo, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { makeMutable, useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { BODIES, CALL, DRIFTS, STILL_MS, clear } from '../../look/bodies.ts';
import type { Body, BodyId, Holds, Kind, Part, Track } from '../../look/bodies.ts';
import { DRESS } from '../../look/dress.ts';
import { light } from '../../look/measures.ts';
import { THEMES, THEME_IDS } from '../../look/themes.ts';
import type { Colors, Mode } from '../../look/themes.ts';
import { STEP_MS } from '../loud.ts';
import type { HerVoice as Voice } from '../loud.ts';
import { Around } from './Around.tsx';
import { cssOf, over, softDisc, thin, washed } from './paint.ts';

export type LightState = 'rest' | 'listening' | 'thinking' | 'speaking' | 'away';
const STATES = ['rest', 'listening', 'thinking', 'speaking', 'away'] as const;

// one thing she holds: its string is its place in her light, its tint is its project's
export type Point = { id: string; string: 1 | 2 | 3 | 4 | 5; tint: 1 | 2 | 3 | 4 | 5; kind: Kind; melts?: true };   // melts: he kept it or let it go. One that travels away is simply not in the list any more

type Moves = { still: boolean; t: SharedValue<number>; turned: SharedValue<number>; arcs: SharedValue<number[]>; fast: SharedValue<number>; slow: SharedValue<number>; mix: SharedValue<number[]>; seat: SharedValue<number> };

const toward = (now: number, to: number, ms: number, dt: number) => { 'worklet'; return now + (to - now) * (1 - Math.exp((-3 * dt) / ms)); };

function useMoves(turns: readonly number[], state: SharedValue<number>, his: SharedValue<number>, voice: SharedValue<Voice>, seat: SharedValue<number>, still: boolean, holds: boolean): Moves {
  const t = useSharedValue(0), turned = useSharedValue(0), arcs = useSharedValue<number[]>(turns.map((_, i) => 130 * i)), fast = useSharedValue(0), slow = useSharedValue(0);
  const mix = useSharedValue<number[]>(STATES.map((_, i) => (i === state.value ? 1 : 0)));
  const piece = useSharedValue(''), since = useSharedValue(0);
  useFrameCallback((f) => {
    'worklet';
    const dt = Math.min(f.timeSincePreviousFrame ?? 16.7, 100), on = state.value;
    const m = mix.value.slice(), step = dt / (still ? STILL_MS : light.crossMs);
    for (let i = 0; i < m.length; i++) m[i] = i === on ? Math.min(1, m[i] + step) : Math.max(0, m[i] - step);
    mix.value = m;
    // everything that drifts lives in this time. It stands while home does not answer, and when the phone asks for less movement
    const lives = still ? 0 : 1 - m[4];
    t.value += (dt / 1000) * lives;
    if (holds) clock.value = t.value;
    // thinking turns her, one turn in 8 s; after it she goes on to where she stood. The arcs fall into one line for it, the short way round
    turned.value = on === 2 && !still ? turned.value + (45 * dt) / 1000 : toward(turned.value, 360 * Math.round(turned.value / 360), 900, dt);
    arcs.value = arcs.value.map((a, i) => {
      const free = a + ((360 * dt) / 1000 / turns[i]) * (1 + 3 * m[3]) * lives;
      if (on !== 2 || still) return free;
      const lead = arcs.value[0] + (45 * dt) / 1000, apart = ((((lead - a) % 360) + 540) % 360) - 180;
      return i === 0 ? lead : a + apart * (1 - Math.exp((-3 * dt) / 1200)) + (45 * dt) / 1000 * (1 - Math.min(1, Math.abs(apart) / 90));
    });
    const v = voice.value;
    if (v === null) piece.value = ''; else if (v.piece !== piece.value) { piece.value = v.piece; since.value = 0; } else since.value += dt;
    const loud = (ms: number) => (v && ms >= 0 ? v.loud[Math.floor(ms / STEP_MS)] ?? 0 : 0);
    const now = on === 1 ? his.value : on === 3 ? loud(since.value) : 0;
    const late = on === 1 ? his.value : on === 3 ? Math.max(light.floor, loud(since.value - light.slow.behind)) : 0;
    fast.value = toward(fast.value, now, now > fast.value ? light.fast.up : light.fast.down, dt);
    slow.value = toward(slow.value, late, late > slow.value ? light.slow.up : light.slow.down, dt);
  });
  return { still, t, turned, arcs, fast, slow, mix, seat };
}

const centred = (p: { at?: readonly [number, number] }, across: number, tall = across): ViewStyle => ({
  position: 'absolute', width: across, height: tall, left: light.stage / 2 + (p.at?.[0] ?? 0) - across / 2, top: light.stage / 2 + (p.at?.[1] ?? 0) - tall / 2 });

// pale: the same part in the colours she has while home does not answer; the two cross-fade
type Drawn = Part & { pale?: true };
// how much of a part is there at all: on the page or in the seat, in its own colours or in the pale ones
const there = (page: boolean, inSeat: boolean, pale: boolean | null, seat: number, away: number) => { 'worklet'; return (page ? 1 - seat : inSeat ? seat : 1) * (pale === null ? 1 : pale ? away : 1 - away); };

// what every part shares: its place, its size, how much of it shows
function usePart(p: Drawn, show: number, m: Moves) {
  const { still, t, fast, slow, mix, seat } = m, outer = p.follows === 'outer', swells = p.swells ?? 0, brightens = p.brightens ?? 0;
  const [dx, dy, s] = p.drift ?? [0, 0, 1], only = p.voice === true, page = p.page === true, inSeat = p.seat === true, pale = p.kind === 'box' ? null : p.pale === true, [low, every, from] = p.fades ?? [show, 1, 0];
  return useAnimatedStyle(() => {
    const l = outer ? slow.value : fast.value, a = (2 * Math.PI * t.value) / s, lean = still ? 0 : light.lean * 0.5 * mix.value[1] * (1 - seat.value);
    const shown = low + (show - low) * (0.5 + 0.5 * Math.cos(2 * Math.PI * (t.value / every + from)));
    return {
      opacity: Math.min(1, shown * (only ? mix.value[3] * l : 1 + brightens * l * mix.value[3])) * there(page, inSeat, pale, seat.value, mix.value[4]),
      transform: [{ translateX: dx * Math.sin(a) }, { translateY: dy * Math.cos(a * 0.9) + (outer ? 0 : lean) }, { scale: 1 + swells * l }],
    };
  });
}

function Disc({ p, mode, m }: { p: Drawn; mode: Mode; m: Moves }) {
  const style = usePart(p, p.show[mode], m), paint = p.paint[mode];
  const soft = useMemo(() => (p.soft && typeof paint === 'string' ? softDisc(p.across, p.soft, paint) : null), [p, paint]);
  const across = soft?.across ?? p.across, blend = mode === 'dark' ? p.adds && 'screen' : p.deepens && 'multiply';
  return <Animated.View style={[centred(p, across), { borderRadius: across / 2, ...(soft || typeof paint !== 'string' ? { backgroundImage: soft?.css ?? cssOf(paint) } : { backgroundColor: paint }) } as ViewStyle, blend ? ({ mixBlendMode: blend } as ViewStyle) : null, style]} />;
}

function Ring({ p, mode, m }: { p: Drawn; mode: Mode; m: Moves }) {
  const style = usePart(p, p.show[mode], m);
  return <Animated.View style={[centred(p, p.across), { borderRadius: p.across / 2, borderWidth: p.line, borderColor: p.paint[mode] as string }, style]} />;
}

// An arc of any length from two half rings, each behind a window that shows one half: turning the half ring in its window makes the arc
// longer. Nothing is drawn again while it grows.
function Arc({ p, mode, m, i }: { p: Drawn; mode: Mode; m: Moves; i: number }) {
  const { arcs, slow, fast, mix, seat } = m, show = p.show[mode], page = p.page === true, inSeat = p.seat === true, pale = p.pale === true, r = p.across / 2, line = p.line ?? 1, colour = p.paint[mode] as string, [least, most] = p.length ?? [0.25, 0.25], outer = p.follows === 'outer';
  const turn = useAnimatedStyle(() => ({ opacity: show * there(page, inSeat, pale, seat.value, mix.value[4]), transform: [{ rotate: `${arcs.value[i] ?? 0}deg` }] }));
  // a style is computed again only when a value it reads itself has moved: so each reads her loudness and hands it on
  const follower = outer ? slow : fast, part = (loud: number, speaks: number) => { 'worklet'; return least + (most - least) * loud * speaks; };
  const first = useAnimatedStyle(() => ({ transform: [{ rotate: `${-180 + 360 * Math.min(0.5, part(follower.value, mix.value[3]))}deg` }] }));
  const second = useAnimatedStyle(() => { const l = part(follower.value, mix.value[3]); return { opacity: l > 0.5 ? 1 : 0, transform: [{ rotate: `${-180 + 360 * Math.max(0, l - 0.5)}deg` }] }; });
  const end = useAnimatedStyle(() => ({ transform: [{ rotate: `${360 * part(follower.value, mix.value[3])}deg` }] }));
  // the half ring: the right half of a circle's line (the two sides that meet at the top right corner, turned by 45 degrees)
  const half = (style: object, left: number) => (
    <Animated.View style={[{ position: 'absolute', top: 0, left, width: p.across, height: p.across }, style]}>
      <View style={{ width: p.across, height: p.across, borderRadius: r, borderWidth: line, borderColor: clear, borderTopColor: colour, borderRightColor: colour, transform: [{ rotate: '45deg' }] }} />
    </Animated.View>
  );
  const cap = (style: object) => (
    <Animated.View style={[StyleSheet.absoluteFill, style]}><View style={{ position: 'absolute', left: r - line / 2, top: 0, width: line, height: line, borderRadius: line / 2, backgroundColor: colour }} /></Animated.View>
  );
  return (
    <Animated.View style={[centred(p, p.across), turn]}>
      <View style={{ position: 'absolute', left: r, top: 0, width: r, height: p.across, overflow: 'hidden' }}>{half(first, -r)}</View>
      <View style={{ position: 'absolute', left: 0, top: 0, width: r, height: p.across, overflow: 'hidden', transform: [{ scale: 1 }] }}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: p.across, height: p.across, transform: [{ rotate: '180deg' }] }}>
          <View style={{ position: 'absolute', left: r, top: 0, width: r, height: p.across, overflow: 'hidden' }}>{half(second, -r)}</View>
        </View>
      </View>
      {cap({})}
      {cap(end)}
    </Animated.View>
  );
}

// An uneven round shape. Its outline is four quarters of ovals; each quarter is a quarter circle pulled to size, and the colour inside is
// laid back over the whole, so it runs on from quarter to quarter. Changing the shape only pulls the quarters. A disc closes the middle.
const QUARTERS = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'] as const;
// Each quarter reaches a hair past its two straight edges, so no line shows where two of them meet.
const HAIR = 3;
function Quarter({ i, p, m, css }: { i: number; p: Part; m: Moves; css: string }) {
  const a = p.across, s = a + HAIR, from = p.touches ?? [50, 50, 50, 50], to = p.becomes ?? from, every = p.every ?? 12, t = m.t;
  const box = (now: number) => {
    'worklet';
    const k = (1 - Math.cos((2 * Math.PI * now) / every)) / 2, at = (n: number) => (a * (from[n] + (to[n] - from[n]) * k)) / 100;
    const top = at(0), right = at(1), bottom = at(2), left = at(3);
    const x0 = i === 0 || i === 3 ? 0 : i === 1 ? top : bottom, x1 = i === 0 ? top : i === 3 ? bottom : a;
    const y0 = i === 0 || i === 1 ? 0 : i === 2 ? right : left, y1 = i === 0 ? left : i === 1 ? right : a;
    const sx = (x1 - x0) / a, sy = (y1 - y0) / a;
    return { x: i === 0 || i === 3 ? x0 + (s * sx) / 2 : x1 - (s * sx) / 2, y: i < 2 ? y0 + (s * sy) / 2 : y1 - (s * sy) / 2, sx, sy };
  };
  const pulled = useAnimatedStyle(() => { const b = box(t.value); return { transform: [{ translateX: b.x - s / 2 }, { translateY: b.y - s / 2 }, { scaleX: b.sx }, { scaleY: b.sy }] }; });
  const back = useAnimatedStyle(() => { const b = box(t.value); return { transform: [{ translateX: (a / 2 - b.x) / b.sx + HAIR / 2 }, { translateY: (a / 2 - b.y) / b.sy + HAIR / 2 }, { scaleX: 1 / b.sx }, { scaleY: 1 / b.sy }] }; });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: s, height: s, overflow: 'hidden', [QUARTERS[i]]: a } as ViewStyle, pulled]}>
      <Animated.View style={[{ width: a, height: a, backgroundImage: css } as ViewStyle, back]} />
    </Animated.View>
  );
}
function Shape({ p, mode, m }: { p: Drawn; mode: Mode; m: Moves }) {
  const style = usePart(p, p.show[mode], m), css = cssOf(p.paint[mode]), a = p.across, d = 0.6 * a;
  return (
    <Animated.View style={[centred(p, a), style]}>
      <View style={{ position: 'absolute', left: (a - d) / 2, top: (a - d) / 2, width: d, height: d, borderRadius: d / 2, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: (d - a) / 2, top: (d - a) / 2, width: a, height: a, backgroundImage: css } as ViewStyle} />
      </View>
      {QUARTERS.map((_, i) => <Quarter key={i} i={i} p={p} m={m} css={css} />)}
    </Animated.View>
  );
}

function Box({ p, mode, m }: { p: Drawn; mode: Mode; m: Moves }) {
  const style = usePart(p, p.show[mode], m);
  return <Animated.View style={[centred(p, p.across, p.tall), { borderRadius: p.corners, backgroundColor: p.paint[mode] as string, borderWidth: p.rim ? 1 : 0, borderColor: p.rim?.[mode] }, style]} />;
}

// A panel of lamps. In each column the middle rows shine alike and so do the outer ones, so each such pair is one moving opacity.
function Lamps({ p, mode, m }: { p: Drawn; mode: Mode; m: Moves }) {
  const [columns, rows, apart] = p.grid ?? [1, 1, 0], colour = p.paint[mode] as string;
  const glow = useMemo(() => (p.halo && p.halo[1][mode] > 0 ? softDisc(p.across, p.halo[0], colour) : null), [p, mode, colour]);
  const lamp = (x: number, y: number) => {
    const at = { at: [(p.at?.[0] ?? 0) + (x - (columns - 1) / 2) * apart, (p.at?.[1] ?? 0) + (y - (rows - 1) / 2) * apart] as const };
    return (
      <Fragment key={y}>
        {glow ? <View style={[centred(at, glow.across), { backgroundImage: glow.css, opacity: p.halo![1][mode] } as ViewStyle]} /> : null}
        <View style={[centred(at, p.across), { borderRadius: p.across / 2, backgroundColor: colour }]} />
      </Fragment>
    );
  };
  return Array.from({ length: columns * Math.ceil(rows / 2) }, (_, i) => {
    const x = i % columns, y = Math.floor(i / columns), across = rows - 1 - y;
    return <Lit key={i} p={p} mode={mode} m={m} x={x} row={Math.ceil(rows / 2) - 1 - y}>{lamp(x, y)}{across === y ? null : lamp(x, across)}</Lit>;
  });
}
// x: which column; row: 0 for the middle rows, 1 for the next ones outward
function Lit({ p, mode, m, x, row, children }: { p: Drawn; mode: Mode; m: Moves; x: number; row: number; children: ReactNode }) {
  const { still, t, fast, slow, mix, seat } = m, [columns, rows] = p.grid ?? [1, 1], [low, high, every] = p.wave ?? [0, 1, 1], band = p.band ?? 1, show = p.show[mode];
  const page = p.page === true, inSeat = p.seat === true, pale = p.pale === true, side = Math.abs(x - (columns - 1) / 2), far = side + row, steps = (columns - 1) / 2 + Math.ceil(rows / 2);
  const style = useAnimatedStyle(() => {
    const [rest, listening, thinking, speaking, away] = mix.value, sum = rest + listening + thinking + speaking + away || 1, part = (2 * side) / columns;
    const wave = low + (high - low) * (0.5 + 0.5 * Math.cos(2 * Math.PI * (t.value / every - x / columns)));
    const loud = fast.value + (slow.value - fast.value) * part, lit = low + (1 - low) * Math.min(1, Math.max(0, loud * steps - far));       // the far lamps follow later
    // while she listens it is the other way round: a slow wave comes in from both sides, and his voice lights her from the edge inward
    const comes = low + (high - low) * (0.5 + 0.5 * Math.cos(2 * Math.PI * (t.value / 1.5 + far / steps))), hears = Math.max(still ? high : comes, low + (1 - low) * Math.min(1, Math.max(0, fast.value * steps - (steps - 1 - far))));
    const passes = still ? high : low + (1 - low) * Math.max(0, 1 - Math.abs(((t.value / band) % 1) * (columns + 1) - 1 - x));
    const way = page ? Math.min(1, 2 * seat.value) : inSeat ? Math.max(0, 2 * seat.value - 1) : seat.value;   // the page's lamps go out in the first half of the way into her seat, the seat's come on in the second: never two grids at once
    return { opacity: (show * there(page, inSeat, pale, way, away) * ((rest + away) * wave + listening * hears + speaking * lit + thinking * passes)) / sum };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

const DRAW = { disc: Disc, ring: Ring, arc: Arc, shape: Shape, box: Box, lamps: Lamps };

// The time her points drift in, so that who asks where one is gets the place where it is drawn.
const clock = makeMutable(0);
const placeOf = (h: Holds, i: number, t: number, loud: number): readonly [number, number] => {
  'worklet';
  const [x, y, louder = 0] = h.at[i], a = h.round ? (2 * Math.PI * t) / h.round : 0, k = 1 + louder * loud, d = h.drift ?? 0, b = (2 * Math.PI * t) / DRIFTS[i];
  return [(x * Math.cos(a) - y * Math.sin(a)) * k + d * Math.sin(b), (x * Math.sin(a) + y * Math.cos(a)) * k + d * Math.cos(b)];
};
// where a string has its place now: px from the centre of the stage, right and down
export const pointAt = (body: BodyId, string: Point['string']): readonly [number, number] => { 'worklet'; return placeOf(BODIES[body].holds, string - 1, clock.value, 0); };

const petalPath = ([top, right, bottom, left]: readonly number[]) => `M0 ${left}A${top} ${left} 0 0 1 ${top} 0A${100 - top} ${right} 0 0 1 100 ${right}A${100 - bottom} ${100 - right} 0 0 1 ${bottom} 100A${bottom} ${100 - left} 0 0 1 0 ${left}Z`;
const mid = (across: number, tall = across): ViewStyle => ({ position: 'absolute', left: -across / 2, top: -tall / 2, width: across, height: tall });

// 0 to 1 while a ready one calls, then 1
const callAt = (t: number, still: boolean) => { 'worklet'; const k = (t % CALL.every) / CALL.lasts; return still || k > 1 ? 1 : k; };

// one thing she holds. Its place, its breath and its call move; its shape is drawn once
function Held({ point, h, mode, m, c, tints }: { point: Point; h: Holds; mode: Mode; m: Moves; c: Colors; tints: readonly string[] }) {
  const { still, t, slow, mix } = m, d = h.kinds[point.kind], i = point.string - 1, colour = point.kind === 'yes' ? c.signal : tints[point.tint - 1], a = d.across;
  const near = 1 - (d.nearer ?? 0), show = d.show, [low, high, every] = d.breathes ?? [1, 1, 1], calls = point.kind === 'ready' ? h.calls : 'glow', bounces = calls === 'bounce';
  const halo = useMemo(() => (d.halo && d.halo[1][mode] > 0 ? softDisc(a, d.halo[0], colour) : null), [d, a, mode, colour]);
  const place = useAnimatedStyle(() => { const [x, y] = placeOf(h, i, t.value, slow.value); return { transform: [{ translateX: x * near }, { translateY: y * near }] }; });
  const breath = useAnimatedStyle(() => {
    const k = bounces ? callAt(t.value, still) : 1;
    return { opacity: show * (low + (high - low) * (0.5 + 0.5 * Math.cos((2 * Math.PI * t.value) / every))), transform: [{ scale: 1 + CALL.bounce * Math.sin(3 * Math.PI * k) * (1 - k) }] };
  });
  const ring = useAnimatedStyle(() => { const k = callAt(t.value, still); return { opacity: CALL.show * (1 - k) * (1 - mix.value[4]), transform: [{ scale: CALL.from + (CALL.to - CALL.from) * k }] }; });
  const tall = h.petal ? a * h.petal[0] : a, corners = h.corners ?? a / 2;
  return (
    <Animated.View style={[{ position: 'absolute', left: light.stage / 2, top: light.stage / 2 }, place]}>
      <Animated.View style={{ opacity: point.melts ? 0 : 1, transform: [{ scale: point.melts ? 0.4 : 1 }], transitionProperty: ['opacity', 'transform'], transitionDuration: light.meltMs }}>
      {calls === 'ring' ? <Animated.View style={[mid(CALL.across), { borderRadius: CALL.across / 2, borderWidth: 1, borderColor: colour }, ring]} /> : null}
      {d.line || h.gap ? <View style={[mid(a + 2 * (h.gap ?? 0)), { borderRadius: a, backgroundColor: c.page }]} /> : null}
      <Animated.View style={breath}>
        {halo ? <View style={[mid(halo.across), { backgroundImage: halo.css, opacity: d.halo![1][mode] } as ViewStyle]} /> : null}
        {d.band ? <View style={[mid(a + 2 * d.band[0]), { borderRadius: a, backgroundColor: thin(colour, d.band[1][mode]) }]} /> : null}
        {d.glint ? [0, 90].map((turn) => <View key={turn} style={[mid(d.glint!, 1), { backgroundImage: `linear-gradient(90deg, ${thin(colour, 0)}, ${colour}, ${thin(colour, 0)})`, transform: [{ rotate: `${turn}deg` }] } as ViewStyle]} />) : null}
        {h.petal ? <View style={[mid(a, tall), { transform: [{ rotate: `${Math.atan2(h.at[i][1], h.at[i][0])}rad` }] }]}><Svg width={a} height={tall} viewBox="0 0 100 100" preserveAspectRatio="none"><Path d={petalPath(h.petal.slice(1))} fill={colour} /></Svg></View>
          : <View style={[mid(a), { borderRadius: corners }, d.line ? { borderWidth: d.line, borderColor: colour } : { backgroundColor: colour }]} />}
        {h.heart ? <View style={[mid(h.heart[0]), { borderRadius: h.heart[0] / 2, backgroundColor: h.heart[1][mode] }]} /> : null}
      </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
// one is ready: her track closes to a full ring for a moment
function Closes({ track, mode, m }: { track: Track; mode: Mode; m: Moves }) {
  const { still, t, mix } = m, style = useAnimatedStyle(() => ({ opacity: Math.sin(Math.PI * callAt(t.value, still)) * (1 - mix.value[4]) }));
  return <Animated.View style={[centred({}, track.across), { borderRadius: track.across / 2, borderWidth: track.line, borderColor: track.paint[mode] }, style]} />;
}

type LightProps = { body: BodyId; mode: Mode; state: SharedValue<number>; his: SharedValue<number>; voice: SharedValue<Voice>; seat: SharedValue<number>; points?: readonly Point[]; still?: boolean; ear?: SharedValue<number> };
const NONE: readonly Point[] = [];
// state: which of the five (stateIndex); seat: 0 on a page, 1 in the seat of the bar; still: the phone asks for less movement; ear: this is she herself, and not a picture of her: what is round her in a talk is drawn
// with her (Around.tsx), and she gathers and opens more. It says how open her ear is, 0 to 1
export const Light = memo(function Light({ body, mode, state, his, voice, seat, points = NONE, still = false, ear }: LightProps) {
  const b: Body = BODIES[body], h = b.holds, theme = THEME_IDS.find((id) => DRESS[id].body === body)!, c = THEMES[theme].color[mode];
  const turns = useMemo(() => [...new Set(b.parts.flatMap((p) => (p.kind === 'arc' ? [p.turns ?? 24] : [])))], [b]);      // arcs that turn alike are one
  const m = useMoves(turns, state, his, voice, seat, still, points.length > 0), { t, turned, slow, mix } = m, calm = b.calm === true, herself = ear !== undefined, round = useMemo(() => (ear ? { ...m, ear } : null), [ear, m.still, m.t, m.fast, m.slow, m.mix, m.seat]);
  // her pale colours are only there while they are needed
  const [pale, setPale] = useState(false);
  useAnimatedReaction(() => state.value === 4 || mix.value[4] > 0, (now, before) => { if (now !== before) scheduleOnRN(setPale, now); }, []);
  const parts = useMemo(() => {
    const seen = b.parts.filter((p) => p.show[mode] > 0), sub = over(c.sub, c.page);
    return pale ? seen.flatMap((p): Drawn[] => (p.voice || p.kind === 'box' ? [p] : [p, { ...p, pale: true, paint: { dark: washed(p.paint.dark, sub), light: washed(p.paint.light, sub) } }])) : seen;
  }, [b, mode, c, pale]);
  const whole = useAnimatedStyle(() => {
    const [rest, listening, thinking, speaking, away] = mix.value, sum = rest + listening + thinking + speaking + away || 1;
    const breath = 1 + light.breath * (1 - Math.cos((2 * Math.PI * t.value) / light.breathS)) / 2;
    const page = herself ? 1 - Math.min(1, Math.max(0, seat.value)) : 0;
    const scale = (rest * breath + listening * (0.92 + (light.gathers - 0.92) * page + 0.05 * slow.value) + thinking * 0.86 + speaking * ((calm ? breath : 1 + 0.18 * slow.value) + (light.opens - 1) * page) + away) / sum;
    return {
      opacity: (rest + listening + speaking + thinking * 0.8 + away * 0.55) / sum,
      transform: [{ translateY: still ? 0 : light.lean * listening * (1 - seat.value) }, { scale }],
    };
  });
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value}deg` }] }));
  const held = useAnimatedStyle(() => ({ opacity: 1 - seat.value }));
  return (
    <View pointerEvents="none" style={{ width: light.stage, height: light.stage }}>
    {round ? <Around id={theme} mode={mode} m={round} /> : null}
    <Animated.View style={[StyleSheet.absoluteFill, whole]}>
      <Animated.View style={[StyleSheet.absoluteFill, b.upright ? null : turn]}>
        {parts.map((p: Drawn) => { const Draw = DRAW[p.kind ?? 'disc']; return <Draw key={`${body} ${p.id}${p.pale ? ' pale' : ''}`} p={p} mode={mode} m={m} i={turns.indexOf(p.turns ?? 24)} />; })}
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, held]}>
        {h.empty ? h.at.map(([x, y], i) => (points.some((p) => p.string === i + 1) ? null : <View key={i} style={[centred({ at: [x, y] }, h.kinds.waiting.across), { borderRadius: h.corners, borderWidth: 1, borderColor: h.empty![mode] }]} />)) : null}
        {typeof h.calls === 'object' && points.some((p) => p.kind === 'ready') ? <Closes track={h.calls} mode={mode} m={m} /> : null}
        {points.map((p) => <Held key={`${body} ${p.id}`} point={p} h={h} mode={mode} m={m} c={c} tints={DRESS[theme].points[mode]} />)}
      </Animated.View>
    </Animated.View>
    </View>
  );
});
export const stateIndex = (s: LightState) => STATES.indexOf(s);
