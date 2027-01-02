// Her reminders, rung by the phone itself (later.ts), with a made-up iPhone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNeed } from '../talk/needs.ts';
import type { NeedToHer, Ring } from '../talk/needs.ts';
import { makeLater } from './later.ts';

const r = (id: string, at: number): Ring => ({ id, at, title: 'Her', body: `made-up ${id}` }), rest = () => new Promise((ok) => setTimeout(ok, 5));
function phone(may = true) {
  const set = new Map<string, number>(), said: NeedToHer[] = [], waits: { ms: number; f: () => void }[] = []; let asked = 0;
  const native = { later: async (id: string, _t: string, _b: string, at: number) => { asked++; if (!may) return false; set.set(id, at); return true; }, never: (ids: string[]) => { ids.forEach((id) => set.delete(id)); }, waiting: async () => [...set.keys()] };
  const clock = (ms: number, f: () => void) => { const w = { ms, f }; waits.push(w); return () => { const i = waits.indexOf(w); if (i >= 0) waits.splice(i, 1); }; };
  return { set, said, waits, asked: () => asked, later: makeLater(native, (j) => said.push(j), clock, () => 0) };
}

test('each one that is ahead gets a notice of the phone; what was moved gets its new hour, what is gone is taken away, and she hears which ones ring', async () => {
  const p = phone(); p.later.has([r('a', 10), r('b', 20)]); await rest();
  assert.deepEqual([...p.set], [['a', 10], ['b', 20]]);
  p.later.has([r('b', 30)]); await rest();
  assert.deepEqual([...p.set], [['b', 30]]); assert.deepEqual(p.said, [{ type: 'reminders', rings: ['a', 'b'] }, { type: 'reminders', rings: ['b'] }]);
});

test('in a talk nothing is set, for the iPhone’s question would lie over it; after it the newest list is', async () => {
  const p = phone(); p.later.talks(true); p.later.has([r('a', 10)]); p.later.has([r('a', 11), r('c', 12)]); await rest();
  assert.equal(p.asked(), 0); p.later.talks(false); await rest();
  assert.deepEqual([...p.set], [['a', 11], ['c', 12]]); assert.deepEqual(p.said, [{ type: 'reminders', rings: ['a', 'c'] }]);
});

test('a reminder whose minute comes in a talk is hers to say: its notice goes a minute before; those still ahead are set again after the talk', async () => {
  const p = phone(), soon = r('a', 5 * 60_000), far = r('b', 24 * 3_600_000); p.later.has([soon, far]); await rest();
  p.later.talks(true); assert.deepEqual(p.waits.map((w) => w.ms), [4 * 60_000], 'only what can come due in a talk');
  p.waits[0].f(); assert.deepEqual([...p.set.keys()], ['b']);
  p.later.has([far]); p.later.talks(false); await rest(); assert.deepEqual([...p.set.keys()], ['b']); assert.equal(p.waits.length, 0);
  assert.deepEqual(p.said.at(-1), { type: 'reminders', rings: ['b'] });
});

test('he does not let the app give notices: she hears that none rings here', async () => {
  const p = phone(false); p.later.has([r('a', 10)]); await rest(); assert.deepEqual(p.said, [{ type: 'reminders', rings: [] }]);
});

test('her line: a broken one is left out, and never the others; thirty at most', () => {
  assert.deepEqual(parseNeed(JSON.stringify({ type: 'reminders', all: [r('a', 1), { id: 'b' }, null, r('c', 2)] })), { type: 'reminders', all: [r('a', 1), r('c', 2)] });
  assert.equal(parseNeed(JSON.stringify({ type: 'reminders', all: 'x' })), null);
  const many = parseNeed(JSON.stringify({ type: 'reminders', all: Array.from({ length: 40 }, (_, i) => r(`r${i}`, i + 1)) })); assert.equal(many?.type === 'reminders' && many.all.length, 30);
});
