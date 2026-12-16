// The shell's logic (shell.ts): the state shown for each line of her talk, and when `played` goes out.
// On a scripted fake line (her lines one by one), then against the stub of her door (door-stub.ts, real sockets, real time; a
// fake player that plays each piece for its real length). Made-up data only.
//   node --test src/shell/shell.test.ts
/// <reference types="node" />
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { ToHer } from '../talk/lines.ts';
import type { Connect, LineSocket, Piece } from '../talk/talk-line.ts';
import { S1, S2, makeStub } from '../talk/door-stub.ts';
import type { TurnCount } from '../talk/door-stub.ts';
import { addressOk, makeShell, tidyDoor, wav } from './shell.ts';
import type { Player, Screen, Shell } from './shell.ts';

const DOOR = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

// the scripted fake line: her lines on demand, what the phone sent, every screen, and what the player was told
function fake() {
  const sent: ToHer[] = [], screens: Screen[] = [], starts: Piece[] = [];
  let halts = 0, sock: LineSocket | null = null;
  const connect: Connect = () => (sock = { binaryType: 'blob', onopen: null, onmessage: null, onerror: null, onclose: null,
    send: (d) => { sent.push(JSON.parse(d)); }, close: () => sock?.onclose?.() });
  const player: Player = { start: (p) => { starts.push(p); }, halt: () => { halts++; } };
  const shell = makeShell({ door: DOOR, connect, player, show: (s) => screens.push(s) });
  const s = () => { assert.ok(sock); return sock; };
  s().onopen?.();
  const her = (j: object) => s().onmessage?.({ data: JSON.stringify(j) });
  const piece = (id: number, seq = 1) => { her({ type: 'audio', id, seq, sampleRate: 24_000 }); s().onmessage?.({ data: new ArrayBuffer(480) }); };
  const shown = () => screens.at(-1)?.state;
  const sentOf = <K extends ToHer['type']>(type: K) => sent.filter((j): j is Extract<ToHer, { type: K }> => j.type === type);
  return { shell, sent, screens, starts, halts: () => halts, her, piece, shown, sentOf, drop: () => s().onclose?.() };
}

test('a typed turn: the state shown for each of her lines, his line and her sentences; speaking until her sound has played', () => {
  const f = fake();
  assert.deepEqual(f.screens.at(-1), { line: 'open', state: 'idle', his: '', her: [] });
  assert.equal(f.shell.talk(), true);
  assert.deepEqual(f.sent, [{ type: 'start', mode: 'here', timeZone: ZONE, out: 'unknown' }]);
  f.her({ type: 'state', state: 'listening' });
  assert.equal(f.shown(), 'listening');
  assert.equal(f.shell.send('how is the kiln'), true);
  assert.deepEqual(f.sent.at(-1), { type: 'heard', text: 'how is the kiln', final: true, ear: 'keyboard' });
  f.her({ type: 'heard', text: 'how is the kiln' });
  f.her({ type: 'state', state: 'thinking' });
  assert.deepEqual([f.shown(), f.screens.at(-1)?.his], ['thinking', 'how is the kiln']);
  f.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false });
  f.her({ type: 'state', state: 'speaking' });
  f.piece(1);
  f.her({ type: 'sentence', id: 2, text: 'The glaze is dry.', filler: false });
  f.piece(2);
  assert.deepEqual(f.starts.map((p) => p.id), [1], 'one piece plays at a time');
  f.her({ type: 'done', made: 2, sent: 2, played: 0 });
  f.her({ type: 'state', state: 'idle' });
  assert.deepEqual([f.shown(), f.screens.at(-1)?.her], ['speaking', ['Two pots are left.', 'The glaze is dry.']], 'her line is idle, her sound still plays');
  assert.deepEqual(f.sentOf('played'), [], 'nothing is reported before the player says so');
  f.shell.ended(f.starts[0]);
  assert.deepEqual([f.sentOf('played'), f.starts.map((p) => p.id), f.shown()], [[{ type: 'played', id: 1 }], [1, 2], 'speaking']);
  f.shell.ended(f.starts[0]);                              // a second end for the same piece
  assert.deepEqual([f.sentOf('played').length, f.starts.length, f.halts(), f.shown()], [1, 2, 0, 'speaking'], 'a second end does nothing');
  f.shell.ended(f.starts[1]);
  assert.deepEqual([f.sentOf('played').map((j) => j.id), f.shown()], [[1, 2], 'idle']);
  f.shell.ended(f.starts[1]);                              // an end with nothing playing
  assert.equal(f.sentOf('played').length, 2);
  const states = f.screens.map((s) => s.state).filter((x, i, a) => x !== a[i - 1]);
  assert.deepEqual(states, ['idle', 'listening', 'thinking', 'speaking', 'idle']);
});

test('played: none for her start cue (and the cue is no speaking); none after his stop; his stop silences her at once', () => {
  const f = fake();
  f.shell.talk();
  f.her({ type: 'state', state: 'listening' });
  f.piece(0);                                              // her start cue
  assert.deepEqual([f.starts.length, f.shown()], [1, 'listening']);
  f.shell.ended(f.starts[0]);
  assert.deepEqual(f.sentOf('played'), [], 'the cue is no sentence');
  f.shell.send('slow');
  f.her({ type: 'state', state: 'thinking' });
  f.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false });
  f.her({ type: 'state', state: 'speaking' });
  f.piece(1); f.piece(1, 2);
  assert.equal(f.shell.stop(), true);
  assert.deepEqual([f.halts(), f.sent.at(-1)], [1, { type: 'stop', played: 0 }]);
  f.her({ type: 'state', state: 'idle' });                 // her idle at once
  assert.equal(f.shown(), 'idle');
  f.shell.ended(f.starts[1]);                              // a late end of the halted piece
  f.her({ type: 'sentence', id: 2, text: 'A second one.', filler: false });
  f.piece(2);                                              // already on the way: the core drops it
  f.her({ type: 'done', made: 2, sent: 1, played: 0 });
  f.her({ type: 'state', state: 'idle' });
  assert.deepEqual([f.sentOf('played'), f.starts.length, f.shown(), f.screens.at(-1)?.her], [[], 2, 'idle', ['Two pots are left.']]);
});

test('a closed line: her sound stops, the screen shows idle and the closed line; talk over her last answer stops its sound', () => {
  const f = fake();
  f.shell.talk();
  f.her({ type: 'state', state: 'listening' });
  f.shell.send('how is the kiln');
  f.her({ type: 'state', state: 'speaking' });
  f.piece(1);
  f.her({ type: 'done' });
  f.her({ type: 'state', state: 'idle' });
  assert.equal(f.shown(), 'speaking');
  assert.equal(f.shell.talk(), true, 'her turn has ended: the next start goes');
  assert.deepEqual([f.halts(), f.shown(), f.sent.at(-1)?.type], [1, 'idle', 'start']);
  f.shell.ended(f.starts[0]);
  assert.deepEqual(f.sentOf('played'), [], 'a piece he talked over was not played to its end');
  f.her({ type: 'state', state: 'listening' });
  f.shell.send('and the glaze');
  f.her({ type: 'state', state: 'speaking' });
  f.piece(1);
  f.drop();
  assert.deepEqual([f.halts(), f.screens.at(-1)], [2, { line: 'closed', state: 'idle', his: '', her: [] }]);
  f.shell.close();
  const n = f.screens.length;
  f.her({ type: 'state', state: 'listening' });
  assert.equal(f.screens.length, n, 'a closed shell draws nothing more');
});

test('talk while a turn runs: the start is refused; nothing is halted, sent or drawn, and her sound plays on', () => {
  const f = fake();
  f.shell.talk();
  f.her({ type: 'state', state: 'listening' });
  f.shell.send('how is the kiln');
  f.her({ type: 'state', state: 'speaking' });
  f.piece(1); f.piece(1, 2);
  const sent = f.sent.length, screens = f.screens.length;
  assert.equal(f.shell.talk(), false);
  assert.deepEqual([f.halts(), f.sent.length, f.screens.length, f.starts.length], [0, sent, screens, 1]);
  f.shell.ended(f.starts[0]);
  assert.deepEqual(f.starts.map((p) => [p.id, p.seq]), [[1, 1], [1, 2]], 'her next piece plays: the queue is whole');
});

test('wav: a 44-byte header for 16-bit mono PCM at her rate, then her samples', () => {
  const pcm = new Int16Array([0, 1000, -1000, 32767]).buffer, out = wav(pcm, 24_000), d = new DataView(out.buffer);
  const tag = (at: number) => String.fromCharCode(...out.slice(at, at + 4));
  assert.deepEqual([tag(0), d.getUint32(4, true), tag(8), tag(12), d.getUint32(16, true)], ['RIFF', 36 + 8, 'WAVE', 'fmt ', 16]);
  assert.deepEqual([d.getUint16(20, true), d.getUint16(22, true), d.getUint32(24, true), d.getUint32(28, true), d.getUint16(32, true), d.getUint16(34, true)],
    [1, 1, 24_000, 48_000, 2, 16]);
  assert.deepEqual([tag(36), d.getUint32(40, true), out.length], ['data', 8, 52]);
  assert.deepEqual([...new Int16Array(out.slice(44).buffer)], [0, 1000, -1000, 32767]);
});

test('the address: https for her door; plain http only for 127.0.0.1 or localhost', () => {
  for (const a of ['https://door.example', 'https://door.example/', 'https://door.example:8443', 'http://127.0.0.1:8787', 'http://localhost:8787/', 'http://127.0.0.1'])
    assert.equal(addressOk(a), true, a);
  for (const a of ['http://door.example', 'http://127.0.0.1.door.example', 'http://localhost.example:80', 'ws://127.0.0.1:8787', 'door.example', 'https://', 'https://door example', '', 'https://door.example:abc', 'https://door.example:99999', 'https://[bad', 'https://door..example', 'https://door.example%'])
    assert.equal(addressOk(a), false, a);
});

test('what he pastes becomes a door: signs around it, a missing https://, a path behind it, whole header lines', () => {
  const want = { address: 'https://door.example', clientId: 'made-up-id', clientSecret: 'made-up-secret' };
  for (const d of [
    { address: ' Door.example ', clientId: ' made-up-id\n', clientSecret: '"made-up-secret"' },
    { address: 'https://door.example/companion?x=1#y', clientId: 'CF-Access-Client-Id: made-up-id', clientSecret: 'cf-access-client-secret: made-up-secret' },
    { address: '\u200bHttps://door.example/', clientId: 'CF-Access-Client-Id: made-up-id CF-Access-Client-Secret: made-up-secret', clientSecret: '' },
  ]) assert.deepEqual(tidyDoor(d), want);
  assert.deepEqual(tidyDoor({}), { address: '', clientId: '', clientSecret: '' });
  assert.deepEqual(tidyDoor({ address: 'http://127.0.0.1:8787', clientId: 'a', clientSecret: 'b', push: true }), { address: 'http://127.0.0.1:8787', clientId: 'a', clientSecret: 'b', push: true });
});

// against the stub: the shell on Node's own WebSocket (it takes headers, as React Native's does)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async <T>(get: () => T | undefined | Promise<T | undefined>, what: string, ms = 5000): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) { const v = await get(); if (v !== undefined) return v; if (Date.now() > end) assert.fail(what); await sleep(10); }
};
// stage A's four counts of a turn (section 5 adds more fields; they have their own tests in door-stub.test.ts)
const four = (c: TurnCount) => ({ made: c.made, pieces: c.pieces, played: c.played, stopped: c.stopped });
type Ws = LineSocket & { addEventListener(type: 'message', f: (e: { data: unknown }) => void): void };
const WS = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => Ws;

test('on the stub: listening, thinking, speaking, idle in that order; her sentences; one played a sentence; stop: idle at once', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const counts = async () => ((await (await fetch(`${address}/counts`)).json()) as { turns: TurnCount[] }).turns.map(four);
  const screens: Screen[] = [], raw: string[] = [];
  let playing: ReturnType<typeof setTimeout> | undefined, starts = 0;
  const player: Player = {   // plays each piece for its real length (16-bit mono: 2 bytes a sample)
    start: (p) => { starts++; playing = setTimeout(() => shell.ended(p), (1000 * p.pcm.byteLength) / 2 / p.sampleRate); },
    halt: () => clearTimeout(playing),
  };
  const connect: Connect = (url, protocols, headers) => {
    const s = new WS(url, { protocols, headers });
    s.addEventListener('message', (e) => { if (typeof e.data === 'string') raw.push(JSON.parse(e.data).type); });
    return s;
  };
  const shell = makeShell({ door: { ...DOOR, address }, connect, player, show: (s) => screens.push(s) });
  t.after(async () => { shell.close(); clearTimeout(playing); await stub.close(); });
  const seen = (state: string, from = 0) => until(() => (screens.slice(from).some((s) => s.state === state) ? true : undefined), `no ${state} shown`);

  await until(() => (screens.at(-1)?.line === 'open' ? true : undefined), 'the line did not open');
  assert.equal(shell.talk(), true);
  await seen('listening');
  assert.equal(shell.send('how is the kiln'), true);
  await until(() => (raw.includes('done') && screens.at(-1)?.state === 'idle' ? true : undefined), 'her sound did not end', 8000);   // 4 s of sound
  const states = screens.map((s) => s.state).filter((x, i, a) => x !== a[i - 1]);
  assert.deepEqual(states, ['idle', 'listening', 'thinking', 'speaking', 'idle']);
  assert.deepEqual([screens.at(-1)?.his, screens.at(-1)?.her.join(' ')], ['how is the kiln', `${S1} ${S2}`]);
  assert.deepEqual(await until(async () => { const c = (await counts()).at(-1); return c?.played === 3 ? c : undefined; }, 'the stub did not count 3 played'),
    { made: 3, pieces: 4, played: 3, stopped: false });

  const from = screens.length;
  raw.length = 0;
  assert.equal(shell.talk(), true);
  await seen('listening', from);
  shell.send('slow');
  await until(() => (screens.at(-1)?.state === 'speaking' && starts === 6 ? true : undefined), 'her slow answer did not start');   // 6: her start cue, her 4 pieces, her first slow piece
  await sleep(300);                                        // in the middle of her first piece (her second sentence comes after 1 s)
  assert.equal(shell.stop(), true);
  const at = screens.length, stopped = Date.now();
  await seen('idle', at);
  assert.ok(Date.now() - stopped < 200, 'idle at once');
  await until(() => (raw.includes('done') ? true : undefined), 'her done did not come');
  await sleep(200);
  assert.deepEqual([...new Set(screens.slice(at).map((s) => s.state))], ['idle'], 'nothing but idle after his stop');
  assert.deepEqual([screens.at(-1)?.state, screens.at(-1)?.her, starts], ['idle', [S1], 6]);
  assert.deepEqual((await counts()).at(-1), { made: 1, pieces: 20, played: 0, stopped: true }, 'a sentence he stopped was not reported as played');
});

// the stub in step mode (her turn waits after each state until GET /go), and phones on it: a shell each, with the fake player
async function stepStub(t: TestContext) {
  const lines: string[] = [], stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, step: true, log: (l) => lines.push(l) });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`, shells: Shell[] = [];
  t.after(async () => { shells.forEach((s) => s.close()); await stub.close(); });
  const get = async (p: '/go' | '/counts') => { const r = await fetch(`${address}${p}`); return { status: r.status, json: await r.json() }; };
  const counts = async () => ((await get('/counts')).json.turns as TurnCount[]).map(four);
  async function phone() {
    const screens: Screen[] = [], raw: string[] = [], ended: Piece[] = [];   // raw: her lines as they came (a state line as its state; her sound as 'binary'); ended: the pieces played to their end
    let playing: ReturnType<typeof setTimeout> | undefined;
    const player: Player = { start: (p) => { playing = setTimeout(() => { ended.push(p); shell.ended(p); }, (1000 * p.pcm.byteLength) / 2 / p.sampleRate); }, halt: () => clearTimeout(playing) };
    const connect: Connect = (url, protocols, headers) => {
      const s = new WS(url, { protocols, headers });
      s.addEventListener('message', (e) => { const j = typeof e.data === 'string' ? JSON.parse(e.data) : { type: 'binary' }; raw.push(j.type === 'state' ? j.state : j.type); });
      return s;
    };
    const shell = makeShell({ door: { ...DOOR, address }, connect, player, show: (s) => screens.push(s) });
    shells.push(shell);
    const shown = () => screens.at(-1);
    const seen = (state: string, from = 0) => until(() => (screens.slice(from).some((s) => s.state === state) ? true : undefined), `no ${state} shown`);
    await until(() => (shown()?.line === 'open' ? true : undefined), 'the line did not open');
    return { shell, screens, raw, ended, shown, seen };
  }
  return { lines, get, counts, phone };
}

test('step mode: each state holds until GET /go; speaking holds after her sound until her idle; the count; 409 when no turn waits', async (t) => {
  const { get, counts, phone } = await stepStub(t), p = await phone();
  assert.equal(p.shell.talk(), true);
  await p.seen('listening');
  assert.equal(p.shell.send('how is the kiln'), true);
  await p.seen('thinking');
  await until(() => (p.ended.some((x) => x.id === 0) ? true : undefined), 'her start cue did not play');   // its end redraws the screen
  const n = p.screens.length;
  await sleep(300);
  assert.deepEqual([p.screens.length, p.shown()?.state, p.shown()?.his, p.shown()?.her], [n, 'thinking', 'how is the kiln', []], 'thinking holds: nothing changes for 300 ms');
  assert.deepEqual(await get('/go'), { status: 200, json: { turn: 1, step: 'sentences' } });
  await until(() => (p.shown()?.her.length === 3 ? true : undefined), 'her sentences did not come');
  assert.deepEqual([p.shown()?.state, p.shown()?.her.join(' ')], ['speaking', `${S1} ${S2}`]);
  await until(() => (p.ended.length === 5 ? true : undefined), 'her cue and four pieces did not play', 8000);
  await sleep(100);
  assert.deepEqual([p.shown()?.state, p.raw.includes('idle')], ['speaking', false], 'her sound has played; her idle has not come: speaking holds');
  assert.deepEqual(await counts(), [{ made: 3, pieces: 4, played: 2, stopped: false }], 'her last sentence is not whole before her done');
  const at = p.screens.length;
  assert.deepEqual(await get('/go'), { status: 200, json: { turn: 1, step: 'done' } });
  await p.seen('idle', at);
  assert.deepEqual(p.screens.map((s) => s.state).filter((x, i, a) => x !== a[i - 1]), ['idle', 'listening', 'thinking', 'speaking', 'idle']);
  assert.deepEqual(await until(async () => { const c = await counts(); return c[0].played === 3 ? c : undefined; }, 'her last sentence was not reported at her done'),
    [{ made: 3, pieces: 4, played: 3, stopped: false }]);
  assert.deepEqual(await get('/go'), { status: 409, json: { error: 'no turn waits' } });
});

test('step mode, her slow answer: GET /go gives her first sentence only (20 s of sound); stop in the middle of it: idle at once, her done, nothing after it, 0 played; the next turn starts', async (t) => {
  const { get, counts, phone } = await stepStub(t), p = await phone();
  p.shell.talk();
  await p.seen('listening');
  p.shell.send('slow');
  await p.seen('thinking');
  assert.deepEqual(await get('/go'), { status: 200, json: { turn: 1, step: 'sentence 1' } });
  await until(() => (p.shown()?.state === 'speaking' ? true : undefined), 'no speaking shown');
  await sleep(1500);                                       // in the middle of her sound: 1 of her 20 pieces has played to its end
  assert.deepEqual([p.shown()?.her, p.ended.length], [[S1], 2], 'her first sentence only; one piece of it has played');   // 2: her start cue and that piece
  const from = p.raw.length;
  assert.equal(p.shell.stop(), true);
  const at = p.screens.length, stopped = Date.now();
  await p.seen('idle', at);
  assert.ok(Date.now() - stopped < 200, 'idle at once');
  await until(() => (p.raw.slice(from).includes('done') ? true : undefined), 'her done did not come');
  await sleep(300);
  assert.deepEqual(p.raw.slice(from), ['idle', 'done', 'idle'], 'her idle at once, her done, nothing after it');
  assert.deepEqual([[...new Set(p.screens.slice(at).map((s) => s.state))], p.shown()?.her], [['idle'], [S1]]);
  assert.deepEqual(await counts(), [{ made: 1, pieces: 20, played: 0, stopped: true }], 'stopped in the middle of her sound: her sentence was not reported as played');
  assert.equal((await get('/go')).status, 409, 'no step waits after his stop');
  const next = p.raw.length;
  assert.equal(p.shell.talk(), true);
  await p.seen('listening', at);
  assert.equal(p.raw.slice(next).includes('error'), false, 'the next start is not busy');
});

test('step mode, a closed line while a turn waits: the turn ends, and the next start on a new line is not busy', async (t) => {
  const { lines, get, counts, phone } = await stepStub(t), p = await phone();
  p.shell.talk();
  await p.seen('listening');
  p.shell.send('how is the kiln');
  await p.seen('thinking');
  p.shell.close();
  await until(() => lines.find((l) => l === 'voice: turn done (stopped), 0 sentences, 0 sound pieces'), 'the turn did not end');
  assert.equal((await get('/go')).status, 409, 'no step waits after the line closed');
  const q = await phone();
  assert.equal(q.shell.talk(), true);
  await q.seen('listening');
  assert.equal(q.raw.includes('error'), false, 'the next start is not busy');
  assert.deepEqual(await counts(), [{ made: 0, pieces: 0, played: 0, stopped: true }, { made: 0, pieces: 0, played: 0, stopped: false }]);
});
