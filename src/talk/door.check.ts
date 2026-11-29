// The door scenarios: the talk line core (talk-line.ts) against a door, one set of scenarios for two doors.
// - Her real server code, on this PC only, through a door module: a file outside this repository whose default export opens that
//   door and gives it in the shape of the stub door below (type Door). It gets the arguments after its path and the made-up values
//   of the scenarios (MADE: the client pairs, the sentences).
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
import type { ToHer, Word } from './lines.ts';
import { FIRST_WAIT_MS, makeTalkLine } from './talk-line.ts';
import type { LineSocket, Piece, StartOptions, TalkEvent, TalkLine } from './talk-line.ts';
import { S1, S2, makeStub } from './door-stub.ts';
import type { TurnCount } from './door-stub.ts';

const ARG = process.argv[2];
if (!ARG) { console.log('door check: skipped (no workshop folder given)'); process.exit(0); }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async <T>(get: () => T | undefined | Promise<T | undefined>, ms = 5000, what = 'timed out'): Promise<T> => {
  const end = Date.now() + ms;
  for (;;) { const v = await get(); if (v !== undefined) return v; if (Date.now() > end) assert.fail(what); await sleep(10); }
};

// made-up data: her own tests' sentences (S1, S2 in door-stub.ts; S2 is 20 words: two takes) and words
const WORDS: Word[] = [{ w: 'how', t0: 0.1, t1: 0.3, p: 0.9 }, { w: 'is', t0: 0.35, t1: 0.45, p: 0.8 }, { w: 'the', t0: 0.5, t1: 0.6, p: 0.9 }, { w: 'kiln', t0: 1.0, t1: 1.3, p: 0.4 }];
const START: StartOptions = { mode: 'here', timeZone: 'Europe/Lisbon', out: 'earbuds', ear: 'phone-ear' };

// made-up service tokens: ours, which her gate (and the stub) lists, and another client's, which it does not
const CLIENT = 'made-up-native-client.access', SECRET = 'made-up-secret', OTHER = 'made-up-other-client.access', OTHER_SECRET = 'made-up-other-secret';
// what a door module gets from the scenarios
const MADE = { client: CLIENT, secret: SECRET, other: OTHER, otherSecret: OTHER_SECRET, s1: S1, s2: S2 };

// a door: its address, its log lines, what her brain was asked, and its count of the played sentences of the turn before
type Door = { address: string; lines: string[]; asked: () => { text: string; heard?: unknown; timeZone?: string }[]; played: (n: number) => Promise<unknown>; close: () => Promise<void> };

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
const { address: ADDRESS, lines, asked } = door, phones: TalkLine[] = [];
test.after(async () => { phones.forEach((l) => l.close()); await door.close(); });   // a red test leaves no line that opens again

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

test('a turn with partials and a final: her answer in sentences and sound, done, idle; her brain is asked once, with what the ear knew', async () => {
  const p = phone(), before = asked().length;
  await p.find('open');
  assert.equal(p.line.start(START), true);
  for (const w of ['how', 'how is', 'how is the']) { p.line.hear(w); await sleep(60); }
  await sleep(400);
  p.line.hear('how is the kiln');
  await sleep(400);
  assert.equal(asked().length, before, 'a partial text starts nothing by itself');
  assert.equal(p.line.final('how is the kiln', { words: WORDS, voice: 'his' }), true);
  const done = await p.find('done');
  await p.idle(p.events.indexOf(done));
  assert.deepEqual(p.sent.filter((j) => j.type === 'heard').map((j) => j.type === 'heard' && [j.text, j.final]), [['how is the', false], ['how is the kiln', false], ['how is the kiln', true]]);
  const types = p.events.map((e) => (e.type === 'state' ? e.state : e.type));
  assert.deepEqual(types.slice(1, 5), ['listening', 'heard', 'thinking', 'sentence']);
  assert.deepEqual(p.events.filter((e) => e.type === 'heard'), [{ type: 'heard', text: 'how is the kiln' }]);
  const sentences = p.events.filter((e) => e.type === 'sentence');
  assert.deepEqual(sentences.map((e) => e.type === 'sentence' && [e.id, e.filler]), [[1, false], [2, false], [3, false]]);
  assert.equal(sentences.slice(1).map((e) => e.type === 'sentence' && e.text).join(' '), S2);
  const sound = p.events.filter((e): e is Extract<TalkEvent, { type: 'sound' }> => e.type === 'sound');
  assert.ok(sound.length >= 3 && sound.every((s) => s.sampleRate === 24_000 && s.pcm.byteLength > 0));
  assert.deepEqual([...new Set(sound.map((s) => s.id))], [1, 2, 3]);
  assert.ok(types.indexOf('speaking') < types.indexOf('sound'), 'speaking before her first sound');
  assert.deepEqual(types.slice(-2), ['done', 'idle']);
  assert.deepEqual(asked().slice(before).map((j) => ({ text: j.text, heard: j.heard, timeZone: j.timeZone })),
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
  await p.find('sound');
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

test('a wrong token: refused, the line never opens, and it tries again with a growing wait', async () => {
  const wrong = phone(CLIENT, 'not-the-secret'), other = phone(OTHER, OTHER_SECRET);   // other: a real token of a client her gate does not list
  const first = await wrong.find('closed'), second = await wrong.find('closed', wrong.events.indexOf(first) + 1, () => true, 3000);
  assert.deepEqual([first, second], [{ type: 'closed', opened: false, retryMs: FIRST_WAIT_MS }, { type: 'closed', opened: false, retryMs: 2 * FIRST_WAIT_MS }]);
  assert.deepEqual(await other.find('closed'), { type: 'closed', opened: false, retryMs: FIRST_WAIT_MS });
  assert.ok(lines.includes('tunnel: refused (access)'), 'her gate refused the wrong token');
  wrong.line.close(); other.line.close();
  assert.deepEqual([wrong.events.some((e) => e.type === 'open'), other.events.some((e) => e.type === 'open')], [false, false]);
});
