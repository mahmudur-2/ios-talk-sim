// The bar's touch rule (finger.ts) under React Native's own press code, the file an iPhone runs, with stand-ins only for what needs a phone. The
// settings change under the finger as the bar changes them: a talk that opens takes the hold away from her seat.
//   node --test src/glass/bar/finger.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { bar } from '../../look/measures.ts';
import { makeFinger } from './finger.ts';
import type { Acts } from './finger.ts';

type Rule = { configure: (c: object) => void; getEventHandlers: () => { onResponderGrant: (e: object) => void; onResponderRelease: (e: object) => void } };
const Pressability = (() => {
  const need = createRequire(import.meta.url), file = need.resolve('react-native/Libraries/Pressability/Pressability.js'), m = { exports: {} as { default: new (c: object) => Rule } }, one = (d: object) => ({ __esModule: true, default: d });
  const stands: [RegExp, unknown][] = [[/SoundManager/, one({ playTouchSound() {} })], [/UIManager/, one({ measure() {} })], [/Platform$/, one({ OS: 'ios', isTV: false })], [/HoverState/, { isHoverEnabled: () => false }], [/PerformanceEventEmitter/, one({ emitEvent() {} })],
    [/FeatureFlags/, new Proxy({}, { get: () => () => false })], [/Rect$/, { normalizeRect: (x: unknown) => x }], [/^invariant$/, (ok: unknown, t: string) => { if (!ok) throw new Error(t); }]];
  const { code } = need('@babel/core').transformFileSync(file, { presets: [need.resolve('@react-native/babel-preset')], babelrc: false, configFile: false });
  new Function('require', 'module', 'exports', '__DEV__', code)((id: string) => stands.find(([like]) => like.test(id))?.[1] ?? need(id.startsWith('.') ? path.join(path.dirname(file), id) : id), m, m.exports, false);
  return m.exports.default;
})();
const event = () => ({ persist() {}, currentTarget: { measure: (f: (...n: number[]) => void) => f(0, 0, 60, 60, 160, 760) }, nativeEvent: { pageX: 190, pageY: 790, timestamp: Date.now(), touches: [{ pageX: 190, pageY: 790 }], changedTouches: [{ pageX: 190, pageY: 790 }] } });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// one area of the bar, as Bar.tsx gives it to Pressable; acts is read anew after each thing he does, as a render does
function area(finger: ReturnType<typeof makeFinger>, acts: () => Acts) {
  const settings = () => ({ delayLongPress: bar.holdMs, delayPressIn: 0, ...finger.on(acts()) }), p = new Pressability(settings()), h = p.getEventHandlers();
  return { draws: () => p.configure(settings()), touch: async (ms: number, meanwhile?: () => void) => { h.onResponderGrant(event()); await wait(ms); meanwhile?.(); h.onResponderRelease(event()); await wait(0); } };
}

test('a hold on her seat opens the talk, or brings its signs back, and the finger that leaves does nothing more; the next touch counts', async () => {
  const did: string[] = [], finger = makeFinger();
  let talk = false;
  const seat: ReturnType<typeof area> = area(finger, () => ({ does: () => did.push(talk ? 'the four names' : 'Home, or the pen'), holds: talk ? undefined : () => { did.push('hold'); talk = true; seat.draws(); } }));
  await seat.touch(bar.holdMs + 60);
  assert.deepEqual(did, ['hold']);
  await seat.touch(40);
  assert.deepEqual(did, ['hold', 'the four names']);
  talk = false; seat.draws();                                               // the names are back while the talk goes on: a hold brings the signs
  await seat.touch(bar.holdMs + 60);
  await seat.touch(40);
  assert.deepEqual(did.slice(2), ['hold', 'the four names']);
});

test('the sign that lies under the finger when a hold ends is not touched by it (a browser would); a drag chooses nothing, and holds nothing', () => {
  const did: string[] = [], finger = makeFinger(), seat = finger.on({ does: () => did.push('seat'), holds: () => did.push('hold') }), pen = finger.on({ does: () => did.push('pen') });
  seat.onPressIn(); seat.onLongPress?.(); pen.onPress();
  assert.deepEqual(did, ['hold']);
  pen.onPressIn(); pen.onPress();
  assert.deepEqual(did, ['hold', 'pen']);
  finger.begins(); seat.onPressIn(); finger.drags(); seat.onLongPress?.(); seat.onPress();
  finger.begins(); seat.onPressIn(); seat.onPress();
  assert.deepEqual(did, ['hold', 'pen', 'seat']);
});

test('every area of the bar takes its press from that rule', () => {
  const src = fs.readFileSync('src/glass/bar/Bar.tsx', 'utf8');
  assert.match(src, /delayLongPress=\{bar\.holdMs\}[\s\S]{0,260}\{\.\.\.finger\.on\(\{ does, holds, onPressIn \}\)\} \/>/);
  assert.equal(src.match(/<Pressable /g)?.length, 1);
  assert.doesNotMatch(src, /onPress=|onLongPress=/);
});
