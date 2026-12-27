// The talk line core on a scripted fake line: one test (or more) for each rule of unit A1. Made-up data, no network, fake timers.
//   node --test src/talk/talk-line.test.ts
/// <reference types="node" />
import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_FRAME, PAUSE_MS } from './lines.ts';
import type { ToHer, Word } from './lines.ts';
import { FIRST_WAIT_MS, MAX_WAIT_MS, OPEN_MS, lineUrl, makeTalkLine } from './talk-line.ts';
import type { Connect, LineSocket, Piece, StartOptions, TalkEvent } from './talk-line.ts';

const START: StartOptions = { mode: 'here', timeZone: 'Europe/Lisbon', out: 'earbuds', ear: 'phone-ear' };
const WORDS: Word[] = [{ w: 'how', t0: 0.1, t1: 0.3, p: 0.9 }, { w: 'is', t0: 0.35, t1: 0.45, p: 0.8 }, { w: 'the', t0: 0.5, t1: 0.6, p: 0.9 }, { w: 'kiln', t0: 1.0, t1: 1.3, p: 0.4 }];

type Fake = LineSocket & {
  url: string; protocols: string[]; headers: Record<string, string>; sent: ToHer[]; bins: ArrayBuffer[]; closed: boolean;
  up(): void; line(j: object): void; text(s: string): void; frame(bytes: number): void; drop(): void;
};
// the scripted fake line: every socket the core opens, what it sent, and her side's lines on demand
function fakeLine(t: TestContext, address = 'https://door.example') {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sockets: Fake[] = [], events: TalkEvent[] = [];
  const connect: Connect = (url, protocols, headers) => {
    if (address.endsWith(':bad')) throw new Error('no such address');
    const s: Fake = { url, protocols, headers, binaryType: 'blob', onopen: null, onmessage: null, onerror: null, onclose: null, sent: [], bins: [], closed: false,
      send(d: string | ArrayBuffer) { if (typeof d === 'string') s.sent.push(JSON.parse(d)); else s.bins.push(d); },
      close() { s.closed = true; s.onclose?.(); },
      up() { s.onopen?.(); },
      line(j) { s.onmessage?.({ data: JSON.stringify(j) }); },
      text(d) { s.onmessage?.({ data: d }); },
      frame(bytes) { s.onmessage?.({ data: new ArrayBuffer(bytes) }); },
      drop() { s.onerror?.(); s.onclose?.(); } };
    sockets.push(s);
    return s;
  };
  const line = makeTalkLine({ address, clientId: 'made-up-id.access', clientSecret: 'made-up-secret', connect, on: (e) => events.push(e) });
  const last = () => { const s = sockets.at(-1); assert.ok(s, 'no socket was opened'); return s; };
  const of = <K extends TalkEvent['type']>(type: K) => events.filter((e): e is Extract<TalkEvent, { type: K }> => e.type === type);
  const sentOf = <K extends ToHer['type']>(type: K) => last().sent.filter((j): j is Extract<ToHer, { type: K }> => j.type === type);
  const begin = () => { line.open(); last().up(); assert.equal(line.start(START), true); return last(); };
  return { line, sockets, events, last, of, sentOf, begin, tick: (ms: number) => t.mock.timers.tick(ms) };
}

test('open: the line URL, the subprotocol ae-voice and the two service-token headers; binary frames as ArrayBuffer', (t) => {
  const f = fakeLine(t);
  f.line.open();
  f.line.open();
  assert.equal(f.sockets.length, 1, 'one line at a time');
  const s = f.last();
  assert.deepEqual([s.url, s.protocols, s.headers, s.binaryType],
    ['wss://door.example/companion/voice', ['ae-voice'], { 'CF-Access-Client-Id': 'made-up-id.access', 'CF-Access-Client-Secret': 'made-up-secret' }, 'arraybuffer']);
  assert.deepEqual(f.events, []);
  s.up();
  assert.deepEqual(f.events, [{ type: 'open' }]);
  assert.equal(lineUrl('http://127.0.0.1:8/'), 'ws://127.0.0.1:8/companion/voice');
});

test('start: mode, timeZone and out go out (the ear name stays on the phone); no start before the line is open or while a turn runs', (t) => {
  const f = fakeLine(t);
  f.line.open();
  assert.equal(f.line.start(START), false, 'the line is not open yet');
  f.last().up();
  assert.equal(f.line.start(START), true);
  assert.equal(f.line.start(START), false, 'one turn at a time');
  assert.deepEqual(f.last().sent, [{ type: 'start', mode: 'here', timeZone: 'Europe/Lisbon', out: 'earbuds' }]);
  f.last().line({ type: 'done' });
  assert.equal(f.line.start({ ...START, mode: 'tv' }), true, 'the turn ended: the next start goes');
  assert.deepEqual(f.last().sent.at(-1), { type: 'start', mode: 'tv', timeZone: 'Europe/Lisbon', out: 'earbuds' });
});

test('heard: a partial only after 0.32 s with no new word, never one at each word', (t) => {
  const f = fakeLine(t);
  f.begin();
  f.line.hear('how'); f.tick(100);
  f.line.hear('how is'); f.tick(100);
  f.line.hear('how is the'); f.tick(PAUSE_MS - 1);
  assert.deepEqual(f.sentOf('heard'), [], 'no partial before 0.32 s with no new word');
  f.tick(1);
  assert.deepEqual(f.sentOf('heard'), [{ type: 'heard', text: 'how is the', final: false, ear: 'phone-ear' }]);
  f.line.hear('how is the kiln'); f.tick(PAUSE_MS);
  f.line.hear('how is the kiln'); f.tick(2000);   // the same text again is no new word
  assert.deepEqual(f.sentOf('heard').map((j) => j.text), ['how is the', 'how is the kiln'], 'four words, two pauses: two partials');
});

test('heard: the final carries the words and the voice; no partial after the final', (t) => {
  const f = fakeLine(t);
  f.begin();
  f.line.hear('how is'); f.tick(PAUSE_MS - 100);   // a partial waits
  assert.equal(f.line.final('how is the kiln', { words: WORDS, voice: 'his' }), true);
  f.tick(2000);
  f.line.hear('how is the kiln and the glaze'); f.tick(2000);
  assert.equal(f.line.final('again'), false, 'one final a turn');
  assert.deepEqual(f.sentOf('heard'), [{ type: 'heard', text: 'how is the kiln', final: true, ear: 'phone-ear', words: WORDS, voice: 'his' }]);
});

test('her sound: a header line, then one binary frame, make one piece; a frame with no header is dropped; the header is not passed on', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false });
  s.line({ type: 'audio', id: 1, seq: 1, sampleRate: 24_000 }); s.frame(12_000);
  s.frame(640);                                           // no header before it
  s.line({ type: 'audio', id: 1, seq: 2, sampleRate: 24_000 }); s.frame(6_000);
  assert.deepEqual(f.of('sound').map((p) => [p.turn, p.id, p.seq, p.sampleRate, p.pcm.byteLength]), [[1, 1, 1, 24_000, 12_000], [1, 1, 2, 24_000, 6_000]]);
  assert.deepEqual(f.events.map((e) => e.type), ['open', 'sentence', 'sound', 'sound']);
});

test('her lines pass on as they come: state, heard, sentence; a broken or unknown line is dropped', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'state', state: 'listening' });
  s.line({ type: 'heard', text: 'how is the kiln' });
  s.line({ type: 'state', state: 'thinking' });
  s.text('{not json'); s.line({ type: 'keep', id: 3 }); s.line(['state']);
  assert.deepEqual(f.events.slice(1), [{ type: 'state', state: 'listening' }, { type: 'heard', text: 'how is the kiln' }, { type: 'state', state: 'thinking' }]);
});

// one piece of her sound on the line (its header line, then its frame), and the piece the core passed on
function pieceOf(f: ReturnType<typeof fakeLine>, id: number, seq = 1): Piece {
  f.last().line({ type: 'audio', id, seq, sampleRate: 24_000 }); f.last().frame(480);
  const p = f.of('sound').at(-1);
  assert.ok(p && p.id === id && p.seq === seq, 'the piece was not passed on');
  return p;
}

test('played: a sentence of two pieces: none when its first piece has played; none when both have, while its sound may go on; one when a piece of the next sentence comes', (t) => {
  const f = fakeLine(t);
  f.begin();
  const a1 = pieceOf(f, 1), a2 = pieceOf(f, 1, 2);
  f.line.played(a1);
  assert.deepEqual(f.sentOf('played'), [], 'its first piece has played');
  f.line.played(a2);
  assert.deepEqual(f.sentOf('played'), [], 'both have played, but no piece of another sentence and no done came: its sound may go on');
  pieceOf(f, 2);
  assert.deepEqual(f.sentOf('played'), [{ type: 'played', id: 1 }], 'a piece of the next sentence came');
});

test('played: the last sentence: one at her done when its pieces have played; one when its last piece ends after her done; the same at her error', (t) => {
  const f = fakeLine(t), s = f.begin();
  f.line.played(pieceOf(f, 1));
  assert.deepEqual(f.sentOf('played'), []);
  s.line({ type: 'done', made: 1, sent: 1, played: 0 });
  assert.deepEqual(f.sentOf('played'), [{ type: 'played', id: 1 }], 'at her done');
  assert.equal(f.line.start(START), true);
  const b1 = pieceOf(f, 1), b2 = pieceOf(f, 1, 2);
  f.line.played(b1);
  s.line({ type: 'done', made: 1, sent: 1, played: 0 });
  assert.equal(f.sentOf('played').length, 1, 'her done came, but its last piece has not played yet');
  f.line.played(b2);
  assert.deepEqual(f.sentOf('played').slice(1), [{ type: 'played', id: 1 }], 'its last piece ended after her done');
  assert.equal(f.line.start(START), true);
  f.line.played(pieceOf(f, 1));
  s.line({ type: 'error', code: 'voice', made: 2, sent: 1, played: 0 });
  assert.deepEqual(f.sentOf('played').slice(2), [{ type: 'played', id: 1 }], 'at her error');
});

test('played: never two for one sentence; none for a sentence with a piece that was never reported', (t) => {
  const f = fakeLine(t), s = f.begin();
  const a = pieceOf(f, 1), b1 = pieceOf(f, 2); pieceOf(f, 2, 2); const c = pieceOf(f, 3);   // the second piece of sentence 2 is dropped
  f.line.played(a); f.line.played(a);                     // the end of one piece, reported twice
  assert.deepEqual(f.sentOf('played'), [{ type: 'played', id: 1 }]);
  f.line.played(b1); f.line.played(c);
  s.line({ type: 'done', made: 3, sent: 3, played: 1 });
  f.line.played(a); f.line.played(b1); f.line.played(c);
  assert.deepEqual(f.sentOf('played').map((j) => j.id), [1, 3], 'none for sentence 2; one each for 1 and 3');
});

test('played: one at most for a sentence when her line breaks her own order: a piece of sentence 1 after one of sentence 2; a done after her error', (t) => {
  const f = fakeLine(t), s = f.begin();
  f.line.played(pieceOf(f, 1));
  pieceOf(f, 2);
  assert.deepEqual(f.sentOf('played'), [{ type: 'played', id: 1 }], 'a piece of sentence 2 came');
  f.line.played(pieceOf(f, 1, 2));                        // a late piece of sentence 1, played
  s.line({ type: 'done', made: 2, sent: 2, played: 1 });
  assert.deepEqual(f.sentOf('played'), [{ type: 'played', id: 1 }], 'still one for sentence 1');
  assert.equal(f.line.start(START), true);
  f.line.played(pieceOf(f, 1)); f.line.played(pieceOf(f, 2));   // every piece has played
  s.line({ type: 'error', code: 'voice', made: 2, sent: 2, played: 1 });
  assert.deepEqual(f.sentOf('played').slice(1).map((j) => j.id), [1, 2], 'at her error: the last sentence');
  s.line({ type: 'done', made: 2, sent: 2, played: 2 });
  assert.deepEqual(f.sentOf('played').slice(1).map((j) => j.id), [1, 2], 'a second end line: no second one');
});

test('played: none after his stop, also for a sentence whose sound was whole', (t) => {
  const f = fakeLine(t), s = f.begin();
  const a = pieceOf(f, 1);
  pieceOf(f, 2);                                          // sentence 1's sound is whole
  assert.equal(f.line.stop(), true);
  f.line.played(a);
  s.line({ type: 'done', made: 2, sent: 2, played: 0 });
  assert.deepEqual(f.sentOf('played'), []);
});

test('played: none after the line that carried the turn closed and opened again', (t) => {
  const f = fakeLine(t), s = f.begin();
  const a = pieceOf(f, 1), b = pieceOf(f, 2);
  s.drop();
  f.tick(FIRST_WAIT_MS);
  f.last().up();
  f.line.played(a); f.line.played(b);
  assert.deepEqual(f.last().sent, [], 'nothing of that turn goes out on the new line');
});

test('played: none for her start cue (id 0); none for a piece of the turn before', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'audio', id: 0, seq: 1, sampleRate: 24_000 }); s.frame(480);
  const [cue] = f.of('sound');
  assert.equal(cue?.id, 0);
  f.line.played(cue);
  const a = pieceOf(f, 1);
  s.line({ type: 'done', made: 1, sent: 1, played: 0 });
  assert.deepEqual(f.sentOf('played'), [], 'the cue is no sentence, and sentence 1 has not played');
  assert.equal(f.line.start(START), true);
  f.line.played(a);
  assert.deepEqual(f.sentOf('played'), [], 'a piece of the turn before is not reported in a new turn');
});

test('stop: stop goes out; after it no sentence or sound of that turn is passed on or reported; the turn ends at her done', (t) => {
  const f = fakeLine(t), s = f.begin();
  f.line.final('slow');
  s.line({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false });
  s.line({ type: 'audio', id: 1, seq: 1, sampleRate: 24_000 }); s.frame(480);
  const [p1] = f.of('sound');
  assert.equal(f.line.stop(), true);
  assert.deepEqual(s.sent.at(-1), { type: 'stop', played: 0 });
  assert.equal(f.line.stop(), false, 'one stop a turn');
  const at = f.events.length;
  s.line({ type: 'state', state: 'idle' });               // her idle at once
  s.line({ type: 'sentence', id: 2, text: 'A second one.', filler: false });   // already on the way
  s.line({ type: 'audio', id: 2, seq: 1, sampleRate: 24_000 }); s.frame(480);
  f.line.played(p1);
  assert.equal(f.sentOf('played').length, 0, 'nothing is reported after his stop');
  assert.equal(f.line.start(START), false, 'the turn runs until her done');
  s.line({ type: 'done', made: 2, sent: 1, played: 0 });
  s.line({ type: 'state', state: 'idle' });
  assert.deepEqual(f.events.slice(at).map((e) => e.type), ['state', 'done', 'state']);
  assert.equal(f.line.start(START), true);
});

test('stop names her last sentence that his phone played; after her done too, while her sound is still left; never twice', (t) => {
  const f = fakeLine(t), s = f.begin();
  const piece = (id: number) => { s.line({ type: 'audio', id, seq: 1, sampleRate: 24_000 }); s.frame(480); return f.of('sound').at(-1)!; };
  const a = piece(1), b = piece(2);
  f.line.played(a); piece(3);
  f.line.played(b);
  assert.equal(f.line.stop(), true);
  assert.deepEqual(s.sent.at(-1), { type: 'stop', played: 2 });
  assert.equal(f.line.hush(), false);
  s.line({ type: 'done', made: 3, sent: 3, played: 2 });
  assert.equal(f.line.start(START), true);
  const c = piece(1); piece(2);
  f.line.played(c);
  assert.equal(f.line.hush(), false, 'while the turn runs it is stop');
  s.line({ type: 'done', made: 2, sent: 2, played: 1 });
  assert.equal(f.line.hush(), true);
  assert.deepEqual(s.sent.at(-1), { type: 'stop', played: 1 });
  assert.equal(f.line.hush(), false);
  assert.equal(f.line.start(START), true);
  f.line.played(piece(1));
  s.line({ type: 'done', made: 1, sent: 1, played: 1 });
  assert.equal(f.line.hush(), false, 'all of her sound has played: nothing to stop');
});

test('done or error ends the turn with what her line carries; her busy ends the start that it answers', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'done', made: 2, sent: 2, played: 0, costUsd: 0, model: 'made-up-model' });
  assert.deepEqual(f.events.at(-1), { type: 'done', made: 2, sent: 2, played: 0, costUsd: 0, model: 'made-up-model' });
  assert.equal(f.line.start(START), true);
  s.line({ type: 'error', code: 'busy' });                // another client holds her turn
  assert.deepEqual(f.events.at(-1), { type: 'error', code: 'busy' });
  assert.equal(f.line.start(START), true);
  f.line.final('   ');
  s.line({ type: 'error', code: 'empty', made: 0, sent: 0, played: 0 });
  assert.equal(f.line.final('too late'), false, 'the turn has ended');
  assert.equal(f.line.start(START), true);
});

test('the ping: the line stays open through 100 s of quiet; the core sends nothing of its own and never closes it', (t) => {
  const f = fakeLine(t);
  f.line.open(); f.last().up();
  f.tick(100_000);
  assert.deepEqual([f.last().closed, f.last().sent, f.sockets.length, f.events], [false, [], 1, [{ type: 'open' }]]);
});

test('a closed line: the turn ends with it; it opens again with a growing wait, back to the first wait after an open', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.drop();
  assert.deepEqual(f.events.at(-1), { type: 'closed', opened: true, retryMs: FIRST_WAIT_MS });
  assert.equal(f.line.start(START), false, 'no line, no turn');
  const waits: number[] = [];
  for (let i = 0; i < 8; i++) {
    const n = f.sockets.length, e = f.events.at(-1);
    assert.ok(e?.type === 'closed' && e.retryMs != null);
    f.tick(e.retryMs - 1);
    assert.equal(f.sockets.length, n, 'not before the wait is over');
    f.tick(1);
    assert.equal(f.sockets.length, n + 1);
    waits.push(e.retryMs);
    f.last().drop();                                       // refused or unreachable: it never opened
  }
  assert.deepEqual(waits, [500, 1000, 2000, 4000, 8000, 16_000, MAX_WAIT_MS, MAX_WAIT_MS]);
  assert.deepEqual(f.events.at(-1), { type: 'closed', opened: false, retryMs: MAX_WAIT_MS });
  f.tick(MAX_WAIT_MS);
  f.last().up();
  assert.equal(f.line.start(START), true, 'the line is open again');
  f.last().drop();
  assert.deepEqual(f.events.at(-1), { type: 'closed', opened: true, retryMs: FIRST_WAIT_MS }, 'an open line brings the first wait back');
});

test('a turn with no line of hers for 8 s: the core asks if the line is alive; no answer in 8 s: it cuts the line and opens it again; an answer keeps it', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'hello', abilities: ['talk', 'history'] });
  s.line({ type: 'state', state: 'listening' });
  f.line.final('how is the kiln');
  f.tick(7_900);
  assert.equal(s.sent.at(-1)?.type, 'heard');
  f.tick(200);
  assert.deepEqual(s.sent.at(-1), { type: 'history', before: '', limit: 1 });
  const before = f.events.length;
  s.line({ type: 'error', code: 'bad_history' });         // her server's answer to it
  f.tick(7_000);
  assert.deepEqual([f.events.length, s.closed, f.line.start(START)], [before, false, false], 'the answer ends no turn and is not passed on');
  f.tick(1_100); f.tick(7_900);
  assert.equal(s.closed, false);
  f.tick(200);
  assert.deepEqual([s.closed, f.events.at(-1)], [true, { type: 'closed', opened: true, retryMs: FIRST_WAIT_MS }]);
  f.tick(FIRST_WAIT_MS);
  f.last().up(); f.last().line({ type: 'hello', abilities: ['talk', 'history'] });
  f.tick(60_000);
  assert.deepEqual([f.sockets.length, f.last().sent], [2, []], 'outside a turn it asks nothing');
});

test('the line dies while he talks: the core asks after 3 s with no line of hers and gives the line up 8 s later, not after 16 s; her answer keeps it, also in a long turn of his, and a slow answer is no dead line', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'hello', abilities: ['talk', 'history'] });
  s.line({ type: 'state', state: 'listening' });
  for (let i = 0; i < 10; i++) {                            // he talks for 30 s, and she answers each question
    f.tick(3_000);
    assert.deepEqual([s.sent.length, s.sent.at(-1)], [2 + i, { type: 'history', before: '', limit: 1 }]);
    s.line({ type: 'error', code: 'bad_history' });
  }
  assert.equal(f.line.frame(new ArrayBuffer(640)), true, 'his turn goes on');
  f.tick(3_000); f.tick(5_100);
  assert.equal(s.closed, false, 'the question may wait behind his own sound on a slow way up: 5 s with no answer is no dead line');
  f.tick(2_800);
  assert.equal(s.closed, false);
  f.tick(200);
  assert.deepEqual([s.closed, f.events.at(-1)], [true, { type: 'closed', opened: true, retryMs: FIRST_WAIT_MS }]);
});

test('wake: a closed line opens at once, with the first wait again; an open one must answer in 8 s', (t) => {
  const f = fakeLine(t);
  f.line.open();
  for (let i = 0; i < 5; i++) { f.last().drop(); if (i < 4) f.tick(FIRST_WAIT_MS * 2 ** i); }
  const n = f.sockets.length;
  f.line.wake();
  assert.equal(f.sockets.length, n + 1, 'it does not sit out its wait of 8 s');
  f.tick(OPEN_MS); f.tick(FIRST_WAIT_MS);
  assert.equal(f.sockets.length, n + 2, 'a try that hangs is given up, and the first wait is short again');
  f.last().up(); f.last().line({ type: 'hello', abilities: ['talk', 'history'] });
  f.line.wake();
  f.tick(7_900);
  assert.equal(f.last().closed, false);
  f.tick(200);
  assert.equal(f.last().closed, true, 'no answer: the phone slept through the end of this line');
});

test('an address that no socket takes: closed, no try follows, nothing is thrown; the gate that refuses the token is named', (t) => {
  const f = fakeLine(t, 'https://door.example:bad');
  f.line.open();
  f.tick(60_000);
  f.line.wake();
  assert.deepEqual(f.events, [{ type: 'closed', opened: false, retryMs: null }]);
  const g = makeTalkLine({ address: 'https://door.example', clientId: 'a', clientSecret: 'b', on: (e) => f.events.push(e), connect: () => (sock = { binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null, send() {}, close() {} }) });
  let sock!: LineSocket;
  g.open();
  sock.onclose?.({ reason: 'Received bad response code from server: 403.' });
  assert.deepEqual(f.events.at(-1), { type: 'closed', opened: false, retryMs: FIRST_WAIT_MS, refused: true });
  g.close();
});

test('close() by the app: the line closes and opens nothing again, also while a new open waits', (t) => {
  const f = fakeLine(t);
  f.line.open(); f.last().up();
  f.line.close();
  assert.deepEqual([f.last().closed, f.events.at(-1)], [true, { type: 'closed', opened: true, retryMs: null }]);
  f.tick(60_000);
  assert.equal(f.sockets.length, 1);
  f.line.open();                                          // the app wants it again
  f.last().drop();                                        // a new open waits
  f.line.close();
  f.tick(60_000);
  assert.equal(f.sockets.length, 2);
});

test('limits: a line over 64 KiB is never sent (event too-big); a line of 64 KiB is', (t) => {
  const f = fakeLine(t), s = f.begin();
  const size = (text: string) => new TextEncoder().encode(JSON.stringify({ type: 'heard', text, final: true, ear: 'phone-ear' })).length;
  const fits = 'a'.repeat(MAX_FRAME - size(''));
  assert.equal(size(fits), MAX_FRAME);
  assert.equal(f.line.final(`${fits}a`), false);
  assert.deepEqual([f.events.at(-1), s.sent.length], [{ type: 'too-big' }, 1], 'only the start line went out');
  const wide = 'é'.repeat(MAX_FRAME / 2);                // a two-byte letter: under 64 KiB in characters, over it in bytes
  assert.ok(JSON.stringify({ type: 'heard', text: wide, final: true, ear: 'phone-ear' }).length < MAX_FRAME && size(wide) > MAX_FRAME);
  assert.equal(f.line.final(wide), false);
  assert.deepEqual([f.of('too-big').length, s.sent.length], [2, 1], 'the limit counts bytes, not characters');
  assert.equal(f.line.final(fits), true, 'the turn is still open for a final that fits');
  assert.equal(s.sent.length, 2);
});

// slice 1: his sound, his end, the rate in the start, the dead line
const PCM = new ArrayBuffer(640);                         // 20 ms of his sound: 16 kHz, 16 bit, mono

test('T1 start: the rate of his sound goes out when it is given', (t) => {
  const f = fakeLine(t);
  f.line.open(); f.last().up();
  assert.equal(f.line.start({ ...START, rate: 16_000 }), true);
  assert.deepEqual(f.last().sent, [{ type: 'start', mode: 'here', timeZone: 'Europe/Lisbon', out: 'earbuds', rate: 16_000 }]);
});

test('T2 his sound: one binary frame each, only from her listening on in his turn; it stops at each thing that ends her listening', (t) => {
  const f = fakeLine(t), s = f.begin();
  assert.equal(f.line.frame(PCM), false, 'before her listening');
  s.line({ type: 'audio', id: 0, seq: 1, sampleRate: 24_000 }); s.frame(480);   // her start cue ends nothing
  s.line({ type: 'state', state: 'listening' });
  assert.deepEqual([f.line.frame(PCM), f.line.frame(PCM), f.line.hearing()], [true, true, true]);
  assert.deepEqual([s.bins.length, s.bins[0], s.sent.length], [2, PCM, 1], 'two binary frames, no text line');
  const enders: [string, () => void][] = [
    ['his end', () => f.line.end()], ['his final', () => f.line.final('how is the kiln')], ['his stop', () => f.line.stop()],
    ['her heard', () => s.line({ type: 'heard', text: 'how is the kiln' })], ['her thinking', () => s.line({ type: 'state', state: 'thinking' })],
    ['her idle', () => s.line({ type: 'state', state: 'idle' })], ['her done', () => s.line({ type: 'done' })], ['her error', () => s.line({ type: 'error', code: 'empty' })],
  ];
  for (const [what, cut] of enders) {
    if (what !== 'his end') { s.line({ type: 'done' }); assert.equal(f.line.start(START), true); s.line({ type: 'state', state: 'listening' }); }
    assert.equal(f.line.frame(PCM), true, `in his turn, before ${what}`);
    cut();
    assert.deepEqual([f.line.frame(PCM), f.line.hearing()], [false, false], `after ${what}`);
    s.line({ type: 'state', state: 'listening' });       // a listening line of a turn that he ended, or that has ended
    assert.equal(f.line.frame(PCM), false, `a late listening after ${what}`);
  }
  s.line({ type: 'done' }); f.line.start(START); s.line({ type: 'state', state: 'listening' });
  s.drop();
  assert.deepEqual([f.line.frame(PCM), f.line.hearing(), s.bins.length], [false, false, 2 + enders.length], 'after the close; one frame each in his turns');
});

test('T3 end: goes out once a turn; no partial and no final after it; none after his final or his stop', (t) => {
  const f = fakeLine(t), s = f.begin();
  s.line({ type: 'state', state: 'listening' });
  f.line.hear('how is');                                  // a partial waits
  assert.deepEqual([f.line.end(), f.line.end(), f.line.final('how is the kiln')], [true, false, false]);
  f.tick(2000);
  assert.deepEqual(s.sent.slice(1), [{ type: 'end' }]);
  s.line({ type: 'done' });
  f.line.start(START); f.line.final('how is the kiln');
  assert.equal(f.line.end(), false, 'after his final');
  s.line({ type: 'done' });
  f.line.start(START); f.line.stop();
  assert.equal(f.line.end(), false, 'after his stop');
  assert.equal(f.sentOf('end').length, 1);
});

test('T11 a the dead line: 5 s after a start with no line of hers the core closes it itself (not at 4.9 s) and opens it again; a line of hers in time keeps it', (t) => {
  const f = fakeLine(t), s = f.begin();
  f.tick(4_900);
  assert.equal(s.closed, false, 'not at 4.9 s');
  f.tick(100);
  assert.deepEqual([s.closed, f.of('closed')], [true, [{ type: 'closed', opened: true, retryMs: FIRST_WAIT_MS }]], 'at 5 s, one close');
  s.line({ type: 'state', state: 'listening' });          // a late line of the line it let go
  assert.deepEqual(f.events.at(-1), { type: 'closed', opened: true, retryMs: FIRST_WAIT_MS }, 'is not taken');
  f.tick(FIRST_WAIT_MS);
  const n = f.last();
  n.up();
  assert.equal(f.line.start(START), true, 'the turn of the dead line ended with it');
  f.tick(4_999);
  n.line({ type: 'state', state: 'listening' });
  f.tick(60_000);
  assert.deepEqual([n.closed, f.sockets.length], [false, 2], 'her listening came in time');
});
