// Who thinks for her (brain.ts): what counts as her answer, what goes out and when, and what stands while it is on its way or has not gone through. On a scripted road,
// then by the phone's own fetch against the stub of her door. Made-up data only.
//   node --test src/shell/brain.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { makeStub } from '../talk/door-stub.ts';
import { ANSWER_MS, makeBrain, parseThinks } from './brain.ts';
import type { BrainFetch } from './brain.ts';
import type { Door } from './shell.ts';

const DOOR: Door = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };
// as the address was agreed on, letter for letter
const ANSWER = {
  now: { brain: 'opus', effort: 'low' }, usual: { brain: 'opus', effort: 'low' }, pick: null as unknown,
  brains: [{ id: 'opus', name: 'Opus', can: true }, { id: 'fable', name: 'Fable', can: false, why: 'used up', until: '2027-01-07T19:00:00.000Z' }, { id: 'sonnet', name: 'Sonnet', can: true }, { id: 'haiku', name: 'Haiku', can: true }, { id: 'own', name: 'Qwen', can: false, why: 'asleep' }],
  efforts: [{ id: 'low', name: 'low' }, { id: 'medium', name: 'medium' }, { id: 'high', name: 'high' }, { id: 'xhigh', name: 'extra' }, { id: 'max', name: 'max' }],
};
const picked = (brain: string, effort = 'low', until: string | null = '2027-01-02T17:00:00.000Z') => ({ ...ANSWER, now: { brain, effort }, pick: { brain, effort, at: '2027-01-02T09:00:00.000Z', until } });

test('her answer, whole: what this build does not know is left out, the hour becomes a number, and a choice without an end stays', () => {
  const t = parseThinks({ ...ANSWER, more: 1, brains: ANSWER.brains.map((b) => ({ ...b, plan: 'made up' })) })!;
  assert.deepEqual(t, { now: ANSWER.now, usual: ANSWER.usual, pick: null, efforts: ANSWER.efforts, brains: ANSWER.brains.map((b) => (b.until ? { ...b, until: Date.UTC(2027, 0, 7, 19) } : b)) });
  assert.deepEqual([parseThinks(picked('sonnet'))!.pick, parseThinks(picked('sonnet', 'low', null))!.pick], [{ brain: 'sonnet', effort: 'low', stays: false }, { brain: 'sonnet', effort: 'low', stays: true }]);
  assert.deepEqual(parseThinks({ ...ANSWER, pick: { effort: 'max', brain: null, until: null } })!.pick, { effort: 'max', stays: true }, 'he may have chosen one of the two alone');
  assert.deepEqual(parseThinks({ ...ANSWER, brains: [ANSWER.brains[0], { id: 'x', name: 'X', can: false, until: 'soon' }] })!.brains[1], { id: 'x', name: 'X', can: false }, 'an hour that is none is no hour');
});

test('anything else is no answer of hers: a login page, a list with a hole, one who thinks and stands in no list, a bracket that would be a handle', () => {
  const { now: _n, ...noNow } = ANSWER, { usual: _u, ...noUsual } = ANSWER, { brains: _b, ...noBrains } = ANSWER, { efforts: _e, ...noEfforts } = ANSWER;
  for (const v of [null, undefined, '<html>Sign in</html>', [], { ok: true }, { error: 'refused' }, noNow, noUsual, noBrains, noEfforts, { ...ANSWER, now: { brain: 'gone', effort: 'low' } }, { ...ANSWER, now: { brain: 'opus', effort: 'gone' } }, { ...ANSWER, now: { brain: 'opus' } },
    { ...ANSWER, brains: [] }, { ...ANSWER, brains: [...ANSWER.brains, null] }, { ...ANSWER, brains: [{ id: 'opus', name: 'Opus' }] }, { ...ANSWER, brains: [{ id: 'opus', name: '[Opus]', can: true }] }, { ...ANSWER, efforts: [{ id: 'low', name: ' ' }] }, { ...ANSWER, pick: 'sonnet' }]) assert.equal(parseThinks(v), null, JSON.stringify(v));
});

// a road that answers when the test says so, and a clock that the test turns
type Asked = { url: string; method: string; headers: Record<string, string>; body?: string; says: (status: number, j?: unknown) => Promise<void>; fails: () => Promise<void> };
function rig(door: Door | null = DOOR) {
  const asked: Asked[] = [], seen: string[] = [], timers = new Set<() => void>(), turns = () => new Promise<void>((r) => setImmediate(r)), at = { door };
  const send: BrainFetch = (url, init) => new Promise((ok, no) => { asked.push({ url, ...init, says: (status, j) => { ok({ ok: status < 300, status, json: async () => { if (j === undefined) throw new Error('no JSON'); return j; } }); return turns(); }, fails: () => { no(new Error('offline')); return turns(); } }); });
  const b = makeBrain({ door: () => at.door, fetch: send, onChange: () => seen.push(says()), clock: (ms, f) => { assert.equal(ms, ANSWER_MS); timers.add(f); return () => timers.delete(f); } });
  const says = () => { const { thinks, is } = b.now(); return `${thinks?.now.brain ?? '-'} ${thinks?.now.effort ?? '-'}${is ? ` (${is})` : ''}`; };
  return { b, at, asked, seen, says, timers, late: () => { [...timers].forEach((f) => f()); return turns(); }, async known() { void b.look(); await asked[0].says(200, ANSWER); asked.length = seen.length = 0; } };
}

test('by the road of his way back, with the same two headers: a question is a GET, his choice a POST with one small word', async () => {
  const r = rig(), headers = { 'CF-Access-Client-Id': DOOR.clientId, 'CF-Access-Client-Secret': DOOR.clientSecret };
  await r.b.choose({ brain: 'sonnet' });
  assert.equal(r.asked.length, 0, 'before home has said who there is, nothing can be chosen');
  void r.b.look();
  assert.deepEqual([r.asked[0].url, r.asked[0].method, r.asked[0].headers, r.asked[0].body], ['https://door.example/companion/brain', 'GET', headers, undefined]);
  await r.asked[0].says(200, ANSWER);
  void r.b.choose({ brain: 'sonnet' });
  assert.deepEqual([r.asked[1].method, r.asked[1].headers, r.asked[1].body], ['POST', { ...headers, 'content-type': 'application/json' }, '{"brain":"sonnet"}']);
  assert.equal(r.timers.size, 1);
  await r.asked[1].says(200, picked('sonnet'));
  assert.equal(r.timers.size, 0, 'nothing waits any more');
  const none = rig(null), wrong = rig({ ...DOOR, address: 'http://door.example' });
  for (const x of [none, wrong]) { await x.b.look(); assert.equal(x.asked.length, 0, 'no key goes out on a road that is not hers'); }
});

test('his choice is on its way until home has said so: the old one stands meanwhile, no second one goes out, and what stands then is her word and not his touch', async () => {
  const r = rig();
  await r.known();
  void r.b.choose({ brain: 'sonnet' });
  assert.equal(r.says(), 'opus low (sent)');
  void r.b.choose({ effort: 'max' }); void r.b.look(); r.b.read();
  assert.deepEqual([r.says(), r.asked.length], ['opus low (sent)', 1]);
  await r.asked[0].says(200, picked('haiku', 'high'));
  assert.deepEqual([r.says(), r.seen], ['haiku high', ['opus low (sent)', 'haiku high']]);
});

test('it did not go through: why, and the old choice stands; home is asked how it stands; the next touch ends the note, and so does he when he closes her names', async () => {
  for (const [status, j, is] of [[409, { error: 'asleep' }, 'asleep'], [409, { error: 'else' }, 'no'], [400, { error: 'unknown word' }, 'no'], [500, undefined, 'no'], [403, { error: 'refused' }, 'no'], [200, undefined, 'no'], [200, { ok: true }, 'no']] as const) {
    const r = rig();
    await r.known();
    void r.b.choose({ brain: 'own' });
    await r.asked[0].says(status, j);
    assert.deepEqual([r.says(), r.asked[1].method], [`opus low (${is})`, 'GET'], `${status} ${JSON.stringify(j)}`);
    await r.asked[1].says(200, { ...ANSWER, now: { brain: 'opus', effort: 'medium' } });
    assert.equal(r.says(), `opus medium (${is})`, 'what it says counts, and the note stays');
    void r.b.look();
    assert.equal(r.says(), `opus medium (${is})`, 'nor does a new question end it: he may have closed her names before it came, and has not read it yet');
    r.b.read();
    assert.equal(r.says(), 'opus medium');
  }
  const r = rig();
  await r.known();
  void r.b.choose({ brain: 'own' }); await r.asked[0].says(409, { error: 'asleep' });
  void r.b.choose({ brain: 'haiku' });
  assert.equal(r.says(), 'opus low (sent)');
  await r.asked[1].says(200, ANSWER);
  assert.equal(r.says(), 'opus low (sent)', 'an older question answers too late');
  await r.asked[2].says(200, picked('haiku'));
  assert.equal(r.says(), 'haiku low');
});

test('no answer is no "no": the phone has no way home, or home takes too long; his choice may have arrived all the same, and then the note goes', async () => {
  for (const breaks of ['offline', 'late'] as const) for (const [change, came, stands] of [[{ brain: 'sonnet' }, picked('sonnet'), 'sonnet low'], [{ effort: 'max' }, picked('opus', 'max'), 'opus max'], [{ usual: true }, ANSWER, 'opus low']] as const) {
    const r = rig();
    await r.known();
    void r.b.choose(change);
    if (breaks === 'late') await r.late(); else await r.asked[0].fails();
    assert.equal(r.says(), 'opus low (away)');
    await r.asked[0].says(200, picked('haiku'));
    assert.equal(r.says(), 'opus low (away)', 'the lost one counts for nothing any more');
    await r.asked[1].says(200, came);
    assert.equal(r.says(), stands);
  }
  const r = rig();
  await r.known();
  void r.b.choose({ brain: 'sonnet' }); await r.asked[0].fails(); await r.asked[1].says(200, ANSWER);
  assert.equal(r.says(), 'opus low (away)', 'it has not arrived');
  void r.b.choose({ brain: 'sonnet' }); await r.asked[2].fails(); await r.asked[3].fails();
  assert.equal(r.says(), 'opus low (away)', 'nor does home say how it stands: what stood stays');
});

test('a broken answer changes nothing, and another door is another home: what the old one said, or still says, is no word of it', async () => {
  const r = rig();
  await r.known();
  for (const [status, j] of [[200, undefined], [200, { ok: true }], [404, { error: 'not found' }], [500, undefined]] as const) { r.asked.length = 0; void r.b.look(); await r.asked[0].says(status, j); assert.equal(r.says(), 'opus low'); }
  assert.deepEqual(r.seen, []);
  void r.b.choose({ brain: 'sonnet' });
  r.b.forget();
  assert.equal(r.says(), '- -');
  await r.asked[1].says(200, picked('sonnet'));
  assert.equal(r.says(), '- -');
});

test('by the phone\'s own fetch: the stub of her door takes a choice and the way back to usual, and a gate that leads a wrong key to its login page has said nothing', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret }), gate = http.createServer((req, res) => { if (req.url === '/login') res.writeHead(200, { 'content-type': 'text/html' }).end('<html>Sign in</html>'); else res.writeHead(302, { location: '/login' }).end(); });
  for (const s of [stub.server, gate]) await new Promise<void>((r) => s.listen(0, '127.0.0.1', () => r()));
  t.after(async () => { gate.close(); gate.closeAllConnections(); await stub.close(); });
  const at = (s: http.Server) => ({ ...DOOR, address: `http://127.0.0.1:${(s.address() as AddressInfo).port}` });
  let door = at(stub.server);
  const b = makeBrain({ door: () => door, onChange: () => {} }), says = () => { const { thinks: x, is } = b.now(); return [x?.now.brain, x?.now.effort, x?.pick?.stays, is]; };
  await b.look(); assert.deepEqual(says(), ['opus', 'low', undefined, '']);
  await b.choose({ brain: 'sonnet' }); assert.deepEqual(says(), ['sonnet', 'low', false, '']);
  await b.choose({ effort: 'xhigh' }); assert.deepEqual(says(), ['sonnet', 'xhigh', false, '']);
  await b.choose({ brain: 'own' }); assert.deepEqual(says(), ['sonnet', 'xhigh', false, 'asleep']);
  await b.choose({ usual: true }); assert.deepEqual(says(), ['opus', 'low', undefined, '']);
  door = at(gate);
  await b.choose({ brain: 'haiku' }); assert.deepEqual(says(), ['opus', 'low', undefined, 'no']);
  b.read(); assert.deepEqual(says(), ['opus', 'low', undefined, '']);
});
