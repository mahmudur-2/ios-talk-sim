// What he gives her, on its way up (give.ts): her own word alone is a yes, the same thing keeps its key, and what cannot get better is not asked again. Made-up data only; the last test speaks
// with the stub of her door.
//   node --test src/jobs/give.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Given } from '../phone/port.ts';
import type { Door } from '../shell/shell.ts';
import { makeStub } from '../talk/door-stub.ts';
import type { Clock } from '../talk/talk-line.ts';
import { AGAIN_MS, makeGive, triesMs } from './give.ts';
import type { TossFetch } from './toss.ts';

const DOOR: Door = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };
const THING: Given = { id: 'k1', name: 'Photo', looks: 'small', load: { kind: 'picture', body: 'bWFkZSB1cA==', mime: 'image/jpeg', name: 'kiln.jpg' } };
type Answer = { status: number; json?: unknown } | 'no road' | 'no answer';
// her door answers in this order, its last answer for good; the waits between two tries are over at once, and the time of one try only where she gives no answer
function rig(...answers: Answer[]) {
  const calls: { url: string; init: Parameters<TossFetch>[1] }[] = [], waits: number[] = [];
  let silent = false;
  const fetch: TossFetch = async (url, init) => {
    const a = answers[Math.min(calls.length, answers.length - 1)];
    calls.push({ url, init }); silent = a === 'no answer';
    if (a === 'no road') throw new TypeError('made-up: no road');
    if (a === 'no answer') return new Promise<never>(() => {});
    return { ok: a.status >= 200 && a.status < 300, status: a.status, json: async () => { if (!('json' in a)) throw new SyntaxError('a page, and no JSON'); return a.json; } };
  };
  const clock: Clock = (ms, f) => { let on = true; if (AGAIN_MS.includes(ms)) { waits.push(ms); queueMicrotask(() => { if (on) f(); }); } else setTimeout(() => { if (on && silent) f(); }, 1); return () => { on = false; }; };
  const give = makeGive({ fetch, clock }), c = new AbortController();
  return { calls, waits, stop: () => c.abort(), give: (it: Given = THING, words = '') => give(DOOR, it, words, c.signal), bodies: () => calls.map((x) => JSON.parse(String(x.init.body)) as Record<string, unknown>) };
}
const YES: Answer = { status: 200, json: { ok: true, id: 't1' } };

test('one thing goes up under its own key, with both parts of his key, his words, and its mark when it is private', async () => {
  const r = rig(YES);
  assert.equal(await r.give(THING, '  which one is dry? '), 'kept');
  assert.equal(r.calls[0].url, 'https://door.example/companion/toss');
  assert.equal(r.calls[0].init.method, 'POST');
  assert.deepEqual(r.calls[0].init.headers, { 'CF-Access-Client-Id': DOOR.clientId, 'CF-Access-Client-Secret': DOOR.clientSecret, 'content-type': 'application/json' });
  assert.equal(await r.give({ ...THING, id: 'k2', private: true, load: { kind: 'file', body: 'bWFkZSB1cA==', mime: 'text/plain', name: 'n'.repeat(300) } }, 'w'.repeat(3000)), 'kept');
  assert.deepEqual(r.bodies(), [
    { kind: 'picture', key: 'k1', name: 'kiln.jpg', mime: 'image/jpeg', words: 'which one is dry?', body: 'bWFkZSB1cA==' },
    { kind: 'file', key: 'k2', name: 'n'.repeat(200), mime: 'text/plain', words: 'w'.repeat(2000), private: true, body: 'bWFkZSB1cA==' },
  ], 'no more letters than her side takes: one too many, and she would refuse the whole thing');
  await r.give();
  assert.ok(!('words' in r.bodies()[2]) && !('private' in r.bodies()[2]), 'what he did not say is not there');
});

test('only her own word is a yes: a login page, or an answer of somebody else, with status 200 keeps nothing', async () => {
  assert.equal(await rig({ status: 200 }).give(), 'key');
  for (const json of [{ ok: false }, { ok: 'true', id: 't1' }, { ok: true }, {}, null, 'ok']) assert.equal(await rig({ status: 200, json }).give(), 'away', JSON.stringify(json));
});

test('what does not get better by asking again is asked once, and each says why', async () => {
  for (const [status, went] of [[400, 'unread'], [401, 'key'], [403, 'key'], [413, 'big'], [429, 'later'], [507, 'full']] as const) {
    const r = rig({ status, json: { error: 'made-up' } });
    assert.deepEqual([await r.give(), r.calls.length], [went, 1], String(status));
  }
  const none = rig(YES);
  assert.deepEqual([await none.give({ id: 'k1', name: 'Photo' }), none.calls.length], ['unread', 0], 'nothing in it: nothing goes up');
});

test('a lost answer, a store that is busy, no road: the same thing goes up again under the same key, twice more; then he hears of it', async () => {
  for (const bad of [{ status: 503, json: {} }, { status: 502 }, 'no road', 'no answer'] as const) {
    const once = rig(bad, YES), never = rig(bad);
    assert.deepEqual([await once.give(), once.waits], ['kept', [1000]]);
    assert.deepEqual([await never.give(), never.waits], ['away', [1000, 3000]]);
    assert.deepEqual([...new Set(never.calls.map((x) => String(x.init.body)))].length, 1, 'letter for letter');
    assert.equal(never.calls.length, 3);
  }
  assert.ok(triesMs(8_000_000) > 200_000, 'a large file over a thin line has its time');
});

test('he takes it out again: the sending stops there, and nothing is tried anew', async () => {
  const r = rig('no answer'), went = r.give();
  r.stop();
  assert.deepEqual([await went, r.calls[0].init.signal?.aborted, r.calls.length], ['away', true, 1]);
});

test('with the stub of her door: kept once under one key, and a wrong key is told apart', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, step: true });
  await new Promise<void>((on) => stub.server.listen(0, '127.0.0.1', on));
  t.after(() => stub.close());
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`, door = { ...DOOR, address }, give = makeGive(), stop = new AbortController().signal;
  const counts = async () => (await (await fetch(`${address}/counts`)).json()) as { tosses?: object[] };
  assert.equal(await give({ ...door, clientSecret: 'another' }, THING, '', stop), 'key');
  assert.equal((await counts()).tosses, undefined);
  assert.deepEqual([await give(door, { ...THING, private: true }, 'look', stop), await give(door, THING, 'look', stop)], ['kept', 'kept']);
  assert.deepEqual((await counts()).tosses, [{ id: 't1', kind: 'picture', from: '', words: 'look', name: 'kiln.jpg', mime: 'image/jpeg', private: true, bytes: 12 }]);
});
