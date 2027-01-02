// node --test src/sound/hark.test.ts
// The ear for her name: his choice, kept; offered only where both sides can; and what it says when it rests. The names in here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHark, saysName } from './hark.ts';
import type { HarkNative } from './hark.ts';

const settle = () => new Promise((ok) => { setTimeout(ok, 0); });
function rig(o: { can?: boolean; kept?: boolean; answer?: string } = {}) {
  const on = new Map<string, (e: object) => void>(), asked: boolean[] = [], kept = { on: o.kept ?? false };
  const native: HarkNative = { harkCan: () => o.can ?? true, hark: async (x) => { asked.push(x); return x ? o.answer ?? 'ok' : 'off'; }, addListener: (n, f) => { on.set(n, f); return { remove() {} }; } };
  const hark = makeHark(native, { read: () => kept.on, write: (x) => { kept.on = x; } });
  return { hark, asked, kept, says: (n: string, e: object = {}) => on.get(n)!(e) };
}

test('without the files, or in an older build, there is no such ear', () => {
  assert.equal(rig({ can: false }).hark, undefined);
  assert.equal(makeHark(null, { read: () => true, write: () => {} }), undefined);
  assert.equal(makeHark({ addListener: () => ({ remove() {} }) }, { read: () => true, write: () => {} }), undefined);
});

test('it hears only where her server knows what such a talk is, and only when he switched it on', async () => {
  const r = rig();
  assert.equal(r.hark!.now(), null);
  r.hark!.offered(true); await settle();
  assert.deepEqual([r.hark!.now(), r.asked], [{ on: false, rests: null }, []], 'he never switched it on');
  r.hark!.turn(true); await settle(); r.says('harks', { rests: null });
  assert.deepEqual([r.hark!.now(), r.asked, r.kept.on], [{ on: true, rests: null }, [true], true]);
  r.hark!.offered(false); await settle();
  assert.deepEqual([r.hark!.now(), r.asked.at(-1), r.kept.on], [null, false, true], 'her older server: it stops, and his choice stays');
});

test('his choice is there again when the app starts anew, and a call gives whether the phone was locked', async () => {
  const r = rig({ kept: true }), calls: object[] = []; let opened = 0;
  r.hark!.calls((by) => calls.push(by), () => { opened++; });
  r.says('called', { locked: true });
  r.hark!.offered(true); await settle();
  r.says('called', { locked: true, front: false }); r.says('called', { locked: false, front: true }); r.says('unlocked');
  assert.deepEqual([r.asked, calls, opened], [[true], [{ locked: true }, { locked: false }], 1]);
  r.hark!.turn(false); r.says('called', { locked: true });
  assert.equal(calls.length, 2, 'switched off: what still comes is no call');
});

test('it says why it rests, and a microphone that he refused is no ear that hears', async () => {
  const r = rig({ kept: true }); r.hark!.offered(true);
  assert.equal(r.hark!.now()!.rests, 'begins');
  for (const why of ['battery', 'away', 'touch', 'talk']) { r.says('harks', { rests: why }); assert.equal(r.hark!.now()!.rests, why); }
  const no = rig({ kept: true, answer: 'microphone' }); no.hark!.offered(true); await settle();
  assert.deepEqual(no.hark!.now(), { on: true, rests: 'microphone' });
});

test('her name as an ear writes it down', () => {
  for (const s of ['Hey Mira, what is next?', 'Hey, Meera.', 'Mirra?', 'hey Myra can you', 'Okay hey Mirah', 'Hey Maria, what is next?', 'Yomira, what is next?', 'Heymira.', 'Hey Milo, what is next?', 'Hi, Vera. What is next?', 'Hey Nero']) assert.equal(saysName(s, 'Mira'), true, s);      // the last three: right behind "Hey" less is enough
  for (const s of ['', 'Hey there.', 'So I told him about it, Mira', 'Hey, we are here', 'Hey, my friend', 'Hey mister', 'Hey Bob', 'Hey here it is', 'My hero', 'Admire it', 'Home are you?']) assert.equal(saysName(s, 'Mira'), false, s);
});
