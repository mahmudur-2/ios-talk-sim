// A press from outside (phone.ts) against a fake native side: take() gives true once, a press while the app runs goes to the
// listener once, and no press acts twice.
//   node --test src/outside/phone.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePhoneOutside } from './phone.ts';
import type { Native, NativeEvents } from './phone.ts';

// the fake native side, as PhoneOutsideModule.swift: one mark; a press sets it and tells JavaScript
function fakeNative() {
  let mark = false;
  const on: Partial<NativeEvents> = {};
  const native: Native = {
    take() { const was = mark; mark = false; return was; },
    addListener(name, listener) { on[name] = listener; return { remove() { delete on[name]; } }; },
  };
  const outside = makePhoneOutside(native);
  return { outside, press: () => { mark = true; on.press?.(); }, blind: (e: { locked?: boolean }) => on.blind?.(e) };
}

test('the press that leaves the phone locked acts in its moment and says whether it was locked; before the app listens it is nobody\'s, and it leaves no mark', () => {
  const f = fakeNative(), got: unknown[] = [];
  f.blind({ locked: false });
  f.outside.listen((by) => { got.push(by); });
  f.blind({ locked: false }); f.blind({}); f.press();
  assert.deepEqual(got, [{ locked: false, sure: true }, { locked: true, sure: true }, undefined]);
  assert.equal(f.outside.take(), false);
});

test('T14 take: false when no press came', () => {
  const f = fakeNative();
  assert.equal(f.outside.take(), false);
});

test('T14 take: true once for a press that came before the app was ready', () => {
  const f = fakeNative();
  f.press();
  assert.equal(f.outside.take(), true);
  assert.equal(f.outside.take(), false);
});

test('T14 take: two presses before the app was ready act once', () => {
  const f = fakeNative();
  f.press();
  f.press();
  assert.equal(f.outside.take(), true);
  assert.equal(f.outside.take(), false);
});

test('T14 listen: a press while the app runs goes to the listener once and leaves no mark for take()', () => {
  const f = fakeNative();
  let calls = 0;
  f.outside.listen(() => { calls++; });
  f.press();
  assert.equal(calls, 1);
  assert.equal(f.outside.take(), false);
  f.press();
  assert.equal(calls, 2, 'a second press acts again');
});

test('T14 listen: a press kept from before the app was ready is not given again by a later press', () => {
  const f = fakeNative();
  f.press();
  let calls = 0;
  f.outside.listen(() => { calls++; });
  assert.equal(calls, 0, 'listen does not call for a kept press: take() gives it');
  assert.equal(f.outside.take(), true);
  f.press();
  assert.equal(calls, 1);
  assert.equal(f.outside.take(), false);
});

test('T14 listen: the function given back removes the listener; a press then stays for take()', () => {
  const f = fakeNative();
  let calls = 0;
  const off = f.outside.listen(() => { calls++; });
  off();
  f.press();
  assert.equal(calls, 0);
  assert.equal(f.outside.take(), true);
});

test('T14 listen: one listener; removing an old one leaves the newer one', () => {
  const f = fakeNative();
  const got: string[] = [];
  const offA = f.outside.listen(() => got.push('a'));
  f.outside.listen(() => got.push('b'));
  offA();
  f.press();
  assert.deepEqual(got, ['b']);
});
