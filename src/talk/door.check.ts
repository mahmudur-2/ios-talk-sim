// The door scenarios: the talk line core (talk-line.ts) against a door, one set of scenarios for two doors; and the scenarios of
// his sound road (L5 1 to 7) on a raw line that sends what the phone sends: a start with its rate, 20 ms frames of 640 bytes, end, stop.
// - Her real server code, on this PC only, through a door module: a file outside this repository whose default export opens that
//   door and gives it in the shape of the stub door below (type Door). It gets the arguments after its path and the made-up values
//   of the scenarios (MADE: the client pairs, his line H1, the name of her ear, her sentences). The first turn of each line starts
//   with her start cue (audio id 0), on both doors.
// - The stub of her door (door-stub.ts), in this process: it runs everywhere, also in the cloud.
// What must come back is taken from her own tests. The phone's socket is Node's own WebSocket (it takes headers).
//   node src/talk/door.check.ts <door module> [its arguments]     her real code (no argument, as in the cloud: one skip line)
//   node src/talk/door.check.ts --stub                            the stub
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';
import { PROTOCOL } from './lines.ts';
import type { Out, ToHer, Word } from './lines.ts';
import { FIRST_WAIT_MS, lineUrl, makeTalkLine } from './talk-line.ts';
import type { LineSocket, Piece, StartOptions, TalkEvent, TalkLine } from './talk-line.ts';
import { ANSWER, EAR, FRAME_BYTES, H1, S1, S2, SLOW, makeStub } from './door-stub.ts';
import type { TurnCount } from './door-stub.ts';

const ARG = process.argv[2];
if (!ARG) { console.log('door check: skipped (no workshop folder given)'); process.exit(0); }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async <T>(get: () => T | undefined | Promise<T | undefined>, ms = 5000, what = 'timed out'): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) { const v = await get(); if (v !== undefined) return v; if (Date.now() > end) assert.fail(what); await sleep(10); }
};

// made-up data: her own tests' sentences (S1, S2 in door-stub.ts; S2 is 20 words, said by her brain in two parts) and words
const WORDS: Word[] = [{ w: 'how', t0: 0.1, t1: 0.3, p: 0.9 }, { w: 'is', t0: 0.35, t1: 0.45, p: 0.8 }, { w: 'the', t0: 0.5, t1: 0.6, p: 0.9 }, { w: 'kiln', t0: 1.0, t1: 1.3, p: 0.4 }];
const START: StartOptions = { mode: 'here', timeZone: 'Europe/Lisbon', out: 'earbuds', ear: 'phone-ear' };

// made-up service tokens: ours, which her gate (and the stub) lists, and another client's, which it does not
const CLIENT = 'made-up-native-client.access', SECRET = 'made-up-secret', OTHER = 'made-up-other-client.access', OTHER_SECRET = 'made-up-other-secret';
// what a door module gets from the scenarios: her brain says ANSWER (or SLOW to "slow") sentence by sentence; her ear is named EAR
// and hears H1 when his sound came, no words when none came
const MADE = { client: CLIENT, secret: SECRET, other: OTHER, otherSecret: OTHER_SECRET, h1: H1, ear: EAR, answer: ANSWER.map(([t]) => t), slow: SLOW.map(([t]) => t) };

// a door: its address, its log lines, what her brain was asked, and its count of the played sentences of the turn before. live: it runs with
// the switches that she runs with: a partial text already asks her brain (early), and a start right after his stop waits for that turn's end
type Door = { address: string; live?: boolean; lines: string[]; asked: () => { text: string; heard?: unknown; timeZone?: string }[]; played: (n: number) => Promise<unknown>; close: () => Promise<void> };

// a door module: its default export (the arguments after its path, MADE) opens the door
async function moduleDoor(file: string): Promise<Door> {
  const { default: open } = await import(pathToFileURL(path.resolve(file)).href);
  return open(process.argv.slice(3), MADE);
}

// the stub: on a free port; its count of the played sentences is read as the cloud flow reads it (GET /counts)
async function stubDoor(): Promise<Door> {
  const lines: string[] = [], stub = makeStub({ clientId: CLIENT, clientSecret: SECRET, log: (l) => lines.push(l) });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const last = async () => ((await (await fetch(`${address}/counts`)).json()) as { turns: TurnCount[] }).turns.at(-1);
  return { address, lines, asked: () => stub.asked, close: stub.close,
    played: (n) => until(async () => { const t = await last(); return t?.made === n && t.played === n ? t : undefined; }, 3000, 'the stub did not count the played sentences') };
}

const door = ARG === '--stub' ? await stubDoor() : await moduleDoor(ARG);
const { address: ADDRESS, lines, asked, live = false } = door, phones: TalkLine[] = [], raws: RawSocket[] = [];
test.after(async () => { phones.forEach((l) => l.close()); raws.forEach((s) => s.close()); await door.close(); });   // a red test leaves no line that opens again

// one phone: the core on a socket; what it sent, its events, and every raw line of hers as it came
type Raw = { type?: string; state?: string; binary?: true };
type Ws = LineSocket & { addEventListener(type: 'message', f: (e: { data: unknown }) => void): void };
const WS = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => Ws;
function phone(clientId = CLIENT, clientSecret = SECRET) {
  const sent: ToHer[] = [], events: TalkEvent[] = [], raw: Raw[] = [];
  const line = makeTalkLine({ address: ADDRESS, clientId, clientSecret, on: (e) => events.push(e), connect: (url, protocols, headers) => {
    const s = new WS(url, { protocols, headers }), send = s.send.bind(s);
    s.addEventListener('message', (e) => raw.push(typeof e.data === 'string' ? JSON.parse(e.data) : { binary: true }));
    s.send = (d) => { sent.push(JSON.parse(d)); send(d); };
    return s;
  } });
  const find = <K extends TalkEvent['type']>(type: K, from = 0, ok: (e: Extract<TalkEvent, { type: K }>) => boolean = () => true, ms = 5000) =>
    until(() => events.slice(from).find((e): e is Extract<TalkEvent, { type: K }> => e.type === type && ok(e as Extract<TalkEvent, { type: K }>)), ms, `no ${type} came`);
  const idle = (from = 0) => find('state', from, (e) => e.state === 'idle');
  phones.push(line);
  line.open();
  return { line, sent, events, raw, find, idle };
}

// how his microphone runs (sound/roads.ts): a line of its own that no server answers, and that a server which does not know it passes over
test('the report on his microphone, before a turn and in it: the turn goes on as without it', async () => {
  const p = phone();
  await p.find('open');
  const report = { road: 'plain', asked: 'plain', fell: null, in: 'bluetooth', out: 'earbuds', rate: 48_000, channels: 1, processing: false, mode: 'standard', muted: false, delayMs: 12 } as const;
  assert.equal(p.line.mic(report), true);
  assert.equal(p.line.start(START), true);
  await p.find('state', 0, (e) => e.state === 'listening');
  assert.equal(p.line.mic(report), true);
  assert.equal(p.line.final('how is the kiln'), true);
  await p.find('done'); await p.idle();
  assert.equal(p.events.filter((e) => e.type === 'error' || e.type === 'closed').length, 0);
});

test('a turn with partials and a final: her answer in sentences and sound, done, idle; her brain is asked once, with what the ear knew', async () => {
  const p = phone(), before = asked().length;
  await p.find('open');
  assert.equal(p.line.start(START), true);
  for (const w of ['how', 'how is', 'how is the']) { p.line.hear(w); await sleep(60); }
  await sleep(400);
  p.line.hear('how is the kiln');
  await sleep(400);
  if (!live) assert.equal(asked().length, before, 'a partial text starts nothing by itself');
  assert.equal(p.line.final('how is the kiln', { words: WORDS, voice: 'his' }), true);
  const done = await p.find('done');
  await p.idle(p.events.indexOf(done));
  assert.deepEqual(p.sent.filter((j) => j.type === 'heard').map((j) => j.type === 'heard' && [j.text, j.final]), [['how is the', false], ['how is the kiln', false], ['how is the kiln', true]]);
  const types = p.events.map((e) => (e.type === 'state' ? e.state : e.type));
  assert.deepEqual(types.filter((x) => x !== 'hello').slice(1, 6), ['listening', 'sound', 'heard', 'thinking', 'sentence'], 'her start cue right after her listening');
  assert.deepEqual(p.events.filter((e) => e.type === 'heard'), [{ type: 'heard', text: 'how is the kiln' }]);
  const sentences = p.events.filter((e) => e.type === 'sentence');
  assert.deepEqual(sentences.map((e) => e.type === 'sentence' && [e.id, e.filler]), [[1, false], [2, false], [3, false]]);
  assert.equal(sentences.slice(1).map((e) => e.type === 'sentence' && e.text).join(' '), S2);
  const sound = p.events.filter((e): e is Extract<TalkEvent, { type: 'sound' }> => e.type === 'sound');
  assert.ok(sound.length >= 4 && sound.every((s) => s.sampleRate === 24_000 && s.pcm.byteLength > 0));
  assert.deepEqual([...new Set(sound.map((s) => s.id))], [0, 1, 2, 3], 'her cue (id 0), then the sound of each sentence');
  assert.ok(types.indexOf('speaking') < p.events.findIndex((e) => e.type === 'sound' && e.id >= 1), 'speaking before the first sound of a sentence');
  assert.deepEqual(types.slice(-2), ['done', 'idle']);
  if (live) assert.deepEqual([asked().at(-1)?.text, asked().at(-1)?.timeZone], ['how is the kiln', 'Europe/Lisbon']);
  else assert.deepEqual(asked().slice(before).map((j) => ({ text: j.text, heard: j.heard, timeZone: j.timeZone })),
    [{ text: 'how is the kiln', heard: { ear: 'phone-ear', words: WORDS, voice: 'his', out: 'earbuds' }, timeZone: 'Europe/Lisbon' }]);
  sound.forEach((s: Piece) => p.line.played(s));             // the player has played every piece
  await sleep(100);
  p.line.close();
  await door.played(3);                                      // her line counted the 3 sentences as played
});

test('an interrupt in the middle of her answer: idle at once, nothing of that turn after it, the turn ends at done', async () => {
  const p = phone();
  await p.find('open');
  p.line.start(START);
  p.line.final('slow');
  await p.find('sound', 0, (e) => e.id >= 1);                // the sound of her answer (her cue is id 0)
  const at = p.raw.length, seen = p.events.length;
  assert.equal(p.line.stop(), true);
  const stopIdle = await until(() => { const i = p.raw.findIndex((m, k) => k >= at && m.type === 'state' && m.state === 'idle'); return i >= 0 ? i : undefined; });
  await p.find('done', seen, () => true, 4000);
  assert.ok(stopIdle < p.raw.findIndex((m, k) => k >= at && m.type === 'done'), 'her idle at once: before her done');
  await sleep(500);
  assert.deepEqual(p.raw.slice(stopIdle + 1).filter((m) => m.binary || m.type === 'audio' || m.type === 'sentence'), [], 'her side: no sentence or sound after her idle');
  assert.deepEqual(p.events.slice(seen).filter((e) => e.type === 'sentence' || e.type === 'sound'), [], 'the phone: no sentence or sound after his stop');
  assert.equal(asked().at(-1)?.text, 'slow');
  await until(() => lines.find((l) => /^voice: turn done \(stopped\)/.test(l)));
  assert.equal(p.line.start(START), true, 'after her done the next turn starts');
  await p.find('state', seen, (e) => e.state === 'listening');
  p.line.stop();
  await p.find('done', p.events.length - 1);
  p.line.close();
});

test('a final with no words: the error empty, and her brain is asked nothing', async () => {
  const p = phone(), before = asked().length;
  await p.find('open');
  p.line.start(START);
  p.line.final('   ');
  const e = await p.find('error');
  assert.equal(e.code, 'empty');
  await p.idle(p.events.indexOf(e));
  assert.equal(asked().length, before);
  p.line.close();
});

test('a start while a turn runs: busy; the turn that runs goes on to its done', async () => {
  const a = phone(), b = phone();
  await a.find('open'); await b.find('open');
  a.line.start(START);
  a.line.final('slow');
  await a.find('sentence');
  assert.equal(a.line.start(START), false, 'the core keeps one turn a line');
  assert.equal(b.line.start(START), true);
  const busy = await b.find('error');
  assert.equal(busy.code, 'busy');
  assert.ok(lines.includes('voice: start refused (busy)'));
  const done = await a.find('done');
  assert.equal(a.events.some((e) => e.type === 'error'), false, 'no error ended the turn that ran');
  await a.idle(a.events.indexOf(done));
  const from = b.events.length;
  assert.equal(b.line.start(START), true, 'busy ended the start that it answered');
  await b.find('state', from, (e) => e.state === 'listening');
  b.line.stop();
  await b.find('done', from);
  a.line.close(); b.line.close();
});

test('the question to a quiet line: her side answers it at once, so the line stays; a line of hers that comes after its turn reaches the app', async () => {
  const p = phone();
  await p.find('open');
  if (live) assert.ok((await p.find('hello')).abilities.includes('history'));
  const from = p.raw.length;
  p.line.wake();
  if (!live) return p.line.close();                          // a door that names no history is asked nothing
  await until(() => p.raw.slice(from).find((m) => m.type === 'error' && (m as { code?: string }).code === 'bad_history'));
  p.line.start({ ...START, tap: true });
  p.line.final('later');
  const done = await p.find('done'), late = await p.find('late');
  assert.ok(p.events.indexOf(late) > p.events.indexOf(done));
  assert.equal(late.text, 'A made-up late line.');
  assert.equal(p.events.some((e) => e.type === 'closed' || e.type === 'error'), false);
  p.line.close();
});

test('a wrong token: refused, the line never opens, and it tries again with a growing wait', async () => {
  const wrong = phone(CLIENT, 'not-the-secret'), other = phone(OTHER, OTHER_SECRET);   // other: a real token of a client her gate does not list
  const first = await wrong.find('closed'), second = await wrong.find('closed', wrong.events.indexOf(first) + 1, () => true, 3000);
  assert.deepEqual([first, second], [{ type: 'closed', opened: false, retryMs: FIRST_WAIT_MS }, { type: 'closed', opened: false, retryMs: 2 * FIRST_WAIT_MS }]);
  assert.deepEqual(await other.find('closed'), { type: 'closed', opened: false, retryMs: FIRST_WAIT_MS });
  assert.ok(lines.includes('tunnel: refused (access)'), 'her gate refused the wrong token');
  wrong.line.close(); other.line.close();
  assert.deepEqual([wrong.events.some((e) => e.type === 'open'), other.events.some((e) => e.type === 'open')], [false, false]);
});

// his sound road (L5): a raw line that sends what the phone sends (her contract "Voice socket"), and every line of hers as it came
type RawSocket = { binaryType: string; send(d: string | Uint8Array): void; close(): void; addEventListener(type: 'open' | 'close' | 'message', f: (e: { data?: unknown }) => void): void };
const RAW = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => RawSocket;
type Got = { type?: string; state?: string; id?: number; text?: string; code?: string; made?: number; sent?: number; binary?: number };
const ZONE = 'Europe/Lisbon', FRAME = Buffer.alloc(FRAME_BYTES);   // 20 ms of his sound: a made-up tone, 16 kHz 16-bit mono
for (let i = 0; i < FRAME_BYTES / 2; i++) FRAME.writeInt16LE(Math.round(3000 * Math.sin(i / 4)), 2 * i);
const name = (l: Got) => (l.binary !== undefined ? 'binary' : l.type === 'state' ? `state ${l.state}` : l.type === 'audio' ? `audio ${l.id}` : l.type === 'error' ? `error ${l.code}` : `${l.type}`);
async function soundPhone() {
  const got: Got[] = [], s = new RAW(lineUrl(ADDRESS), { protocols: [PROTOCOL], headers: { 'CF-Access-Client-Id': CLIENT, 'CF-Access-Client-Secret': SECRET } });
  s.binaryType = 'arraybuffer';
  s.addEventListener('message', (e) => {
    const l: Got = typeof e.data === 'string' ? JSON.parse(e.data) : { binary: (e.data as ArrayBuffer).byteLength };
    if (l.type !== 'hello' && l.type !== 'line') got.push(l);   // what a line says of itself when it opens is no line of a turn
  });
  const closed = new Promise((r) => s.addEventListener('close', r));
  raws.push(s);
  await new Promise((r) => s.addEventListener('open', r));
  const send = (j: ToHer) => s.send(JSON.stringify(j));
  // the index of the first line from `from` on that fits
  const next = (ok: (l: Got) => boolean, from = 0, ms = 5000) => until(() => { const i = got.findIndex((l, k) => k >= from && ok(l)); return i >= 0 ? i : undefined; }, ms, `no fitting line came: ${got.map(name).join(', ')}`);
  const state = (st: string, from = 0) => next((l) => l.type === 'state' && l.state === st, from);
  return { got, closed, send, next, state, close: () => s.close(),
    start: (out: Out = 'earbuds') => { const from = got.length; send({ type: 'start', mode: 'here', timeZone: ZONE, out, rate: 16_000 }); return from; },
    frames: (n: number) => { for (let i = 0; i < n; i++) s.send(FRAME); } };
}
// her lines of one turn that are not sound: from `from` to her idle after her done or error
const words = (got: Got[], from: number) => got.slice(from).filter((l) => l.binary === undefined && l.type !== 'audio').map(name);

test('L5 1: frames, then end: listening, her cue, heard, thinking, her sentences with their sound, done with its counts, idle', async () => {
  const p = await soundPhone();
  p.start();
  await p.state('listening');
  p.frames(25);
  p.send({ type: 'end' });
  const done = await p.next((l) => l.type === 'done');
  await p.state('idle', done + 1);
  assert.deepEqual(p.got.slice(0, 5).map(name), ['state listening', 'audio 0', 'binary', 'heard', 'state thinking'], 'her listening, her cue, then his turn');
  assert.equal(p.got[3].text, H1);
  const sentences = p.got.filter((l) => l.type === 'sentence');
  assert.deepEqual(sentences.map((l) => [l.id, l.text]), ANSWER.map(([t], i) => [i + 1, t]));
  const audio = p.got.flatMap((l, i) => (l.type === 'audio' && l.id! >= 1 ? [i] : []));
  assert.deepEqual([...new Set(audio.map((i) => p.got[i].id))], [1, 2, 3], 'sound for each sentence, in order');
  assert.ok(audio.every((i) => p.got[i + 1].binary! > 0), 'each audio line is followed by its piece');
  assert.ok(p.got.findIndex((l) => l.type === 'state' && l.state === 'speaking') < audio[0], 'speaking before the first sound of a sentence');
  assert.deepEqual([p.got[done].made, p.got[done].sent], [3, 3]);
  assert.deepEqual(p.got.slice(done).map(name), ['done', 'state idle']);
  p.close();
});

test('L5 2: the start\'s out reaches her brain as heard.out, and the ear is her own ear\'s name', async () => {
  const p = await soundPhone(), before = asked().length;
  p.start('speaker');
  await p.state('listening');
  p.frames(10);
  p.send({ type: 'end' });
  await p.next((l) => l.type === 'done');
  assert.deepEqual(asked().slice(before).map((j) => ({ text: j.text, heard: j.heard, timeZone: j.timeZone })),
    [{ text: H1, heard: { ear: EAR, words: 'unknown', voice: 'unknown', out: 'speaker' }, timeZone: ZONE }]);
  p.close();
});

test('L5 3: stop while she listens: idle, done at once, and a new start is taken', async () => {
  const p = await soundPhone(), before = asked().length;
  const from = p.start();
  await p.state('listening');
  p.frames(10);
  p.send({ type: 'stop', played: 0 });
  const done = await p.next((l) => l.type === 'done', from);
  await p.state('idle', done + 1);
  assert.deepEqual(words(p.got, from), ['state listening', 'state idle', 'done', 'state idle'], 'idle, then done with nothing between');
  assert.equal(p.got[done].made, 0);
  assert.equal(asked().length, before, 'her brain is asked nothing');
  const again = p.start();
  await p.state('listening', again);
  assert.equal(p.got.slice(again).some((l) => l.type === 'error'), false, 'the new start is taken');
  p.send({ type: 'stop', played: 0 });
  await p.next((l) => l.type === 'done', again);
  p.close();
});

test('L5 4: stop in her answer: idle at once, done only when her brain has ended, a start between them gets busy', async () => {
  const p = await soundPhone(), at = lines.length;
  p.start();
  await p.state('listening');
  p.frames(10);
  p.send({ type: 'end' });
  const first = await p.next((l) => l.type === 'sentence');
  p.send({ type: 'stop', played: 0 });
  if (live) {                                                // the start waits for the end of the stopped turn, which then says nothing more
    const next = p.start(), idle = await p.state('idle', first + 1), on = await p.state('listening', next);
    assert.deepEqual(p.got.slice(idle, on + 1).map(name), ['state idle', 'state listening']);
    p.send({ type: 'stop', played: 0 });
    await p.next((l) => l.type === 'done', on);
    return p.close();
  }
  p.start();                                                 // between his stop and her done
  const idle = await p.state('idle', first + 1), done = await p.next((l) => l.type === 'done', idle + 1, 5000);
  await p.state('idle', done + 1);
  assert.deepEqual(p.got.slice(idle).map(name), ['state idle', 'error busy', 'done', 'state idle'], 'nothing of her answer after her idle; busy until her done');
  await until(() => lines.slice(at).find((l) => /^voice: turn done \(stopped\)/.test(l)));
  const again = p.start();
  await p.state('listening', again);
  assert.equal(p.got.slice(again).some((l) => l.type === 'error'), false, 'after her done the next start is taken');
  p.send({ type: 'stop', played: 0 });
  await p.next((l) => l.type === 'done', again);
  p.close();
});

test('L5 5: a line closed in her answer, then a new line: its start gets busy until her brain has ended', async () => {
  const a = await soundPhone(), at = lines.length;
  a.start();
  await a.state('listening');
  a.frames(10);
  a.send({ type: 'end' });
  await a.next((l) => l.type === 'sentence');
  a.close();
  await a.closed;
  const b = await soundPhone();
  b.start();
  assert.equal(b.got[await b.next((l) => l.type === 'error')].code, 'busy', 'her brain still ends the answer of the closed line');
  await until(() => lines.slice(at).find((l) => /^voice: turn done \(stopped\)/.test(l)), 5000, 'the turn of the closed line did not end');
  const again = b.start();
  await b.state('listening', again);
  assert.equal(b.got.slice(again).some((l) => l.type === 'error'), false, 'after her brain has ended the start is taken');
  b.send({ type: 'stop', played: 0 });
  await b.next((l) => l.type === 'done', again);
  b.close();
});

test('L5 6: end when her ear has no words: error empty, idle', async () => {
  const p = await soundPhone(), before = asked().length;
  const from = p.start();
  await p.state('listening');
  p.send({ type: 'end' });                                   // no frame came: her ear has no words
  const e = await p.next((l) => l.type === 'error', from);
  await p.state('idle', e + 1);
  assert.deepEqual(words(p.got, from), ['state listening', 'error empty', 'state idle']);
  assert.equal(asked().length, before, 'her brain is asked nothing');
  p.close();
});

test('L5 7: frames after end change nothing', async () => {
  const p = await soundPhone(), before = asked().length;
  const from = p.start();
  await p.state('listening');
  p.frames(10);
  p.send({ type: 'end' });
  p.frames(10);                                              // after his end mark
  const done = await p.next((l) => l.type === 'done', from);
  await p.state('idle', done + 1);
  assert.deepEqual(words(p.got, from).filter((w) => w !== 'sentence'), ['state listening', 'heard', 'state thinking', 'state speaking', 'done', 'state idle']);
  assert.deepEqual(p.got.filter((l) => l.type === 'sentence').map((l) => l.id), [1, 2, 3]);
  assert.deepEqual([p.got[done].made, p.got[done].sent], [3, 3]);
  assert.deepEqual(asked().slice(before).map((j) => j.text), [H1], 'her brain is asked once, with what her ear heard before the end');
  p.close();
});

// the app's own stop, as the door that she runs with takes it: her done comes soon, and the next turn starts (a stop that does not say
// how far her sound got is a dropped line to her: no done, and the app would wait for it)
test('his stop in her answer: her done comes at once, and the next turn is taken', async () => {
  const p = phone();
  await p.find('open');
  p.line.start(START);
  p.line.final('slow');
  await p.find('sound', 0, (e) => e.id >= 1);
  const from = p.events.length;
  p.line.stop();
  await p.find('done', from);
  assert.equal(p.line.start(START), true);
  await p.find('state', from, (e) => e.state === 'listening');
  p.line.final('how is the kiln');
  const said = await p.find('heard', from);
  await p.find('done', p.events.indexOf(said));
  p.line.close();
});
