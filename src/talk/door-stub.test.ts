// The stub of her door (door-stub.ts) on its own: the sound road, its counts, and each route of the flows' script
// (FLOWS-SLICE-1 section 5) with its 409. In step mode, as the cloud flows run it, on a raw line that sends what the phone sends.
// Made-up data only.
//   node --test src/talk/door-stub.test.ts
/// <reference types="node" />
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { THINGS } from './held-stub.ts';
import { PROTOCOL } from './lines.ts';
import type { ToHer } from './lines.ts';
import type { NeedToHer } from './needs.ts';
import { FRAME_BYTES, H1, S1, makeStub } from './door-stub.ts';
import type { TurnCount } from './door-stub.ts';

const ID = 'made-up-id.access', SECRET = 'made-up-secret', ZONE = 'Europe/Lisbon';
type Counts = { lines: number; refused: number; unanswered: number; busy: number; turns: TurnCount[]; brain?: unknown[]; holds?: unknown[] };
type Got = { type?: string; state?: string; id?: number; text?: string; code?: string; made?: number; sent?: number; binary?: number; abilities?: string[]; things?: { id: string; result?: { says: string } }[] };
type RawSocket = { binaryType: string; send(d: string | Uint8Array): void; close(): void; addEventListener(type: 'open' | 'close' | 'message', f: (e: { data?: unknown; code?: number }) => void): void };
const RAW = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => RawSocket;
const FRAME = Buffer.alloc(FRAME_BYTES, 0x22);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async <T>(get: () => T | undefined | Promise<T | undefined>, what: string, ms = 5000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) { const v = await get(); if (v !== undefined) return v; if (Date.now() > end) assert.fail(what); await sleep(10); }
};
const name = (l: Got) => (l.binary !== undefined ? 'binary' : l.type === 'state' ? `state ${l.state}` : l.type === 'audio' ? `audio ${l.id}` : l.type === 'error' ? `error ${l.code}` : `${l.type}`);
const words = (got: Got[], from = 0) => got.slice(from).filter((l) => l.binary === undefined && l.type !== 'audio').map(name);

// a stub in step mode on a free port; its routes; phones on it (a raw line each), closed at the end of the test
async function stubOn(t: TestContext, waitMs?: number) {
  const lines: string[] = [], stub = makeStub({ clientId: ID, clientSecret: SECRET, step: true, waitMs, log: (l) => lines.push(l) });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const port = (stub.server.address() as AddressInfo).port, raws: RawSocket[] = [];
  t.after(async () => { raws.forEach((s) => s.close()); await stub.close(); });
  const get = async (p: string) => { const r = await fetch(`http://127.0.0.1:${port}${p}`); return { status: r.status, json: await r.json() }; };
  const counts = async () => (await get('/counts')).json as Counts;
  const brain = async (method: 'GET' | 'POST', body?: object, headers: Record<string, string> = { 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': SECRET }) => { const r = await fetch(`http://127.0.0.1:${port}/companion/brain`, { method, headers, body: body && JSON.stringify(body) }); return { status: r.status, json: await r.json() }; };
  const thing = async (file: string, headers: Record<string, string> = { 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': SECRET }) => { const r = await fetch(`http://127.0.0.1:${port}/companion/thing/${file}`, { headers }); return [r.status, r.headers.get('content-type'), (await r.arrayBuffer()).byteLength > 0]; };
  async function phone() {
    const got: Got[] = [], s = new RAW(`ws://127.0.0.1:${port}/companion/voice`, { protocols: [PROTOCOL], headers: { 'CF-Access-Client-Id': ID, 'CF-Access-Client-Secret': SECRET } });
    s.binaryType = 'arraybuffer';
    s.addEventListener('message', (e) => got.push(typeof e.data === 'string' ? JSON.parse(e.data) : { binary: (e.data as ArrayBuffer).byteLength }));
    const closed = new Promise<number | undefined>((r) => s.addEventListener('close', (e) => r(e.code)));
    raws.push(s);
    const opened = await Promise.race([new Promise<boolean>((r) => s.addEventListener('open', () => r(true))), closed.then(() => false)]);
    const send = (j: ToHer | NeedToHer) => s.send(JSON.stringify(j));
    const next = (ok: (l: Got) => boolean, from = 0) => until(() => { const i = got.findIndex((l, k) => k >= from && ok(l)); return i >= 0 ? i : undefined; }, `no fitting line came: ${got.map(name).join(', ')}`);
    return { opened, got, closed, send, next, leaves: () => s.close(), state: (st: string, from = 0) => next((l) => l.type === 'state' && l.state === st, from),
      start: () => { const from = got.length; send({ type: 'start', mode: 'here', timeZone: ZONE, out: 'earbuds', rate: 16_000 }); return from; },
      frames: (n: number, f: Uint8Array = FRAME) => { for (let i = 0; i < n; i++) s.send(f); } };
  }
  return { lines, get, counts, phone, brain, thing };
}

test('the sound road and /counts: her cue on the first turn of a line only; end after frames: H1; frames, wrongSize, late, badPlayed; /go and its 409', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.deepEqual(await counts(), { lines: 1, refused: 0, unanswered: 0, busy: 0, wayBacks: 0, programs: 0, looks: 0, turns: [] });
  assert.deepEqual(await get('/go'), { status: 409, json: { error: 'no turn waits' } });
  p.start();
  await p.state('listening');
  assert.deepEqual(p.got.map(name), ['state listening', 'audio 0', 'binary'], 'her listening, then her cue: audio id 0 and its piece');
  p.frames(3);
  p.frames(1, Buffer.alloc(100));                            // a frame of the wrong size
  p.send({ type: 'end' });
  p.frames(2);                                               // late: after his end
  await p.state('thinking');
  assert.deepEqual(p.got.slice(3).map(name), ['heard', 'state thinking']);
  assert.equal(p.got[3].text, H1);
  assert.deepEqual(await get('/go'), { status: 200, json: { turn: 1, step: 'sentences' } });
  [1, 0, 9].forEach((id) => p.send({ type: 'played', id }));   // 0 and 9 are bad: below 1, above made
  assert.deepEqual(await get('/go'), { status: 200, json: { turn: 1, step: 'done' } });
  await p.next((l) => l.type === 'done');
  const two = p.start();
  await p.state('listening', two);
  assert.deepEqual(p.got.slice(two).map(name), ['state listening'], 'no cue on the second turn of a line');
  p.frames(1);
  p.send({ type: 'stop', played: 0 });                                  // he stops her listening: done at once
  p.frames(1);                                               // late: after his stop, before his next start
  assert.deepEqual((await get('/wait?frames=2&turn=2')).status, 200);
  const c = await counts();
  assert.deepEqual(c.turns, [
    { made: 3, pieces: 4, played: 1, stopped: false, badPlayed: 2, cue: true, ended: 'done', ear: 'sound', start: { rate: 16_000, out: 'earbuds', timeZone: ZONE }, frames: 6, wrongSize: 1, late: 2, afterMark: { frames: 0, played: 0 } },
    { made: 0, pieces: 0, played: 0, stopped: true, badPlayed: 0, cue: false, ended: 'done', ear: null, start: { rate: 16_000, out: 'earbuds', timeZone: ZONE }, frames: 2, wrongSize: 0, late: 1, afterMark: { frames: 0, played: 0 } },
  ]);
  assert.deepEqual([c.lines, c.busy], [1, 0]);
});

test('the heard text: the ear of the text, and late from his first played on', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  p.start();
  await p.state('listening');
  p.send({ type: 'heard', text: 'is the glaze dry', final: true, ear: 'keyboard' });
  await p.state('thinking');
  await get('/go');
  p.send({ type: 'played', id: 1 });
  p.frames(1);                                               // late: after his first played
  await get('/go');
  await p.next((l) => l.type === 'done');
  await get('/wait?frames=1');
  const [turn] = (await counts()).turns;
  assert.deepEqual([turn.ear, turn.made, turn.frames, turn.late], ['keyboard', 3, 1, 1]);
});

test('/hear: her ear ends his turn (heard H1, thinking), her answer waits for /go; ?answer=slow: sentence 1 with 20 pieces, 2, 3, done; 409 when no turn listens', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.deepEqual(await get('/hear'), { status: 409, json: { error: 'no turn listens' } });
  p.start();
  await p.state('listening');
  assert.deepEqual(await get('/hear?answer=slow'), { status: 200, json: { turn: 1 } });
  await p.state('thinking');
  assert.equal(p.got.find((l) => l.type === 'heard')?.text, H1);
  assert.equal((await get('/hear')).status, 409, 'she no longer listens');
  const steps = [];
  for (let i = 0; i < 4; i++) steps.push((await get('/go')).json.step);
  assert.deepEqual(steps, ['sentence 1', 'sentence 2', 'sentence 3', 'done']);
  await p.next((l) => l.type === 'done');
  assert.equal(p.got.filter((l) => l.type === 'audio' && l.id === 1).length, 20);
  const [turn] = (await counts()).turns;
  assert.deepEqual([turn.made, turn.pieces, turn.ear, turn.ended], [3, 22, 'sound', 'done']);
  const two = p.start();
  await p.state('listening', two);
  await get('/hear');
  assert.deepEqual((await get('/go')).json.step, 'sentences', 'her normal answer');
});

test('/quiet: her ear gives the turn up with no words: error empty, idle; end with no frame: the same; 409 when no turn listens', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.equal((await get('/quiet')).status, 409);
  p.start();
  await p.state('listening');
  assert.deepEqual(await get('/quiet'), { status: 200, json: { turn: 1 } });
  await p.next((l) => l.type === 'error');
  assert.deepEqual(words(p.got), ['state listening', 'error empty', 'state idle']);
  assert.equal((await get('/quiet')).status, 409, 'the turn is over');
  const two = p.start();
  await p.state('listening', two);
  p.send({ type: 'end' });
  await p.next((l) => l.type === 'error', two);
  assert.deepEqual(words(p.got, two), ['state listening', 'error empty', 'state idle']);
  assert.deepEqual((await counts()).turns.map((x) => [x.ended, x.ear]), [['empty', 'sound'], ['empty', 'sound']]);
});

test('/fail: ears at once; brain, plan_limit and any other word after heard H1 and thinking; voice with sentence S1 and no sound; each then idle; 409', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.equal((await get('/fail?code=brain')).status, 409, 'no turn listens');
  p.start();
  await p.state('listening');
  assert.deepEqual(await get('/fail'), { status: 409, json: { error: 'no code' } });
  const want: Record<string, string[]> = {
    ears: ['error ears'], brain: ['heard', 'state thinking', 'error brain'], plan_limit: ['heard', 'state thinking', 'error plan_limit'],
    voice: ['heard', 'state thinking', 'sentence', 'error voice'], zzz: ['heard', 'state thinking', 'error zzz'],
  };
  let from = 0;
  for (const [code, lines] of Object.entries(want)) {
    if (from) { from = p.start(); await p.state('listening', from); }
    assert.deepEqual(await get(`/fail?code=${code}`), { status: 200, json: { turn: (await counts()).turns.length, code } });
    const e = await p.next((l) => l.type === 'error', from);
    await p.state('idle', e);
    assert.deepEqual(words(p.got, from).slice(1), [...lines, 'state idle'], code);
    from = p.got.length;
  }
  const voice = p.got.filter((l) => l.type === 'sentence' || (l.type === 'error' && l.code === 'voice'));
  assert.deepEqual(voice.map((l) => [l.type, l.text ?? l.made, l.sent]), [['sentence', S1, undefined], ['error', 1, 0]], 'S1 with no sound: made 1, sent 0');
  assert.equal(p.got.some((l) => l.type === 'audio' && l.id! >= 1), false);
  assert.deepEqual((await counts()).turns.map((x) => x.ended), ['ears', 'brain', 'plan_limit', 'voice', 'zzz']);
});

test('/deaf: the next n starts get no answer, the line stays open; 409', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.equal((await get('/deaf?starts=x')).status, 409);
  assert.equal((await get('/deaf?starts=-1')).status, 409);
  assert.deepEqual(await get('/deaf?starts=1'), { status: 200, json: { starts: 1 } });
  p.start();
  await sleep(200);
  assert.deepEqual(p.got, [], 'no answer');
  assert.deepEqual([(await counts()).unanswered, (await counts()).turns.length], [1, 0]);
  const two = p.start();
  await p.state('listening', two);
  assert.equal((await counts()).lines, 1, 'the same line');
});

test('/drop: every open line is destroyed now, with no close frame; her turn on it is stopped; 409 when no line is open', async (t) => {
  const { get, counts, phone } = await stubOn(t);
  assert.deepEqual(await get('/drop'), { status: 409, json: { error: 'no line is open' } });
  const a = await phone(), b = await phone();
  a.start();
  await a.state('listening');
  assert.deepEqual(await get('/drop'), { status: 200, json: { dropped: 2 } });
  assert.deepEqual([await a.closed, await b.closed], [1006, 1006], 'no close frame');
  const turn = await until(async () => { const [x] = (await counts()).turns; return x?.ended ? x : undefined; }, 'her turn did not end');
  assert.deepEqual([turn.stopped, turn.ended], [true, 'done']);
});

test('/refuse: while on, every try to open a line is destroyed at the upgrade; 409', async (t) => {
  const { get, counts, phone } = await stubOn(t);
  assert.equal((await get('/refuse?on=2')).status, 409);
  assert.deepEqual(await get('/refuse?on=1'), { status: 200, json: { refuse: true } });
  assert.equal((await phone()).opened, false);
  assert.deepEqual([(await counts()).refused, (await counts()).lines], [1, 0]);
  assert.deepEqual(await get('/refuse?on=0'), { status: 200, json: { refuse: false } });
  assert.equal((await phone()).opened, true);
  assert.equal((await counts()).lines, 1);
});

test('/busy: while on, every start gets error busy; 409', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.equal((await get('/busy')).status, 409);
  assert.deepEqual(await get('/busy?on=1'), { status: 200, json: { busy: true } });
  p.start();
  await p.next((l) => l.type === 'error');
  assert.deepEqual(words(p.got), ['error busy']);
  assert.deepEqual([(await counts()).busy, (await counts()).turns.length], [1, 0]);
  await get('/busy?on=0');
  const two = p.start();
  await p.state('listening', two);
});

test('a turn whose line the phone gives up before a sound of his was in it is no turn of his: it asks for it anew on its next line. With one sound in it, it stays', async (t) => {
  const { counts, phone } = await stubOn(t), turns = async () => (await counts()).turns;
  const one = await phone();
  one.start(); await one.state('listening');
  assert.equal((await turns()).length, 1);
  one.leaves(); await until(async () => ((await turns()).length === 0 ? true : undefined), 'an empty turn stayed when its line went');
  const two = await phone();
  two.start(); await two.state('listening'); two.frames(1);
  await until(async () => ((await turns())[0]?.frames === 1 ? true : undefined), 'his sound did not come');
  two.leaves(); await until(async () => ((await turns())[0]?.stopped ? true : undefined), 'the line that went did not end his turn');
  assert.equal((await turns()).length, 1);
});

test('/hold-done: after a stop in her answer her done waits for /go, and a start before it gets busy; off: done at once; 409', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  assert.equal((await get('/hold-done?on=yes')).status, 409);
  assert.deepEqual(await get('/hold-done?on=1'), { status: 200, json: { holdDone: true } });
  p.start();
  await p.state('listening');
  await get('/hear?answer=slow');
  await get('/go');
  await p.state('speaking');
  const at = p.got.length;
  p.send({ type: 'stop', played: 0 });
  p.start();                                                 // her brain still ends the old answer
  await p.next((l) => l.type === 'error', at);
  await sleep(100);
  assert.deepEqual(words(p.got, at), ['state idle', 'error busy'], 'her done waits');
  assert.deepEqual(await get('/go'), { status: 200, json: { turn: 1, step: 'done' } });
  await p.next((l) => l.type === 'done', at);
  const two = p.start();
  await p.state('listening', two);
  assert.deepEqual([(await counts()).busy, (await counts()).turns[0].stopped], [1, true]);
  await get('/hold-done?on=0');
  await get('/hear?answer=slow');
  await get('/go');
  await p.state('speaking', two);
  const at2 = p.got.length;
  p.send({ type: 'stop', played: 0 });
  await p.next((l) => l.type === 'done', at2);
  assert.deepEqual(words(p.got, at2), ['state idle', 'done', 'state idle'], 'off: her done at once');
  assert.equal((await get('/go')).status, 409);
});

test('/mark: the frames and the played sentences after it are counted apart (/wait framesAfterMark, playedAfterMark)', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  p.start();
  await p.state('listening');
  p.frames(2);
  await get('/wait?frames=2&turn=1');
  assert.deepEqual(await get('/mark'), { status: 200, json: {} });
  p.frames(3);
  p.send({ type: 'end' });
  await get('/go');
  p.send({ type: 'played', id: 1 });
  p.send({ type: 'played', id: 2 });
  p.send({ type: 'played', id: 2 });
  assert.deepEqual(await get('/wait?framesAfterMark=3&turn=1'), { status: 200, json: { framesAfterMark: 3 } });
  assert.deepEqual(await get('/wait?playedAfterMark=2&turn=1'), { status: 200, json: { playedAfterMark: 2 } });
  const [turn] = (await counts()).turns;
  assert.deepEqual([turn.frames, turn.played, turn.afterMark], [5, 2, { frames: 3, played: 2 }]);
});

test('/wait: 200 when the count has reached n, 408 after its limit; 409 for an ask that cannot be', async (t) => {
  const { get, phone } = await stubOn(t, 300), p = await phone();
  for (const q of ['', '?frames=x', '?nothing=1', '?frames=1&turn=0', '?frames=1&turn=x']) assert.equal((await get(`/wait${q}`)).status, 409, q);
  assert.deepEqual(await get('/wait?lines=1'), { status: 200, json: { lines: 1 } });
  p.start();
  await p.state('listening');
  assert.deepEqual(await get('/wait?turns=1'), { status: 200, json: { turns: 1 } });
  const waiting = get('/wait?frames=50&turn=1');
  await sleep(50);
  p.frames(50);
  assert.deepEqual(await waiting, { status: 200, json: { frames: 50 } });
  assert.deepEqual(await get('/wait?played=1'), { status: 408, json: { error: 'played is 0, not 1' } });
  assert.deepEqual(await get('/wait?frames=1&turn=2'), { status: 408, json: { error: 'frames is 0, not 1' } }, 'a turn that has not come counts 0');
});

test('/companion/brain: who thinks for her, by the token headers alone; his choice of one word or both, for his day or kept; 400 for a word that stands nowhere, 409 for the one that sleeps. /brain names it on every line, and /counts has what he chose', async (t) => {
  const { get, counts, phone, brain } = await stubOn(t), stands = async () => { const { now, pick } = (await brain('GET')).json; return [now.brain, now.effort, pick && pick.until === null]; };
  for (const method of ['GET', 'POST'] as const) assert.equal((await brain(method, method === 'POST' ? { brain: 'sonnet' } : undefined, {})).status, 403);
  assert.deepEqual(await stands(), ['opus', 'low', null]);
  const all: [body: object, status: number, is: unknown[]][] = [[{ brain: 'sonnet' }, 200, ['sonnet', 'low', false]], [{ effort: 'max' }, 200, ['sonnet', 'max', false]], [{ brain: 'haiku', effort: 'low', keep: true }, 200, ['haiku', 'low', true]], [{ brain: 'gone' }, 400, ['haiku', 'low', true]],
    [{ brain: 'sonnet', effort: 'gone' }, 400, ['haiku', 'low', true]], [{}, 400, ['haiku', 'low', true]], [{ brain: 'own' }, 409, ['haiku', 'low', true]], [{ usual: true }, 200, ['opus', 'low', null]]];
  for (const [body, status, is] of all) { const r = await brain('POST', body); assert.deepEqual([r.status, await stands()], [status, is], JSON.stringify(body)); if (status === 200) assert.deepEqual(r.json, (await brain('GET')).json, 'it answers as the question does'); }
  assert.deepEqual((await counts()).brain, all.map(([body]) => body));
  const a = await phone();
  assert.equal((await get('/brain')).status, 409);
  assert.deepEqual(await get('/brain?on=1'), { status: 200, json: { brain: true } });
  const b = await phone();
  for (const p of [a, b]) assert.deepEqual(p.got[await p.next((l) => l.type === 'hello')], { type: 'hello', abilities: ['talk', 'brain'] });
  await get('/reset');
  assert.deepEqual([(await counts()).brain, (await phone()).got], [undefined, []]);
});

test('/holds: her first line names it, and right behind it comes what she holds; his touch counts once under its number, and every line hears the new list; the two files of a page come by the token headers alone, for as long as it stands in the list', async (t) => {
  const { get, counts, phone, thing } = await stubOn(t), a = await phone(), all = THINGS.map((x) => x.id);
  assert.equal((await get('/holds')).status, 409);
  assert.equal((await thing('H4/page.html'))[0], 404, 'she does not name it yet');
  assert.deepEqual(await get('/holds?on=1'), { status: 200, json: { holds: true } });
  const b = await phone(), from = [0, 0], lists = () => Promise.all([a, b].map(async (p, i) => { const at = await p.next((l) => l.type === 'holds', from[i]); from[i] = at + 1; return p.got[at].things!; })), first = await lists();
  for (const [i, p] of [a, b].entries()) assert.deepEqual([p.got[from[i] - 2], first[i].map((x) => x.id)], [{ type: 'hello', abilities: ['talk', 'holds'] }, all]);
  const act = async (n: number, on: string, does: 'yes' | 'undo' | 'back' | 'gone') => { a.send({ type: 'act', n, on, does }); const [x, y] = await lists(); assert.deepEqual(x, y); return x; }, says = (x: Got['things'], id: string) => x?.find((t) => t.id === id)?.result?.says;
  assert.equal(says(await act(1, 'H6', 'yes'), 'H6'), 'It’s in.');
  assert.equal(says(await act(1, 'H6', 'yes'), 'H6'), 'It’s in.');
  assert.equal(says(await act(2, 'H6', 'undo'), 'H6'), 'Taken back.');
  await get('/holds?no=Not%20today.');
  assert.equal(says(await act(3, 'H6', 'back'), 'H6'), 'Not today.');
  assert.deepEqual([await thing('H4/look.jpg'), await thing('H4/page.html')], [[200, 'image/jpeg', true], [200, 'text/html; charset=utf-8', true]]);
  assert.deepEqual([(await thing('H4/page.html', {}))[0], (await thing('H6/page.html'))[0], (await thing('H4/other.html'))[0]], [403, 404, 404]);
  assert.deepEqual((await act(4, 'H4', 'gone')).map((x) => x.id), all.filter((id) => id !== 'H4'));
  assert.equal((await thing('H4/page.html'))[0], 404, 'it is gone with its thing');
  assert.deepEqual((await counts()).holds, [{ n: 1, on: 'H6', does: 'yes' }, { n: 2, on: 'H6', does: 'undo' }, { n: 3, on: 'H6', does: 'back' }, { n: 4, on: 'H4', does: 'gone' }]);
  await get('/reset');
  assert.deepEqual([(await counts()).holds, (await phone()).got], [undefined, []]);
});

test('/reset: the counts and the switches back to zero; every line closed', async (t) => {
  const { get, counts, phone } = await stubOn(t), p = await phone();
  p.start();
  await p.state('listening');
  for (const q of ['/deaf?starts=2', '/busy?on=1', '/hold-done?on=1', '/mark', '/refuse?on=1']) assert.equal((await get(q)).status, 200, q);
  await phone();                                             // refused
  assert.deepEqual(await get('/reset'), { status: 200, json: {} });
  assert.equal(await p.closed, 1000, 'closed with a close frame');
  assert.deepEqual(await counts(), { lines: 0, refused: 0, unanswered: 0, busy: 0, wayBacks: 0, programs: 0, looks: 0, turns: [] });
  const q = await phone();
  assert.equal(q.opened, true, 'refuse is off');
  q.start();
  await q.state('listening');                                // deaf and busy are off
  q.frames(1);
  await get('/wait?frames=1&turn=1');
  assert.deepEqual((await counts()).turns[0].afterMark, { frames: 0, played: 0 }, 'mark is off');
  await get('/hear?answer=slow');
  await get('/go');
  await q.state('speaking');
  const at = q.got.length;
  q.send({ type: 'stop', played: 0 });
  await q.next((l) => l.type === 'done', at);                // hold-done is off
});
