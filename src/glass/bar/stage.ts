// For the tests of the bar: Bar.tsx itself on a small React, under React Native's own press code (Pressability.js, the file an iPhone runs), on two threads as
// an iPhone has them. What the app's thread writes, or runs, on the thread that draws waits in line there until that thread takes it up; what the app's thread
// reads is what stands there then. With stand-ins only for what needs a phone.
/// <reference types="node" />
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import ts from 'typescript';

type Any = any;
const need = createRequire(import.meta.url), one = (d: object) => ({ __esModule: true, default: d });
export type Press = { configure: (c: object) => void; reset: () => void; getEventHandlers: () => { onResponderGrant: (e: object) => void; onResponderMove: (e: object) => void; onResponderRelease: (e: object) => void; onResponderTerminate: (e: object) => void } };
export const Pressability = (() => {
  const file = need.resolve('react-native/Libraries/Pressability/Pressability.js'), m = { exports: {} as { default: new (c: object) => Press } };
  const stands: [RegExp, unknown][] = [[/SoundManager/, one({ playTouchSound() {} })], [/UIManager/, one({ measure() {} })], [/Platform$/, one({ OS: 'ios', isTV: false })], [/HoverState/, { isHoverEnabled: () => false }], [/PerformanceEventEmitter/, one({ emitEvent() {} })],
    [/FeatureFlags/, new Proxy({}, { get: () => () => false })], [/Rect$/, { normalizeRect: (x: unknown) => x }], [/^invariant$/, (ok: unknown, t: string) => { if (!ok) throw new Error(t); }]];
  const { code } = need('@babel/core').transformFileSync(file, { presets: [need.resolve('@react-native/babel-preset')], babelrc: false, configFile: false });
  new Function('require', 'module', 'exports', '__DEV__', code)((id: string) => stands.find(([like]) => like.test(id))?.[1] ?? need(id.startsWith('.') ? path.join(path.dirname(file), id) : id), m, m.exports, false);
  return m.exports.default;
})();
// a finger in the middle of an area, `up` px over the spot where it came
export const finger = (timestamp = Date.now(), up = 0) => ({ persist() {}, currentTarget: { measure: (f: (...n: number[]) => void) => f(0, 0, 60, 60, 160, 760) }, nativeEvent: { pageX: 190, pageY: 790 - up, timestamp, touches: [{ pageX: 190, pageY: 790 - up }], changedTouches: [{ pageX: 190, pageY: 790 - up }] } });

// the loop's numbers by name, in the order in which Bar.tsx makes them (the given bar's own order)
const NAMES = 'x0 x1 x2 v0 v1 v2 target follow swell swellV swellTarget pull pullV pscale pscaleV pscaleTarget joined shown shownV shownTarget chosenIdx chosen chosenV leadW leadH neck01 neck12 neckP mode'.split(' ');
export function stage(props: () => object, file = 'src/glass/bar/Bar.tsx') {
  const ui: (() => void)[] = [], rn: (() => void)[] = [], shared: { value: Any }[] = [], pans: Record<string, (...a: Any[]) => void>[] = [], presses = new Map<string, { p: Press; seen: boolean }>();
  let there = false, loop: ((i: object) => void) | null = null, runs = false, slots: Any[] = [], i = 0, tree: Any = null;
  const draws = <T,>(f: () => T): T => { const was = there; there = true; try { return f(); } finally { there = was; } };
  const own = (v: unknown) => { let now = v; const o = { get value() { return now; }, set value(n) { if (there) now = n; else ui.push(() => { now = n; }); } }; return o; };
  const slot = (make: () => Any) => { if (!(i in slots)) slots[i] = make(); return slots[i++]; }, same = (a?: Any[], b?: Any[]) => !!a && !!b && a.length === b.length && a.every((v, k) => Object.is(v, b[k]));
  const memo = (f: () => Any, d: Any[]) => { const s = slot(() => ({})); if (!same(s.d, d)) { s.v = f(); s.d = d; } return s.v; };
  const react = {
    useRef: (v: Any) => slot(() => ({ current: v })), useMemo: memo, useCallback: (f: Any, d: Any[]) => memo(() => f, d),
    useEffect: (f: Any, d?: Any[]) => { const s = slot(() => ({ effect: true })); s.run = !d || !same(s.d, d); s.f = f; s.d = d; },
  };
  const box = (n: string) => Object.assign(() => null, { displayName: n }), Pressable = box('Pressable');
  const reanimated = {
    __esModule: true, default: { View: box('AView'), Text: box('AText') }, withTiming: (v: Any) => v, withSpring: (v: Any) => v, withSequence: (...v: Any[]) => v.at(-1), useAnimatedStyle: (f: Any) => slot(() => ({ f })),
    runOnUI: (f: Any) => (...a: Any[]) => { ui.push(() => f(...a)); }, runOnJS: (f: Any) => (...a: Any[]) => { rn.push(() => f(...a)); },
    useSharedValue: (v: Any) => slot(() => { const o = own(v); shared.push(o); return o; }),
    useFrameCallback: (f: Any) => { loop = f; return slot(() => ({ setActive: (on: boolean) => { ui.push(() => { runs = on; }); } })); },
  };
  const gesture = { GestureDetector: box('Detector'), Gesture: { Pan: () => { const h: Any = {}; pans[0] = h; const o: Any = new Proxy({}, { get: (_, k) => (f: Any) => { if (typeof f === 'function') h[k] = f; return o; } }); return o; } } };
  const native = { View: box('View'), Text: box('Text'), Pressable, StyleSheet: { create: (x: Any) => x, absoluteFill: {} } };
  const el = (type: Any, p: Any, key?: Any) => ({ type, props: p ?? {}, key }), cache = new Map<string, { exports: Any }>();
  const load = (f: string): Any => {
    if (cache.has(f)) return cache.get(f)!.exports;
    const m = { exports: {} as Any }; cache.set(f, m);
    const js = ts.transpileModule(fs.readFileSync(f, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }, fileName: f }).outputText;
    const given: Record<string, unknown> = { react, 'react/jsx-runtime': { jsx: el, jsxs: el, Fragment: box('Fragment') }, 'react-native': native, 'react-native-reanimated': reanimated, 'react-native-gesture-handler': gesture, './signs.tsx': new Proxy({}, { get: (_, k) => box(String(k)) }) };
    new Function('module', 'exports', 'require', js)(m, m.exports, (n: string) => given[n] ?? (n.startsWith('.') ? load(path.resolve(path.dirname(f), n)) : need(n)));
    return m.exports;
  };
  const Bar = load(path.resolve(file)).Bar;
  const all = (n: Any, out: Any[] = []): Any[] => { if (Array.isArray(n)) n.forEach((x) => all(x, out)); else if (n && typeof n === 'object' && n.props) { out.push(n); all(n.props.children, out); } return out; };
  const draw = () => {
    i = 0; tree = Bar(props());
    for (const p of presses.values()) p.seen = false;
    for (const { props: p } of all(tree).filter((x) => x.type === Pressable)) {         // as Pressable.js and usePressability.js do: one rule for as long as the area stands, and none of its ends is told once it is gone
      const config = { onPress: p.onPress, onPressIn: p.onPressIn, onPressOut: p.onPressOut, onLongPress: p.onLongPress, delayLongPress: p.delayLongPress }, has = presses.get(p.testID);
      if (has) { has.p.configure(config); has.seen = true; } else presses.set(p.testID, { p: new Pressability(config), seen: true });
    }
    for (const [id, p] of presses) if (!p.seen) { p.p.reset(); presses.delete(id); }
    for (const s of slots) if (s?.effect && s.run) { s.run = false; s.f(); }
  };
  const takes = () => { while (ui.length || rn.length) { draws(() => { for (const f of ui.splice(0)) f(); }); for (const f of rn.splice(0)) f(); } };      // the drawing thread takes up what waits, and tells the app what it asked for
  const frame = (dt = 1000 / 120) => { takes(); if (runs && loop) draws(() => loop!({ timeSincePreviousFrame: dt })); takes(); };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  draw(); takes();
  return {
    draw, takes, frame, wait, now: (name: string) => shared[NAMES.indexOf(name)]!.value, sleeps: () => { takes(); return !runs; },
    there: (id: string) => presses.has(id), press: (id: string) => { const p = presses.get(id); if (!p) throw new Error(`nothing to touch: ${id}`); return p.p.getEventHandlers(); },
    pan: (name: string, ...a: Any[]) => draws(() => pans[0]![name]?.(...a)),
    runs: (ms: number, each?: () => void) => { for (let t = 0; t < ms; t += 1000 / 120) { frame(); each?.(); } },
    // what the drop shows once everything stands: how wide it is, and whether a neck ties it to her seat
    rest() { takes(); for (let k = 0; k < 120 * 8 && runs; k++) frame(); return { wide: +shared[NAMES.indexOf('leadW')]!.value.toFixed(1), neck: shared[NAMES.indexOf('neckP')]!.value !== null, x: +shared[NAMES.indexOf('x0')]!.value.toFixed(1), seat: +shared[NAMES.indexOf('pscale')]!.value.toFixed(2), sleeps: !runs }; },
  };
}
