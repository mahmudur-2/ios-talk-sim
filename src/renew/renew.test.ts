// When the app asks her server for a newer program of its screens, and what he reads of it (renew.ts). The native part is made up here; its own tests run on a Mac (modules/renew/test).
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Door } from '../shell/shell.ts';
import { AGAIN_MS, EVERY_MS, FIRST_MS, makeRenew, SHOWN_MS } from './renew.ts';
import type { Facts } from './renew.ts';

const DOOR: Door = { address: 'https://her.door/', clientId: 'one', clientSecret: 'two' };

function phone(is: Partial<Facts> = {}) {
  let now = 0, waits: { at: number; f: () => void }[] = [];
  const facts: Facts = { on: true, fits: 'n', ...is }, did: string[] = [], keys: Record<string, string>[] = [];
  const native = { facts: () => ({ ...facts }), well: () => { did.push('well'); }, turn: (on: boolean) => { facts.on = on; }, look: async (door: string, k: Record<string, string>) => { did.push(`look ${door}`); keys.push(k); facts.next = 'b'; return 'took'; } };
  const o = { door: DOOR as Door | null, talks: false };
  const clock = (ms: number, f: () => void) => { const w = { at: now + ms, f }; waits.push(w); return () => { waits = waits.filter((x) => x !== w); }; };
  const goes = async (ms: number) => { const to = now + ms; for (;;) { const w = waits.filter((x) => x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!w) break; waits = waits.filter((x) => x !== w); now = w.at; w.f(); await new Promise((r) => setImmediate(r)); } now = to; };
  return { r: makeRenew(native, { door: () => o.door, talks: () => o.talks, clock }), facts, did, keys, goes, o };
}

test('it stands once its first screen has been on the glass for two seconds, and then it asks her server, by her two keys', async () => {
  const p = phone(); let told = 0; p.r.watch(() => { told++; });
  p.r.front(true); await p.goes(SHOWN_MS - 1); assert.deepEqual(p.did, []);
  await p.goes(1); assert.deepEqual(p.did, ['well']);
  await p.goes(FIRST_MS - SHOWN_MS); assert.deepEqual(p.did, ['well', 'look https://her.door']);
  assert.deepEqual(p.keys, [{ 'CF-Access-Client-Id': 'one', 'CF-Access-Client-Secret': 'two' }]);
  assert.equal(p.r.facts()?.next, 'b'); assert.ok(told >= 2, 'the page hears of it');
  await p.goes(EVERY_MS); assert.equal(p.did.length, 3, 'and once every half an hour');
});

test('he sees its first screen and leaves at once, into a talk with the phone locked, say: it stands, and nothing is asked for while he is away', async () => {
  const p = phone(); p.r.front(false); assert.deepEqual(p.did, [], 'before its first screen nothing stands');
  p.r.front(true); await p.goes(SHOWN_MS - 1); p.r.front(false); await p.goes(EVERY_MS * 3); assert.deepEqual(p.did, ['well']);
  p.r.front(true); await p.goes(FIRST_MS); assert.deepEqual(p.did, ['well', 'look https://her.door']);
});

test('while a talk is open nothing of it runs beside her voice, and the same while there is no door', async () => {
  const p = phone(); p.o.talks = true; p.r.front(true); await p.goes(FIRST_MS + 5 * AGAIN_MS); assert.deepEqual(p.did, ['well']);
  p.o.talks = false; await p.goes(AGAIN_MS); assert.equal(p.did.length, 2);
  const q = phone(); q.o.door = null; q.r.front(true); await q.goes(FIRST_MS + AGAIN_MS); assert.deepEqual(q.did, ['well']);
});

test('his switch: off, and nothing is asked for; on again, and it asks soon', async () => {
  const p = phone({ on: false }); p.r.front(true); await p.goes(EVERY_MS * 2); assert.deepEqual(p.did, ['well']);
  p.r.turn(true); await p.goes(FIRST_MS); assert.deepEqual(p.did, ['well', 'look https://her.door']);
  p.r.turn(false); assert.equal(p.r.facts()?.on, false); await p.goes(EVERY_MS * 2); assert.equal(p.did.length, 2);
});

test('a build without the native part says nothing and asks nothing', async () => {
  const r = makeRenew(null, { door: () => DOOR, talks: () => false }); r.front(true); r.turn(true); assert.equal(r.facts(), null);
});
