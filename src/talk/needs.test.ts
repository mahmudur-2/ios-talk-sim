// The lines the app needs from her server (needs.ts; docs/NEEDS-FROM-SERVER-new.md 9 to 13) against the stub of her door
// started with `needs`, on a raw line that sends what the phone would send. And the rule of guard (a). Made-up data only.
//   node --test src/talk/needs.test.ts
/// <reference types="node" />
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { PROTOCOL } from './lines.ts';
import { HISTORY, makeStub } from './door-stub.ts';
import type { NeedCounts } from './door-stub.ts';
import { parseNeed, shown } from './needs.ts';
import type { NeedFromHer, NeedToHer, Toss } from './needs.ts';

const ID = 'made-up-id.access', SECRET = 'made-up-secret';
const HEADERS = { 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': SECRET };
type RawSocket = { send(d: string): void; close(): void; addEventListener(type: 'open' | 'close' | 'message', f: (e: { data?: unknown }) => void): void };
const RAW = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => RawSocket;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function stubOn(t: TestContext, needs = true) {
  const stub = makeStub({ clientId: ID, clientSecret: SECRET, step: true, needs });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const port = (stub.server.address() as AddressInfo).port, raws: RawSocket[] = [];
  t.after(async () => { raws.forEach((s) => s.close()); await stub.close(); });
  const get = async (p: string) => { const r = await fetch(`http://127.0.0.1:${port}${p}`); return { status: r.status, json: await r.json() }; };
  const needOf = async () => (await get('/counts')).json.needs as NeedCounts;
  const toss = async (body: unknown, headers: Record<string, string> = HEADERS) => {
    const r = await fetch(`http://127.0.0.1:${port}/companion/toss`, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, json: await r.json() };
  };
  const push = async (method: 'POST' | 'DELETE', body: unknown, headers: Record<string, string> = HEADERS) => {
    const r = await fetch(`http://127.0.0.1:${port}/companion/push`, { method, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { status: r.status, json: await r.json() };
  };
  const wayBack = async (headers: Record<string, string> = HEADERS) => {
    const r = await fetch(`http://127.0.0.1:${port}/companion/way-back`, { method: 'POST', headers });
    return { status: r.status, json: await r.json() };
  };
  async function phone() {
    const got: NeedFromHer[] = [], s = new RAW(`ws://127.0.0.1:${port}/companion/voice`, { protocols: [PROTOCOL], headers: HEADERS });
    s.addEventListener('message', (e) => { if (typeof e.data === 'string') got.push(JSON.parse(e.data)); });
    const closed = new Promise<void>((r) => s.addEventListener('close', () => r()));
    raws.push(s);
    await new Promise<void>((r) => s.addEventListener('open', () => r()));
    const next = async <T extends NeedFromHer['type']>(type: T, from = 0) => {
      for (let end = Date.now() + 5000; Date.now() < end; await sleep(10)) {
        const l = got.slice(from).find((x) => x.type === type);
        if (l) return l as Extract<NeedFromHer, { type: T }>;
      }
      return assert.fail(`no ${type} came: ${got.map((x) => x.type).join(', ')}`);
    };
    return { got, next, send: (j: NeedToHer) => s.send(JSON.stringify(j)), close: () => { s.close(); return closed; } };
  }
  return { get, needOf, toss, push, wayBack, phone };
}

test('guard (a): the way back shows always, announced or not; any other control only when her list names it', () => {
  assert.equal(shown('way-back', null), true);
  assert.equal(shown('way-back', []), true);
  assert.equal(shown('deeper', null), false, 'no list yet (a broken release, a line not open): nothing but the way back');
  assert.equal(shown('deeper', ['talk']), false);
  assert.equal(shown('deeper', ['talk', 'deeper']), true);
});

test('9 her list of live abilities is her first line on each line; /abilities sets it for the next line', async (t) => {
  const { get, phone } = await stubOn(t);
  const a = await phone();
  assert.deepEqual(await a.next('hello'), { type: 'hello', abilities: ['talk'] });
  assert.equal(a.got[0].type, 'hello', 'the first line');
  assert.deepEqual(await get('/abilities?list=talk,deeper'), { status: 200, json: { abilities: ['talk', 'deeper'] } });
  const b = await phone();
  assert.deepEqual(await b.next('hello'), { type: 'hello', abilities: ['talk', 'deeper'] });
});

test('10 a yes holds once, for the exact action and target, before its time; a changed byte, a second use, a late or unknown id do not', async (t) => {
  const { get, needOf, phone } = await stubOn(t);
  const p = await phone();
  const ask = async (q: string) => { const r = await get(`/ask?${q}`); assert.equal(r.status, 200); return p.next('ask', p.got.length - 1).then(() => p.got.at(-1) as Extract<NeedFromHer, { type: 'ask' }>); };
  const record = async (j: NeedToHer) => { const from = p.got.length; p.send(j); return p.next('record', from); };

  const a1 = await ask('action=send%20the%20made-up%20mail&target=made-up%20shop&kind=contact');
  assert.equal(a1.action, 'send the made-up mail');
  assert.equal(a1.kind, 'contact');
  assert.ok(a1.until > Date.now());
  assert.deepEqual(await record({ type: 'yes', id: a1.id, action: a1.action, target: a1.target, how: 'slide' }), { type: 'record', id: a1.id, held: true });
  assert.deepEqual(await record({ type: 'yes', id: a1.id, action: a1.action, target: a1.target, how: 'slide' }), { type: 'record', id: a1.id, held: false, why: 'used' });

  const a2 = await ask('action=pay%2010&target=made-up%20shop');
  assert.deepEqual(await record({ type: 'yes', id: a2.id, action: 'pay 100', target: a2.target, how: 'faceid' }), { type: 'record', id: a2.id, held: false, why: 'changed' });
  assert.deepEqual(await record({ type: 'yes', id: a2.id, action: a2.action, target: a2.target, how: 'faceid' }), { type: 'record', id: a2.id, held: false, why: 'used' }, 'a changed yes voids the ask');

  const a3 = await ask('action=x&target=y&ms=0');
  await sleep(5);
  assert.deepEqual(await record({ type: 'yes', id: a3.id, action: 'x', target: 'y', how: 'slide' }), { type: 'record', id: a3.id, held: false, why: 'late' });
  assert.deepEqual(await record({ type: 'yes', id: 'a99', action: 'x', target: 'y', how: 'slide' }), { type: 'record', id: 'a99', held: false, why: 'unknown' });

  const a4 = await ask('action=x&target=y');
  p.send({ type: 'no', id: a4.id });
  assert.deepEqual(await record({ type: 'yes', id: a4.id, action: 'x', target: 'y', how: 'slide' }), { type: 'record', id: a4.id, held: false, why: 'used' }, 'after his no the ask is over');
  const n = await needOf();
  assert.equal(n.noes, 1);
  assert.deepEqual(n.yes.map((y) => y.why ?? 'held'), ['held', 'used', 'changed', 'used', 'late', 'unknown', 'used']);
  assert.deepEqual(await get('/ask?action=x'), { status: 409, json: { error: 'action=, target=, and ms=<n> or none' } });
});

test('10 an ask with no line open is refused (409)', async (t) => {
  const { get } = await stubOn(t);
  assert.deepEqual(await get('/ask?action=x&target=y'), { status: 409, json: { error: 'no line is open' } });
});

test('11 the toss: the token headers, its kinds, a retry with the same key is the same toss, and its size limit', async (t) => {
  const { needOf, toss } = await stubOn(t);
  const link: Toss = { key: 'k1', kind: 'link', from: 'made-up-browser', words: 'look at this later', body: 'https://example.com/a' };
  assert.deepEqual(await toss(link), { status: 200, json: { ok: true, id: 't1' } });
  assert.deepEqual(await toss(link), { status: 200, json: { ok: true, id: 't1' } }, 'a retry is not a second toss');
  assert.deepEqual(await toss({ ...link, key: 'k2', kind: 'picture', body: Buffer.from('made-up picture').toString('base64') }), { status: 200, json: { ok: true, id: 't2' } });
  assert.deepEqual(await toss({ ...link, key: 'k3', kind: 'video' }), { status: 400, json: { error: 'key, kind and body' } });
  assert.deepEqual(await toss({ ...link, key: '' }), { status: 400, json: { error: 'key, kind and body' } });
  assert.deepEqual(await toss(link, { 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': 'wrong' }), { status: 403, json: { error: 'refused' } });
  assert.deepEqual(await toss({ ...link, key: 'k4', body: 'x'.repeat(8 * 1024 * 1024 + 1) }), { status: 413, json: { error: 'too big' } });
  const n = await needOf();
  assert.deepEqual(n.tosses.map((x) => [x.id, x.kind, x.from, x.words]), [['t1', 'link', 'made-up-browser', 'look at this later'], ['t2', 'picture', 'made-up-browser', 'look at this later']]);
});

test('12 her thread\'s history: oldest first, by pages before a line, with more; never a wiped line', async (t) => {
  const { get, phone } = await stubOn(t);
  const p = await phone();
  const history = async (j: Omit<Extract<NeedToHer, { type: 'history' }>, 'type'>) => { const from = p.got.length; p.send({ type: 'history', ...j }); return p.next('history', from); };
  const last3 = await history({ limit: 3 });
  assert.deepEqual(last3.lines.map((l) => l.id), ['l5', 'l6', 'l7']);
  assert.equal(last3.more, true);
  assert.deepEqual(last3.lines[0], HISTORY[4]);
  const before = await history({ before: 'l5', limit: 3 });
  assert.deepEqual(before.lines.map((l) => l.id), ['l2', 'l3', 'l4']);
  assert.equal(before.more, true);
  const first = await history({ before: 'l2', limit: 3 });
  assert.deepEqual([first.lines.map((l) => l.id), first.more], [['l1'], false]);
  await get('/wipe?lines=l6');
  assert.deepEqual((await history({ limit: 50 })).lines.map((l) => l.id), ['l1', 'l2', 'l3', 'l4', 'l5', 'l7']);
});

test('13 the wipe\'s word reaches an open line at once, and a phone that was not connected right after her list when it next connects', async (t) => {
  const { get, needOf, phone } = await stubOn(t);
  const a = await phone();
  assert.deepEqual(await get('/wipe?lines=l1,l2'), { status: 200, json: { id: 'w1', sent: 1 } });
  assert.deepEqual(await a.next('wipe'), { type: 'wipe', id: 'w1', lines: ['l1', 'l2'] });
  a.send({ type: 'dropped', id: 'w1' });
  for (let i = 0; i < 100 && !(await needOf()).wipes[0].dropped; i++) await sleep(10);
  assert.equal((await needOf()).wipes[0].dropped, true);
  await a.close();

  assert.deepEqual(await get('/wipe?lines=all'), { status: 200, json: { id: 'w2', sent: 0 } }, 'no line open: it waits');
  assert.deepEqual((await needOf()).wipes.map((w) => [w.id, w.dropped]), [['w1', true], ['w2', false]], 'her "gone" can only be "gone here" for w2');
  const b = await phone();
  await b.next('wipe');
  assert.deepEqual(b.got.map((l) => l.type), ['hello', 'wipe'], 'her list, then only the word not yet dropped');
  assert.deepEqual(b.got[1], { type: 'wipe', id: 'w2', lines: 'all' });
  b.send({ type: 'dropped', id: 'w2' });
  for (let i = 0; i < 100 && !(await needOf()).wipes[1].dropped; i++) await sleep(10);
  const c = await phone();
  await c.next('hello');
  await sleep(50);
  assert.deepEqual(c.got.map((l) => l.type), ['hello'], 'a dropped word is not sent again');
  assert.deepEqual(await get('/wipe'), { status: 409, json: { error: 'lines=l1,l2 or lines=all' } });
});

test('14 push registration: token headers, idempotent POST, DELETE removes it, bad token or headers refused', async (t) => {
  const { needOf, push } = await stubOn(t);
  const tok = 'a1b2c3d4'.repeat(8);
  assert.deepEqual(await push('POST', { platform: 'ios', token: tok }), { status: 200, json: { ok: true } });
  assert.deepEqual(await push('POST', { platform: 'ios', token: tok }), { status: 200, json: { ok: true } });
  assert.deepEqual((await needOf()).pushTokens, [tok]);
  assert.deepEqual(await push('POST', { platform: 'ios', token: 'not-hex' }), { status: 400, json: { error: 'platform and hex token' } });
  assert.deepEqual(await push('POST', { platform: 'ios', token: tok }, { 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': 'wrong' }), { status: 403, json: { error: 'refused' } });
  assert.deepEqual(await push('DELETE', { platform: 'ios', token: tok }), { status: 200, json: { ok: true } });
  assert.deepEqual((await needOf()).pushTokens, []);
});

test('9 way-back endpoint: requires CF-Access headers and works even when abilities list is empty', async (t) => {
  const { get, wayBack } = await stubOn(t);
  await get('/abilities?list=');
  assert.deepEqual(await wayBack({ 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': 'wrong' }), { status: 403, json: { error: 'refused' } });
  assert.deepEqual(await wayBack(), { status: 200, json: { ok: true, rolledBack: true } });
  assert.equal((await get('/counts')).json.wayBacks, 1);
});

test('15 job results: /job emits job line for an accepted toss, adds to history, and refuses unknown or duplicate completion', async (t) => {
  const { get, needOf, toss, phone } = await stubOn(t);
  const p = await phone();
  const accepted = await toss({ key: 'job-k1', kind: 'picture', from: 'iphone-screenshot', words: 'check this', body: 'aGVsbG8=' });
  assert.deepEqual(accepted, { status: 200, json: { ok: true, id: 't1' } });
  assert.equal((await get('/job?id=t99&status=done')).status, 409);

  const res = await get('/job?id=t1&status=done&summary=All%20done');
  assert.equal(res.status, 200);
  const jobLine = await p.next('job');
  assert.equal(jobLine.id, 't1');
  assert.equal(jobLine.status, 'done');
  assert.equal(jobLine.summary, 'All done');
  assert.equal((await get('/job?id=t1&status=done')).status, 409, 'cannot finish the same job twice');
  assert.equal((await needOf()).jobs.length, 1);

  const from = p.got.length;
  p.send({ type: 'history', limit: 50 });
  const hist = await p.next('history', from);
  assert.equal(hist.lines.at(-1)?.text, 'All done');
});

test('without needs the stub is as before: no list on a line, no needs in /counts, no new routes but the way back, her ask, and what he gives her', async (t) => {
  const { get, toss, push, wayBack, phone } = await stubOn(t, false);
  const p = await phone();
  await sleep(100);
  assert.deepEqual(p.got, []);
  assert.deepEqual(await get('/counts'), { status: 200, json: { lines: 1, refused: 0, unanswered: 0, busy: 0, wayBacks: 0, programs: 0, looks: 0, turns: [] } });
  for (const r of ['/abilities?list=x', '/wipe?lines=all', '/job?id=t1&status=done']) assert.equal((await get(r)).status, 404, r);
  // before: 404 too, while only a plan named it. Her server asks for his yes since Dec 29, so the stub does it always (flow F12)
  assert.equal((await get('/ask?action=x&target=y')).status, 200);
  await sleep(50);
  const ask = p.got.at(-1) as unknown as { type: string; id: string };
  p.send({ type: 'yes', id: ask.id, action: 'x', target: 'y', how: 'slide' });
  await sleep(50);
  assert.deepEqual([ask.type, (await get('/counts')).json.asks], ['ask', { yes: [{ id: ask.id, held: true }], noes: 0 }]);
  // before: 404 too, while only a plan named it. Her server takes what he gives her since Jan 2, and no job comes of it
  const first = await toss({ key: 'k', kind: 'file', name: 'list.txt', mime: 'text/plain', words: 'look', private: true, body: 'bWFkZSB1cA==' });
  assert.deepEqual([first.status, (first.json as { ok?: boolean }).ok, await toss({ key: 'k', kind: 'file', body: 'bWFkZSB1cA==' })], [200, true, first], 'the same key again is the same thing');
  const { json } = await get('/counts');
  assert.deepEqual([json.tosses, json.needs], [[{ id: (first.json as { id: string }).id, kind: 'file', from: '', words: 'look', name: 'list.txt', mime: 'text/plain', private: true, bytes: 12 }], undefined]);
  // her list of what she can do, when a flow says so: to the open line at once, and first on the next one
  assert.deepEqual(await get('/hello?list=talk,toss'), { status: 200, json: { abilities: ['talk', 'toss'], lines: 1 } });
  await sleep(50);
  const next = await phone(); await sleep(50);
  assert.deepEqual([p.got.at(-1), next.got], [{ type: 'hello', abilities: ['talk', 'toss'] }, [{ type: 'hello', abilities: ['talk', 'toss'] }]]);
  assert.equal((await push('POST', { platform: 'ios', token: 'a1b2c3d4'.repeat(8) })).status, 404);
  // before: 404 here too, while only a plan named it. Her server has the way back now, so the stub has it always (flow F9)
  assert.equal((await wayBack()).status, 200);
});

test('MAJOR parseNeed validates all required fields and ignores malformed lines without throwing', () => {
  // Valid messages of every type
  assert.deepEqual(parseNeed(JSON.stringify({ type: 'hello', abilities: ['talk', 'deeper'] })), { type: 'hello', abilities: ['talk', 'deeper'] });
  assert.deepEqual(
    parseNeed(JSON.stringify({ type: 'ask', id: 'a1', action: 'send', target: 'shop', kind: 'contact', until: 1000 })),
    { type: 'ask', id: 'a1', action: 'send', target: 'shop', kind: 'contact', until: 1000 },
  );
  assert.deepEqual(parseNeed(JSON.stringify({ type: 'record', id: 'a1', held: false, why: 'late' })), { type: 'record', id: 'a1', held: false, why: 'late' });
  assert.deepEqual(
    parseNeed(JSON.stringify({ type: 'history', lines: [{ id: 'l1', who: 'his', text: 'hi', at: 1 }], more: false })),
    { type: 'history', lines: [{ id: 'l1', who: 'his', text: 'hi', at: 1 }], more: false },
  );
  assert.deepEqual(parseNeed(JSON.stringify({ type: 'wipe', id: 'w1', lines: ['l1'] })), { type: 'wipe', id: 'w1', lines: ['l1'] });
  assert.deepEqual(parseNeed(JSON.stringify({ type: 'wipe', id: 'w2', lines: 'all' })), { type: 'wipe', id: 'w2', lines: 'all' });
  assert.deepEqual(
    parseNeed(JSON.stringify({ type: 'job', id: 't1', key: 'k1', status: 'done', lineId: 'l8', summary: 'ok', at: 2 })),
    { type: 'job', id: 't1', key: 'k1', status: 'done', lineId: 'l8', summary: 'ok', at: 2 },
  );

  // Malformed payloads for every type must return null without throwing
  const malformed = [
    'not-json',
    'null',
    '[]',
    '42',
    JSON.stringify({ type: 'unknown' }),
    JSON.stringify({ type: 'hello' }),
    JSON.stringify({ type: 'hello', abilities: 'talk' }),
    JSON.stringify({ type: 'hello', abilities: ['talk', 123] }),
    JSON.stringify({ type: 'ask', id: 'a1' }),
    JSON.stringify({ type: 'ask', id: '', action: 'a', target: 't', kind: 'k', until: 1 }),
    JSON.stringify({ type: 'ask', id: 'a1', action: 'a', target: 't', kind: 'k', until: 'soon' }),
    JSON.stringify({ type: 'record', id: 'a1' }),
    JSON.stringify({ type: 'record', id: 'a1', held: 'yes' }),
    JSON.stringify({ type: 'record', id: 'a1', held: false, why: 'bogus' }),
    JSON.stringify({ type: 'history' }),
    JSON.stringify({ type: 'history', lines: 'not-array', more: false }),
    JSON.stringify({ type: 'history', lines: [{ id: 'l1', who: 'other', text: 'x', at: 1 }], more: false }),
    JSON.stringify({ type: 'history', lines: [{ id: 'l1', who: 'his', text: 'x' }], more: false }),
    JSON.stringify({ type: 'history', lines: [], more: 'yes' }),
    JSON.stringify({ type: 'wipe', id: 'w1' }),
    JSON.stringify({ type: 'wipe', lines: ['l1'] }),
    JSON.stringify({ type: 'wipe', id: 'w1', lines: 'some' }),
    JSON.stringify({ type: 'wipe', id: 'w1', lines: [123] }),
    JSON.stringify({ type: 'job', id: 't1', status: 'done' }),
    JSON.stringify({ type: 'job', id: 't1', status: 'running', summary: 'x' }),
    JSON.stringify({ type: 'job', id: '', status: 'done', summary: 'x' }),
    JSON.stringify({ type: 'job', id: 't1', status: 'done', summary: 'x', at: 'now' }),
  ];
  for (const raw of malformed) {
    assert.equal(parseNeed(raw), null, `malformed line ignored: ${raw}`);
  }
});
