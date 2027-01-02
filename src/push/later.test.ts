// Her reminders, rung by the phone itself (later.ts), with a made-up iPhone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { parseNeed } from '../talk/needs.ts';
import type { NeedToHer, Ring } from '../talk/needs.ts';
import { makeLater } from './later.ts';

const r = (id: string, at: number): Ring => ({ id, at, title: 'Her', body: `made-up ${id}` }), rest = () => new Promise((ok) => setTimeout(ok, 5));
// says: what he answers when the iPhone asks him; may: he has answered with a yes already; sees: where the iPhone may show a notice at all
function phone({ says = true, may = true, sees = true } = {}) {
  const set = new Map<string, number>(), shown: string[] = [], said: NeedToHer[] = [], waits: { ms: number; f: () => void }[] = []; let asked = 0, now = 0;
  const native = { later: async (id: string, _t: string, _b: string, at: number) => { if (at <= now) return shown.includes(id); if (!may) { asked++; may = says; } if (!may) return false; set.set(id, at); return true; }, never: (ids: string[]) => { ids.forEach((id) => set.delete(id)); }, own: async () => ({ device: 'd1', may, waiting: [...set.keys()], shown: sees ? [...shown] : [] }) };
  const clock = (ms: number, f: () => void) => { const w = { ms, f }; waits.push(w); return () => { const i = waits.indexOf(w); if (i >= 0) waits.splice(i, 1); }; };
  return { set, shown, said, waits, asked: () => asked, goes: (to: number) => { now = to; for (const [id, at] of set) if (at <= to) { set.delete(id); shown.push(id); } }, later: makeLater(native, (j) => said.push(j), clock, () => now) };
}
const MIN = 60_000;
const says = (rings: string[], shown: string[] = []): NeedToHer => ({ type: 'reminders', device: 'd1', shown, rings });

test('each one that is ahead gets a notice of the phone; what was moved gets its new hour, what is gone is taken away, and she hears which ones ring', async () => {
  const p = phone(); p.later.has([r('a', 10), r('b', 20)]); await rest();
  assert.deepEqual([...p.set], [['a', 10], ['b', 20]]);
  p.later.has([r('b', 30)]); await rest();
  assert.deepEqual([...p.set], [['b', 30]]); assert.deepEqual(p.said, [says(['a', 'b']), says(['b'])]);
});

test('what it has shown him stands in each answer, and so does the device it was: she does not tell him a second time', async () => {
  const p = phone(); p.later.has([r('a', 10)]); await rest(); p.goes(10);      // it rang, and he opens the app
  p.later.has([r('a', 10), r('b', 20)]); await rest(); assert.deepEqual(p.said, [says(['a']), says(['a', 'b'], ['a'])]);
  p.later.talks(true, true); p.later.has([r('b', 20)]); await rest(); assert.deepEqual(p.said.at(-1)?.type === 'reminders' && (p.said.at(-1) as { shown?: string[] }).shown, ['a'], 'right behind each list, also where he opened the app by a word to her');
});

test('"remind me in ten minutes", and he hangs up and locks the phone: it is set in the middle of the talk, for he has let this app give notices', async () => {
  const p = phone(); p.later.talks(true, true); p.later.has([r('a', 10 * MIN)]); await rest();
  assert.deepEqual([...p.set], [['a', 10 * MIN]]); assert.deepEqual(p.said, [says(['a'])]); assert.equal(p.asked(), 0);
});

test('one that comes due in this very minute is hers while they talk; he hangs up before it, and the phone rings it', async () => {
  const p = phone(); p.later.talks(true, true); p.later.has([r('a', MIN)]); await rest(); assert.equal(p.set.size, 0); assert.deepEqual(p.said, [says([])]);
  p.goes(20_000); p.later.talks(false, true); await rest(); assert.deepEqual([...p.set], [['a', MIN]]); assert.deepEqual(p.said.at(-1), says(['a']));
});

test('its hour comes while they talk, and he hangs up before she gets to say it: it rings at once. She has said it, and her list is a moment late: nothing rings', async () => {
  const p = phone(), list = [r('a', 5 * MIN), r('b', 60 * MIN)]; p.later.has(list); await rest(); p.goes(2 * MIN); p.later.talks(true, true);
  p.waits.find((w) => w.ms === 2 * MIN)!.f(); p.goes(6 * MIN); assert.deepEqual([...p.set.keys()], ['b']);
  p.later.talks(false, true); await rest(); assert.deepEqual([...p.set], [['b', 60 * MIN], ['a', 6 * MIN + 3_000]]); assert.deepEqual(p.said.at(-1), says(['a', 'b']));
  p.later.has(list); await rest(); assert.deepEqual([...p.set], [['b', 60 * MIN], ['a', 6 * MIN + 3_000]], 'the same list again moves nothing'); assert.deepEqual(p.said.at(-1), says(['a', 'b']));
  p.later.has([list[1]]); await rest(); assert.deepEqual([...p.set.keys()], ['b'], 'she has told him');
});

test('"again in ten minutes": one that has rung gets a new hour under its own id, is set anew, and does not stand among what he has seen', async () => {
  const p = phone(); p.later.has([r('a', MIN)]); await rest(); p.goes(MIN); p.later.has([r('a', 10 * MIN), r('b', 20 * MIN)]); await rest();
  assert.deepEqual([...p.set], [['a', 10 * MIN], ['b', 20 * MIN]]); assert.deepEqual(p.said.at(-1), says(['a', 'b'], []));
});

test('he allows notices and lets none of them show: one that she did not get to say is set once and not again and again', async () => {
  const p = phone({ sees: false }); p.later.talks(true, true); p.later.has([r('a', MIN)]); await rest(); p.goes(2 * MIN); p.later.talks(false, true); await rest(); assert.deepEqual([...p.set], [['a', 2 * MIN + 3_000]]);
  p.goes(2 * MIN + 5_000); p.waits.at(-1)!.f(); await rest(); assert.equal(p.set.size, 0); assert.equal(p.waits.length, 0, 'no further look');
});

test('one that rang before the talk, or that no notice was there for, does not ring when the talk ends', async () => {
  const p = phone(); p.later.has([r('a', MIN)]); await rest(); p.goes(2 * MIN); p.later.has([r('a', MIN), r('old', MIN)]); p.later.talks(true, true); await rest(); p.later.talks(false, true); await rest();
  assert.equal(p.set.size, 0); assert.deepEqual(p.said.at(-1), says(['a'], ['a']));
});

test('her line is gone in the middle of the talk: she cannot say it, so the phone rings it; the question of the iPhone still waits for the end', async () => {
  const p = phone(), n = phone({ may: false }); for (const x of [p, n]) { x.later.talks(true, true); x.later.has([r('a', MIN / 2)]); } await rest(); assert.equal(p.set.size, 0);
  for (const x of [p, n]) x.later.talks(true, false); await rest(); assert.deepEqual([[...p.set], n.set.size, n.asked()], [[['a', MIN / 2]], 0, 0]);
  n.goes(MIN); n.later.talks(false, false); await rest(); assert.deepEqual([[...n.set], n.asked()], [[['a', MIN + 3_000]], 1]);
});

test('it rings while the app is open: she hears at once that he has it, without a new list', async () => {
  const p = phone(); p.later.has([r('a', MIN), r('b', 5 * MIN)]); await rest(); const w = p.waits.at(-1)!; assert.deepEqual([p.waits.length, w.ms], [1, MIN + 2_000]);
  p.goes(MIN + 2_000); w.f(); await rest(); assert.deepEqual(p.said, [says(['a', 'b']), says(['a', 'b'], ['a'])]);
});

test('her server does not ring this way any more: what was set is taken away, and nothing is said', async () => {
  const p = phone(); p.later.has([r('a', 10)]); await rest(); p.later.none(); await rest();
  assert.equal(p.set.size, 0); assert.equal(p.said.length, 1); p.later.talks(true, true); p.later.talks(false, true); await rest(); assert.equal(p.said.length, 1);
});

test('the iPhone has never asked him: its question would lie over the talk, so it comes the moment the talk ends, and the newest list is set right there', async () => {
  const p = phone({ may: false }); p.later.talks(true, true); p.later.has([r('a', 10 * MIN)]); p.later.has([r('a', 11 * MIN), r('c', 12 * MIN)]); await rest();
  assert.equal(p.asked(), 0); assert.equal(p.set.size, 0); p.later.talks(false, true); await rest();
  assert.equal(p.asked(), 1); assert.deepEqual([...p.set], [['a', 11 * MIN], ['c', 12 * MIN]]); assert.deepEqual(p.said, [says([]), says(['a', 'c'])]);
});

test('a reminder whose minute comes in a talk is hers to say: its notice goes a minute before; those still ahead are set again after the talk', async () => {
  const p = phone(), soon = r('a', 5 * MIN), far = r('b', 24 * 3_600_000); p.later.has([soon, far]); await rest();
  p.later.talks(true, true); assert.deepEqual(p.waits.map((w) => w.ms), [5 * MIN + 2_000, 4 * MIN], 'only what can come due in a talk; the first is the look whether it rang');
  p.waits[1].f(); assert.deepEqual([...p.set.keys()], ['b']);
  p.later.has([far]); p.later.talks(false, true); await rest(); assert.deepEqual([...p.set.keys()], ['b']); assert.equal(p.waits.length, 0);
  assert.deepEqual(p.said.at(-1), says(['b']));
  p.later.has([r('gone', -MIN), far]); p.later.talks(true, true); assert.equal(p.waits.length, 0, 'one that rang a minute ago is not taken off his screen because he talks now');
});

test('he does not let the app give notices: she hears that none rings here', async () => {
  const p = phone({ may: false, says: false }); p.later.has([r('a', 10)]); await rest(); assert.deepEqual(p.said, [says([])]);
});

test('her line: a broken one is left out, and never the others; thirty at most', () => {
  assert.deepEqual(parseNeed(JSON.stringify({ type: 'reminders', all: [r('a', 1), { id: 'b' }, null, r('c', 2)] })), { type: 'reminders', all: [r('a', 1), r('c', 2)] });
  assert.equal(parseNeed(JSON.stringify({ type: 'reminders', all: 'x' })), null);
  const many = parseNeed(JSON.stringify({ type: 'reminders', all: Array.from({ length: 40 }, (_, i) => r(`r${i}`, i + 1)) })); assert.equal(many?.type === 'reminders' && many.all.length, 30);
});
