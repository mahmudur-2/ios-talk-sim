// His cut-in (talk.ts with cut-in.ts) as he meets it: a made-up phone whose player really plays by the test's clock, his sound as 20 ms
// frames of a chosen loudness, and her line scripted by the test (her ear's word on each sound too). Made-up data only.
//   node --test src/shell/cut-in.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { Sound, SoundEvent } from '../sound/port.ts';
import type { MicReport, Roads } from '../sound/roads.ts';
import type { EarAt, Say } from '../talk/cut-in.ts';
import { MOST, OWN, THINK_MAX, gainOf, learn } from '../talk/cut-in.ts';
import type { Out, ToHer } from '../talk/lines.ts';
import type { Clock, Connect, LineSocket, Piece } from '../talk/talk-line.ts';
import { N12, N14, N7, makeTalk } from './talk.ts';
import type { View } from './talk.ts';
import type { ThreadView } from './thread.ts';

const EAR: EarAt = { floor: 0.03, echo: 0.1, duckMs: 100, duck: 0.3, stopMs: 500, gapMs: 200, headMs: 1500, firstMs: 1000, firstStopMs: 160, againMs: 320, sureMs: 1000, waitMs: 1200, rowMax: 10, think: true, speaker: false };
const LOUDSPEAKER = { out: 'speaker', ear: { ...EAR, speaker: true } } as const;   // her line says that the loudspeaker may be used too
const flush = () => new Promise((r) => setImmediate(r));
const LOUD = 0.12, SOFT = 0.004;                       // his voice; the room
// 20 ms of his sound; mark: its first sample holds a number, so that a test can see which frames came through
const frame = (level: number, mark: number) => { const a = new Int16Array(320); for (let i = 1; i < 320; i++) a[i] = Math.round(level * 32767) * (i % 2 ? 1 : -1); a[0] = mark; return a.buffer; };
const markOf = (b: ArrayBuffer) => new Int16Array(b)[0];
// 250 ms of her sound
const hers = (level = 0.2) => { const a = new Int16Array(6000); for (let i = 0; i < a.length; i++) a[i] = Math.round(level * 32767) * (i % 2 ? 1 : -1); return a.buffer; };

type Sock = LineSocket & { sent: ToHer[]; bins: ArrayBuffer[]; log: string[] };
type Opt = { ear?: EarAt | null; clean?: boolean; bare?: boolean; level?: number; behind?: boolean; out?: Out; mic?: MicReport; roads?: Roads; voice?: number; room?: number };   // out: earbuds when not given
async function world(o: Opt = {}) {
  let now = 0;
  const waits: { at: number; f: () => void; on: boolean }[] = [];
  const clock: Clock = (ms, f) => { const w = { at: now + ms, f, on: true }; waits.push(w); return () => { w.on = false; }; };
  // the player: one piece after another by the clock; volume, pause and halt as the phone's
  let on: ((e: SoundEvent) => void) | null = null, queue: Piece[] = [], left = 0, paused = false, volume = 1, mic = false, lit = false;
  const lits: boolean[] = [];
  const played: { id: number; seq: number }[] = [], heard: { at: number; volume: number }[] = [];   // heard: each 20 ms in which she sounded
  const lengthMs = (p: Piece) => (1000 * p.pcm.byteLength) / 2 / p.sampleRate;
  const sound: Sound = {
    open: () => Promise.resolve({ ok: true, out: o.out ?? 'earbuds', ...(o.clean === false ? {} : { clean: true }), ...(o.mic ? { mic: o.mic } : {}) }), close: () => { queue = []; }, mic: (x) => { mic = x; },
    play: (p) => { queue.push(p); if (queue.length === 1) left = lengthMs(p); }, halt: () => { queue = []; paused = false; },
    listen: (f) => { on = f; return () => { on = null; }; },
    ...(o.bare ? {} : { volume: (v: number) => { volume = v; }, pause: () => { paused = true; }, resume: () => { paused = false; } }),
    awake: (x) => { lit = x; lits.push(x); },
  };
  let onThread: (v: ThreadView) => void = () => {};
  let onSent: (j: ToHer) => void = () => {};
  const sockets: Sock[] = [], views: View[] = [];
  const connect: Connect = () => {
    const s: Sock = { binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null, sent: [], bins: [], log: [],
      send(d: string | ArrayBuffer) { if (typeof d === 'string') { const j = JSON.parse(d) as ToHer; s.sent.push(j); s.log.push(j.type); onSent(j); } else { s.bins.push(d); s.log.push('bin'); } }, close() { s.onclose?.(); } };
    sockets.push(s);
    return s;
  };
  const m = makeTalk({ door: { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' }, connect, sound, outside: { take: () => false, listen: () => () => {} }, show: (v) => views.push(v), onThread: (v) => onThread(v), clock, now: () => now, ...(o.behind ? { behind: true } : {}) });
  const last = () => sockets.at(-1)!, her = (j: object) => last().onmessage?.({ data: JSON.stringify(j) });
  const up = (ear: EarAt | null = o.ear === undefined ? EAR : o.ear) => { last().onopen?.(); her({ type: 'line', hold: true, stopCall: true, ...(ear ? { liveEar: ear } : {}), ...(o.roads ? { micRoads: o.roads } : {}) }); };
  let marks = 0, frames = true, echo = 0;
  // ms of life: her player, the waits, and his sound (level) as the microphone hears it, with her echo in it
  const live = (ms: number, level = o.room ?? SOFT) => {
    const first = marks + 1;
    for (let t = 0; t < ms; t += 20) {
      now += 20;
      if (queue.length && !paused) {
        heard.push({ at: now, volume }); left -= 20;
        if (left <= 0) { const p = queue.shift()!; if (queue[0]) left += lengthMs(queue[0]); played.push({ id: p.id, seq: p.seq }); on?.({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq }); }
      }
      marks++;
      if (mic && frames) on?.({ type: 'frame', pcm: frame(Math.max(level, queue.length && !paused ? echo * volume : 0), marks) });
      for (const w of waits.filter((x) => x.on && x.at <= now)) { w.on = false; w.f(); }
    }
    return [first, marks];
  };
  const sounding = () => queue.length > 0 && !paused;
  const piece = (id: number, seq: number) => { her({ type: 'audio', id, seq, sampleRate: 24_000 }); last().onmessage?.({ data: hers(o.level) }); };
  const peeks = () => sockets.flatMap((s) => s.sent).filter((j) => j.type === 'peek');
  let ear: ((short: boolean) => Say) | null = null, open: number | null = null, listens = false;
  const later = (ms: number, f: () => void) => { waits.push({ at: now + ms, f, on: true }); };
  const told = (n: number, word: Say) => { open = null; her({ type: 'peek', n, say: word }); };
  const server = (j: ToHer) => {
    if (!ear) return;
    if (j.type === 'start') { if (open !== null) { const n = open; later(1, () => told(n, 'none')); open = null; } listens = true; later(60, () => her({ type: 'state', state: 'listening' })); }
    if (j.type === 'peek') { const { n, short } = j, f = ear; if (listens) return later(1, () => told(n, 'none')); open = n; later(120, () => { if (open === n) told(n, f(short)); }); }
  };
  onSent = server;
  const w = {
    real: (f: (short: boolean) => Say) => { ear = f; listens = false; },
    thread: (f: (v: ThreadView) => void) => { onThread = f; },
    m, sockets, live, her, piece, up, last, played, heard, sounding, peeks, views,
    volume: () => volume, mic: () => mic, lit: () => lit, lits, sound: (e: SoundEvent) => on?.(e), now: () => now, echo: (x: number) => { echo = x; }, mute: () => { frames = false; },
    sent: (type: string) => sockets.flatMap((s) => s.sent).filter((j) => j.type === type),
    say: (word: Say) => { const p = peeks().at(-1); assert.ok(p, 'nothing asked'); her({ type: 'peek', n: p.n, say: word }); },
    // the frames of his that went out after the last start of the newest line, by their marks (the sounds of questions are not of them)
    turnFrames: () => { const s = last(), at = s.log.lastIndexOf('start'), n = s.log.slice(0, at).filter((x) => x === 'bin').length; return s.bins.slice(n).filter((b) => b.byteLength === 640).map(markOf); },
    // her answer begins: two sentences of 8 and 4 pieces (2 s and 1 s)
    answer() { w.think(); her({ type: 'sentence', id: 1, text: 'Two pots are left on the shelf.', filler: false }); her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) piece(1, i); her({ type: 'sentence', id: 2, text: 'The glaze is dry.', filler: false }); for (let i = 1; i <= 4; i++) piece(2, i); },
    think() { her({ type: 'heard', text: 'how is the kiln' }); her({ type: 'state', state: 'thinking' }); },
  };
  up();
  await m.talk();
  her({ type: 'state', state: 'listening' });
  live(400, o.voice ?? LOUD); live(300);
  return w;
}
type World = Awaited<ReturnType<typeof world>>;
// her one stop, with the place she was at to the nearest 20 ms (the made-up player works in steps of 20 ms)
const stopped = (w: World) => { assert.equal(w.sent('stop').length, 1); const s = w.sent('stop')[0] as Extract<ToHer, { type: 'stop' }>; return s.at ? { ...s, at: { id: s.at.id, ms: 20 * Math.round(s.at.ms / 20 + 0.01) } } : s; };
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const whole = [...range(1, 8).map((seq) => ({ id: 1, seq })), ...range(1, 4).map((seq) => ({ id: 2, seq }))];
// her answer ends by itself and nothing of it was lost or said twice
function untouched(w: World) {
  w.her({ type: 'done', made: 2, sent: 2, played: 0 }); w.her({ type: 'state', state: 'idle' });
  w.live(4000);
  assert.deepEqual(w.played, whole, 'pieces of hers lost or said twice');
  assert.equal(w.sent('stop').length, 0, 'she was stopped');
  assert.equal(w.volume(), 1);
  assert.deepEqual(w.sent('played').map((j) => 'id' in j && j.id), [1, 2]);
}

test('a real cut-in: quieter in 0.12 s, silent in 0.52 s, her brain stopped once with where she was, and his turn has his sound from before his first word on, with no frame missing', async () => {
  const w = await world();
  w.answer(); w.live(1300);
  const t0 = w.now(), [firstWord] = w.live(120, LOUD);
  assert.equal(w.volume(), 0.3, 'not quieter after 0.12 s');
  w.live(400, LOUD);
  assert.equal(w.sounding(), false, 'still talking 0.52 s after his first sound');
  assert.deepEqual([w.peeks().length, w.sent('stop').length], [1, 0], 'her ear is asked first');
  w.live(200, LOUD);
  w.say('words');
  assert.ok(w.now() - t0 < 1000);
  assert.deepEqual(stopped(w), { type: 'stop', played: 0, voice: true, live: true, at: { id: 1, ms: 1800 } });   // 1.3 s, then 0.5 s until she was silent
  assert.equal(w.sent('start').length, 1, 'his turn waits for the end of hers');
  w.live(100, LOUD);
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' });
  assert.deepEqual(w.sent('start').at(-1), { ...w.sent('start')[0], voice: true, live: true });
  w.live(140, LOUD);
  w.her({ type: 'state', state: 'listening' });
  const [, end] = w.live(300, LOUD), got = w.turnFrames();
  assert.deepEqual(got, range(got[0], end), 'a frame is missing or out of order');
  assert.ok(got[0] < firstWord && got[0] >= firstWord - 15, `begins at frame ${got[0]}, his first word is ${firstWord}`);
  assert.equal(w.volume(), 1, 'her next answer would be quiet');
  w.answer(); w.live(100);
  assert.equal(w.sounding(), true, 'her next answer is silent');
});

test('"mm-hm" (0.4 s): she gets quieter and never stops; nothing of her answer is lost', async () => {
  const w = await world();
  w.answer(); w.live(1200);
  const n = w.heard.length;
  w.live(400, LOUD); w.live(240);
  assert.equal(w.heard.length - n, 32, 'she was silent for a moment');
  assert.deepEqual(w.peeks().map((p) => 'short' in p && p.short), [true]);
  w.live(200); w.say('back');
  untouched(w);
});

test('a short "Stop!": she stays low from his word until her ear has answered, and never gets louder before she is silent, with earbuds and on the loudspeaker; no word in it: she is back at full, and nothing of her is lost', async () => {
  for (const o of [{}, LOUDSPEAKER] as Opt[]) for (const word of ['words', 'none', null] as (Say | null)[]) {   // null: no answer in waitMs
    const w = await world(o), what = `${JSON.stringify(o)}, ${word}`;
    w.answer(); w.live(1300); const n = w.heard.length;
    w.live(300, LOUD); w.live(240); assert.equal(w.peeks().length, 1, what);
    w.live(300); assert.equal(w.volume(), 0.3, `${what}: louder again while he waits for her to stop`);
    if (word) w.say(word); else w.live(1200);
    const low = w.heard.slice(n).map((x) => x.volume); assert.ok(low.lastIndexOf(1) < low.indexOf(0.3) || word === null, `${what}: she got louder in between`);
    if (word === 'words') { assert.equal(w.sent('stop').length, 1); assert.equal(w.sounding(), false, what); } else { assert.equal(w.volume(), 1, what); untouched(w); }
  }
});

test('the loudspeaker: four short sounds of his, one right after another, never make her deaf to his normal voice', async () => {
  const w = await world({ level: 0.6, out: 'speaker', ear: { ...EAR, speaker: true, echo: 0.02, firstMs: 0, gapMs: 300 } });
  w.answer(); w.live(400);
  for (let i = 0; i < 4; i++) { w.live(120, LOUD); w.live(320); if (w.peeks().length) w.say('none'); w.live(100); }
  const n = w.peeks().length; assert.equal(n, 4, 'she no longer hears him after some of them'); w.live(700, 0.06); assert.equal(w.peeks().length, n + 1, 'his voice no longer stops her'); w.say('words'); assert.equal(w.sent('stop').length, 1);
});

test('a "yeah" that her ear knows, and his next sentence as soon as she is back at full: he need not be louder for it, however short or long it was, with earbuds and on the loudspeaker', async () => {
  for (const o of [{}, LOUDSPEAKER] as Opt[]) for (const ms of [120, 260, 560]) {
    const w = await world({ level: 0.6, ...o }), what = `${JSON.stringify(o)}, ${ms} ms`;
    w.answer(); w.live(1300);
    for (let i = 0; i < 2; i++) { const n = w.peeks().length; w.live(ms, LOUD); w.live(ms > 500 ? 100 : 320); assert.equal(w.peeks().length, n + 1, `${what}: "yeah" ${i + 1} is not heard`); w.say('back'); w.live(ms > 500 ? 260 : 160); }
    const n = w.peeks().length; w.live(700, 0.1); assert.equal(w.peeks().length, n + 1, `${what}: his sentence is not heard`); w.say('words'); assert.equal(w.sent('stop').length, 1, what);
  }
});

test('the loudspeaker: her own leftover makes her silent and is gone while she is; that happens a few times at most, not all through her answer', async () => {
  const w = await world({ level: 0.6, out: 'speaker', ear: { ...EAR, speaker: true, echo: 0.02, firstMs: 0, gapMs: 300, duck: 1 } }); w.answer(); w.echo(0.06); let asked = 0;
  for (let i = 0; i < 100; i++) { w.live(100); if (w.peeks().length > asked) { asked = w.peeks().length; w.say('none'); } }
  assert.ok(asked >= 1 && asked <= 3, `she went silent ${asked} times`); assert.equal(w.sent('stop').length, 0);
});

test('a short sound in her first second, and a click before her ear has answered: she is silent until the answer; no words: she says that line again from its start, as without the click', async () => {
  for (const click of [false, true]) for (const word of ['words', 'none', null] as (Say | null)[]) {   // null: no answer in waitMs
    const w = await world(), what = `${click}, ${word}`;
    w.answer(); w.live(400); w.live(300, LOUD); w.live(220); assert.deepEqual([w.peeks().length, w.sounding()], [1, false], what);
    if (click) { w.live(20, LOUD); w.live(240); } else w.live(260);
    assert.equal(w.sounding(), false, `${what}: she talks before anybody knows what he said`);
    if (word) w.say(word); else w.live(1000);
    w.live(100);
    if (word === 'words') { assert.equal(w.sent('stop').length, 1, what); continue; }
    assert.equal(w.sounding(), true, what); w.live(4000); assert.equal(w.played.filter((p) => p.id === 1 && p.seq === 1).length, 2, `${what}: she went on in the middle of a word`);
  }
});

test('a cough: a short one changes nothing but her loudness; a long one makes her wait, and she goes on from the same place', async () => {
  for (const ms of [240, 700]) {
    const w = await world();
    w.answer(); w.live(1200);
    w.live(ms, LOUD); w.live(240); w.say('none'); w.live(200);
    assert.equal(w.sounding(), true, `${ms} ms: she did not go on`);
    untouched(w);
  }
});

test('a click right after his words, before her ear has answered: the answer still counts, and she stops; no words: she goes on from the same place', async () => {
  for (const word of ['words', 'none'] as const) {
    const w = await world();
    w.answer(); w.live(1300);
    w.live(560, LOUD); w.live(220); w.live(20, LOUD); w.live(240);   // his words, their end, the click, its end
    assert.deepEqual([w.peeks().length, w.sounding()], [1, false], 'she waits for the word about them');
    w.say(word);
    if (word === 'words') { assert.equal(w.sent('stop').length, 1, 'his words were lost'); assert.equal(w.sounding(), false); } else untouched(w);
  }
});

test('her own echo from the loudspeaker: under her gate it is nothing; louder, her ear knows her words, she goes on, and it does not happen again', async () => {
  const w = await world({ level: 0.6, ...LOUDSPEAKER });
  w.echo(0.05); w.answer(); w.live(1200);              // 0.05 is over the floor, but she plays at 0.6
  assert.deepEqual([w.peeks().length, w.volume()], [0, 1]);
  untouched(w);
  // worse: it passes her gate, also in her first second, and her ear cannot make words of it (there her line's more careful numbers help on the loudspeaker, so that word is with earbuds)
  for (const word of ['echo', 'none'] as Say[]) {
    const v = await world({ level: 0.6, ...(word === 'echo' ? LOUDSPEAKER : {}) });
    v.echo(0.3); v.answer();
    let asked = 0;
    for (let i = 0; i < 100; i++) { v.live(100); if (v.peeks().length > asked) { asked = v.peeks().length; v.say(word); } }
    assert.ok(asked >= 1 && asked <= 4, `${word}: disturbed ${asked} times`);
    v.her({ type: 'done' }); v.live(1000);
    assert.equal(v.sent('stop').length, 0, 'she stopped herself');
    assert.ok(v.played.some((p) => p.id === 2 && p.seq === 4), `${word}: she did not come to her end`);
  }
});

test('the loudspeaker: her microphone is shut while she talks, unless her line says yes to it; with earbuds in it is open', async () => {
  for (const [o, open] of [[{ out: 'speaker' }, false], [{ out: 'unknown' }, false], [LOUDSPEAKER, true], [{ out: 'earbuds' }, true]] as [Opt, boolean][]) {
    const w = await world(o), what = JSON.stringify(o);
    w.answer(); w.live(1200); assert.equal(w.mic(), open, what);
    if (open) continue;
    w.live(700, LOUD);
    assert.deepEqual([w.peeks().length, w.volume(), w.sounding()], [0, 1, true], what);
    untouched(w);                                             // also after her last word: the room still holds her voice
    assert.equal(w.mic(), false, what);
  }
});

test('the loudspeaker while she only thinks: her microphone is open; what he says then is his turn, whole, and she never talks into an open microphone', async () => {
  const w = await world({ out: 'speaker' });
  w.think(); w.live(300);
  assert.equal(w.mic(), true);
  const [a] = w.live(300, LOUD);
  w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
  w.live(260, LOUD);
  assert.deepEqual([w.heard.length, w.peeks().length, w.mic()], [0, 1, true], 'she began over him');
  w.say('words');
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' });
  const [, b] = w.live(100, LOUD), got = w.turnFrames();
  assert.deepEqual(got.slice(-(b - a + 1)), range(a, b), 'his words are not whole');
  // a cough while she thinks, over as her voice comes or in the middle of it: she talks, with the microphone shut, at full
  for (const ms of [60, 120, 200, 300]) {
    const v = await world({ out: 'speaker' });
    v.think(); v.live(300); v.live(ms, LOUD);
    v.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); v.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) v.piece(1, i);
    v.live(300); if (v.peeks().length) v.say('none'); v.live(500);
    assert.deepEqual([v.sounding(), v.mic(), v.volume(), v.sent('stop').length], [true, false, 1, 0], `${ms} ms`);
  }
});

test('he goes on with a short word that her ear cannot read ("and"), a breath, and then the rest, while she thinks: his turn has the word too, with no pause in front that would end it', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) for (const say of ['none', 'back'] as Say[]) {
    const w = await world({ out });
    w.think(); w.live(300);
    const [a, b] = w.live(240, LOUD); w.live(300); w.say(say); w.live(300);
    const [c] = w.live(560, LOUD); w.say('words');
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' });
    const [, d] = w.live(100, LOUD), got = w.turnFrames(), what = `${out}, ${say}`;
    assert.ok([...range(a, b), ...range(c, d)].every((x) => got.includes(x)), `${what}: a word is missing`);
    assert.equal(new Set(got).size, got.length, `${what}: a frame twice`);
    assert.ok(got.indexOf(c) - got.indexOf(b) <= 15, `${what}: ${20 * (got.indexOf(c) - got.indexOf(b))} ms of quiet inside: her server ends a turn after 320`);
    assert.ok(got.indexOf(a) <= 15);
  }
  const v = await world();                                    // long ago: it is no part of what he says now
  v.think(); v.live(300); const [a] = v.live(240, LOUD); v.live(300); v.say('none'); v.live(3500); v.live(560, LOUD); v.say('words');
  v.her({ type: 'done' }); v.her({ type: 'state', state: 'listening' }); v.live(100, LOUD);
  assert.ok(!v.turnFrames().includes(a));
});

test('he goes on while she thinks, and her whole answer is ready before she knows it: she stays silent and hears him on, also on the loudspeaker', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) {
    const w = await world({ out });
    w.think(); w.live(300);
    const [a] = w.live(300, LOUD);
    w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' });
    w.live(260, LOUD);
    assert.deepEqual([w.heard.length, w.mic(), w.peeks().length], [0, true, 1], `${out}: she began over him`);
    w.say('words'); w.live(40, LOUD); w.her({ type: 'state', state: 'listening' }); w.live(100, LOUD);
    assert.ok(w.turnFrames().includes(a), out);
    assert.equal(w.sent('stop').length, 1, out);
  }
});

test('her voice comes in the very moment he goes on: she waits, and hears him on, also on the loudspeaker; a click holds her no longer than it takes to know', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) for (const ms of [40, 100]) {
    const w = await world({ out }), what = `${out}, ${ms} ms`;
    const begins = (x: World) => { x.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); x.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) x.piece(1, i); };
    w.think(); w.live(300);
    const [a] = w.live(ms, LOUD); begins(w); w.live(520, LOUD);
    assert.deepEqual([w.heard.length, w.peeks().length, w.mic()], [0, 1, true], `${what}: she began over him`);
    w.say('words'); w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(100, LOUD);
    assert.ok(w.turnFrames().includes(a), what);
    const v = await world({ out });
    v.think(); v.live(300); v.live(40, LOUD); begins(v); v.live(260);
    assert.ok(v.sounding(), `${what}: a click held her`);
  }
  // his short word ends just as she begins, and he goes on over her first words: the word is in his turn too
  const w = await world();
  w.think(); w.live(300); const [a, b] = w.live(240, LOUD); w.live(100);
  w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
  w.live(200); w.say('none'); w.live(200); w.live(560, LOUD); w.say('words');
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(100, LOUD);
  assert.ok(range(a, b).every((x) => w.turnFrames().includes(x)), 'the short word is lost');
});

test('a short piece of his thought while she thinks, and her ear needs 0.3 s for it: her voice waits for the word, also on the loudspeaker; no word in it: she begins at once', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) for (const say of ['words', 'none'] as Say[]) {
    const w = await world({ out }), what = `${out}, ${say}`;
    w.think(); w.live(300); const [a] = w.live(440, LOUD);
    w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
    w.live(500);
    assert.deepEqual([w.peeks().length, w.heard.length], [1, 0], `${what}: she began before the answer`);
    w.say(say); w.live(40);
    assert.equal(w.sounding(), say === 'none', what);
    if (say === 'none') continue;
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(100);
    assert.ok(w.turnFrames().includes(a), what);
  }
  // a short word over her first words, then the rest over her voice: both are in his turn
  const v = await world();
  v.think(); v.live(300); v.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); v.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) v.piece(1, i);
  v.live(40); const [a, b] = v.live(240, LOUD); v.live(300); v.say('none'); v.live(100); v.live(560, LOUD); v.say('words');
  v.her({ type: 'done' }); v.her({ type: 'state', state: 'listening' }); v.live(100, LOUD);
  assert.ok(range(a, b).every((x) => v.turnFrames().includes(x)));
});

// Her real server ends his turn at an end mark, reads his words, and only then says heard and thinking: what he says from the mark on it never
// reads. upTo (in heard): the ms of his sound of this turn that are in his words.
test('he goes on after a pause of 0.3, 0.7 or 1.1 s, right across the end of his turn, her heard and her thinking: every frame of it is in his next turn, once and in order', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) for (const gap of [300, 700, 1100]) for (const late of [100, 300]) {
    const w = await world({ out }), what = `${out}, ${gap} ms, heard ${late} ms into it`;                       // 0.4 s of speech and 0.3 s of quiet are behind him
    if (gap > 300) w.live(gap - 300);
    const [a] = w.live(late, LOUD);
    w.her({ type: 'heard', text: 'how is the kiln', upTo: 600 });
    w.live(60, LOUD);                                         // the road between two lines of hers
    assert.equal(w.mic(), true, `${what}: the microphone shut`);
    w.her({ type: 'state', state: 'thinking' });
    const [, b] = w.live(700, LOUD);
    assert.ok(w.peeks().length > 0, `${what}: nothing asked`);
    w.say('words');
    w.her({ type: 'done' }); w.live(80, LOUD); w.her({ type: 'state', state: 'listening' });
    const [, c] = w.live(200, LOUD), got = w.turnFrames();
    assert.deepEqual(got.filter((x) => x >= a), range(a, c), `${what}: lost, doubled or out of order (${b})`);
    assert.ok(got.length - (c - a + 1) <= 15, `${what}: more than 0.3 s in front`);
    assert.ok(got.every((x) => x > 30), `${what}: sound that she has read already`);
  }
});

test('nothing after his pause: her heard with upTo changes nothing; no question, and she answers', async () => {
  const w = await world();
  w.live(600); w.her({ type: 'heard', text: 'how is the kiln', upTo: 600 }); w.her({ type: 'state', state: 'thinking' }); w.live(600);
  assert.deepEqual([w.peeks().length, w.sent('stop').length], [0, 0]);
});

test('his short sound ended 0.2 s ago and her ear has not said what it was when her voice comes: she waits for that, also on the loudspeaker', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) for (const say of ['words', 'none', 'back'] as Say[]) {
    const w = await world({ out }), what = `${out}, ${say}`;
    w.think(); w.live(300); const [a, b] = w.live(140, LOUD); w.live(220);
    assert.equal(w.peeks().length, 1, what);
    w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
    w.live(400);
    assert.deepEqual([w.heard.length, w.mic()], [0, true], `${what}: she began before the answer`);
    w.say(say); w.live(40);
    assert.equal(w.sounding(), say !== 'words', what);
    if (say !== 'words') { w.live(2100); assert.deepEqual(w.played, whole.slice(0, 8), what); continue; }
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(100);
    assert.ok(range(a, b).every((x) => w.turnFrames().includes(x)), what);
  }
});

test('other voices while she thinks: after thinkMax cuts with no word of hers between them she answers; six pieces of a thought are never too many; her voice starts the count anew', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) {
    const w = await world({ out, ear: { ...EAR, rowMax: 2 } });
    const cut = () => { w.think(); w.live(300); const n = w.peeks().length; w.live(560, LOUD); if (w.peeks().length === n) return false; w.say('words'); w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300); return true; };
    for (let i = 1; i <= 8; i++) assert.equal(cut(), true, `${out}: piece ${i} of his thought is not heard`);
    assert.equal(cut(), false, `${out}: no end to it`);
    w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); w.live(2100);
    assert.deepEqual(w.played, whole.slice(0, 8), out);
    w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300);
    assert.equal(cut(), true, `${out}: the count did not start anew`);
  }
});

test('a television that cuts her off now over her voice, now while she thinks: the turns of both come to an end (rowMax and thinkMax), and only an answer played to its end starts the counts anew; the talk goes on', async () => {
  for (const out of ['earbuds', 'speaker'] as Out[]) {
    const w = await world({ out, ear: { ...EAR, speaker: true } });
    const next = () => { w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300); };
    const cut = (over: boolean) => {
      if (over) { w.answer(); w.live(1200); } else { w.think(); w.live(300); }
      const n = w.peeks().length; w.live(560, LOUD);
      if (w.peeks().length === n) return false;
      w.say('words'); next(); return true;
    };
    const rest = () => { if (!w.sounding()) { w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i); } w.her({ type: 'done' }); w.live(3500); w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300); };
    let cuts = 0;
    for (let i = 1; i <= 7; i++) { assert.equal(cut(false), true); cuts++; }
    assert.equal(cut(true), true, 'over her voice'); cuts++;
    assert.equal(cut(false), true, `${out}: cut ${cuts + 1}`); cuts++;      // the eighth while she thinks
    assert.equal(cut(false), false, `${out}: her voice that he did not let finish started the count anew`);
    assert.equal(w.sent('stop').length, cuts);
    rest();
    assert.equal(w.views.at(-1)!.state !== 'idle' && w.mic(), true, `${out}: the talk ended`);
    for (let i = 1; i <= 3; i++) assert.equal(cut(i % 2 === 0), true, `${out}: the count did not start anew after a whole answer`);
  }
});

test('a television that never stops talking: eight cuts while she thinks, one over her voice, and so on: at most rowMax + thinkMax paid turns before she says one answer to its end', async () => {
  const w = await world({ ear: { ...EAR, speaker: true } });
  let cuts = 0, whole = false;
  for (let turn = 1; turn <= 120 && !whole; turn++) {
    w.think();
    const before = w.played.length, over = turn % 9 === 0, stops = w.sent('stop').length;
    const talks = () => { const n = w.peeks().length; w.live(560, LOUD); if (w.peeks().length > n && w.sent('stop').length === stops) w.say('words'); };
    if (!over) talks();
    if (w.sent('stop').length === stops) {                    // she may answer; the television talks on over all of it
      w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
      w.live(1100);
      for (let i = 0; i < 6 && w.sent('stop').length === stops; i++) { talks(); w.live(300); }
      whole = w.sent('stop').length === stops && w.played.length - before === 8;
    }
    cuts = w.sent('stop').length;
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300);
  }
  assert.equal(whole, true, 'she never got to say an answer');
  assert.equal(cuts, EAR.rowMax + THINK_MAX);
});

test('nothing of his sound stays in memory after End, no room in her plan, a call, or a line that dropped; after a turn of hers that went wrong only the newest 0.3 s', async () => {
  const wrong = await world();
  assert.ok(wrong.m.holds() > 15);
  wrong.her({ type: 'error', code: 'ears' });
  assert.ok(wrong.m.holds() <= 15, 'the talk goes on, and no more of his sound waits than before each word of his');
  const over: [string, (w: World) => void][] = [['End', (w) => w.m.end()], ['no room in her plan', (w) => w.her({ type: 'error', code: 'plan_limit' })], ['a call', (w) => w.sound({ type: 'taken' })], ['the app closes', (w) => w.m.close()], ['the line dropped', (w) => w.last().onclose?.()]];
  for (const [name, end] of over) {
    const w = await world();                                  // he has spoken 0.4 s in this turn
    assert.ok(w.m.holds() > 0, name);
    end(w); await flush();
    assert.equal(w.m.holds(), 0, name);
  }
  const w = await world();                                    // the line drops while he has the floor: his sound waits for the next line, and goes when the talk ends
  w.answer(); w.live(1200); w.live(560, LOUD); w.last().onclose?.();
  assert.ok(w.m.holds() > 0);
  w.live(31_000);
  assert.equal(w.m.holds(), 0, '30 s with no line');
});

test('a noise made her drop her answer, and she answers what he had said: his words stand once in the thread', async () => {
  const w = await world(), t: string[][] = [];
  w.thread((v) => t.push(v.items.map((x) => x.text)));
  w.think(); w.live(300); w.live(560, LOUD); w.say('words'); w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(1500);
  w.her({ type: 'heard', text: 'how is the kiln', again: true }); w.her({ type: 'state', state: 'thinking' });
  w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
  w.live(300);
  assert.ok(w.sounding());
  assert.deepEqual(t.at(-1), ['how is the kiln', 'Two pots are left.']);
});

test('a short sound in her first second: silent at once, and after 0.32 s of quiet she says that line again from its start', async () => {
  const w = await world();
  w.answer(); w.live(400);
  w.live(180, LOUD);
  assert.equal(w.sounding(), false, 'not silent after 0.18 s');
  w.live(60, LOUD); w.live(220); w.say('back');
  assert.equal(w.sounding(), false, 'back too early: he may go on');
  w.live(140);
  assert.equal(w.sounding(), true, 'she did not come back');
  w.her({ type: 'done' }); w.live(4000);
  assert.deepEqual(w.played, [{ id: 1, seq: 1 }, { id: 1, seq: 2 }, ...whole], 'the line again from its start, then on');
  assert.equal(w.sent('stop').length, 0);
});

test('a real cut-in in her first second: silent at once, and his words stop her', async () => {
  const w = await world();
  w.answer(); w.live(200);
  w.live(520, LOUD); w.say('words');
  assert.deepEqual(stopped(w), { type: 'stop', played: 0, voice: true, live: true, at: { id: 1, ms: 360 } });
});

test('a very short "no" or "wait" (0.22 s): too short to make her silent, but her ear hears the word: she stops, and his turn has that word', async () => {
  const w = await world();
  w.answer(); w.live(1300);
  const [a, b] = w.live(220, LOUD); w.live(300);
  assert.equal(w.sent('stop').length, 0);
  w.say('words');
  assert.deepEqual([w.sent('stop').length, w.sounding()], [1, false]);
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' });
  const got = w.turnFrames();
  assert.ok(range(a, b).every((x) => got.includes(x)), 'the word itself is not in his turn');
});

test('"no" and then his sentence, before her ear has said a word: one cut-in, and both are in his turn', async () => {
  const w = await world();
  w.answer(); w.live(1300);
  const [a] = w.live(200, LOUD); w.live(260);
  const [, b] = w.live(600, LOUD); w.say('words');
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' });
  const got = w.turnFrames();
  assert.ok(range(a, b).every((x) => got.includes(x)));
  assert.equal(w.sent('stop').length, 1);
});

test('the line drops in the middle: his sound is kept and goes first into his turn on the next line, which knows nothing of the old one', async () => {
  const w = await world();
  w.answer(); w.live(1200);
  const [a] = w.live(560, LOUD);
  w.last().onclose?.();
  w.live(600, LOUD);
  assert.equal(w.sockets.length, 2, 'no new line');
  w.up();
  const start = w.last().sent.find((j) => j.type === 'start');
  assert.ok(start && !('voice' in start), 'the new line has no turn that his voice stopped');
  w.live(100, LOUD); w.her({ type: 'state', state: 'listening' });
  const [, b] = w.live(200, LOUD), got = w.turnFrames();
  assert.deepEqual(got.slice(-(b - a + 1)), range(a, b), 'his sentence is not whole');
});

test('the line drops after her done while she still plays: her answer plays to its end; the numbers of the new line wait for his turn; if he was over her voice, he keeps the floor', async () => {
  const w = await world();
  w.answer(); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); w.live(1200);
  w.last().onclose?.(); w.live(600); w.up(); w.live(1300, LOUD);
  assert.deepEqual([w.played, w.last().sent.map((j) => j.type), w.volume()], [whole, ['start'], 1]);
  w.her({ type: 'state', state: 'listening' }); w.live(200, LOUD);
  assert.ok(w.turnFrames().length > 0);
  w.answer(); w.live(1200);
  assert.equal(w.mic(), true, 'he can cut in again on the new line');
  const v = await world();
  v.answer(); v.her({ type: 'done' }); v.her({ type: 'state', state: 'idle' }); v.live(1200);
  const [a] = v.live(560, LOUD);
  v.last().onclose?.();
  assert.equal(v.sounding(), false, 'she talks over him');
  v.live(600, LOUD); v.up(); v.live(60, LOUD); v.her({ type: 'state', state: 'listening' });
  const [, b] = v.live(100, LOUD), got = v.turnFrames();
  assert.deepEqual(got.slice(-(b - a + 1)), range(a, b), 'his sentence is not whole');
});

test('the line drops between two sounds: nothing is left over; the new line has no numbers (an older server): the microphone is off while she talks', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.last().onclose?.(); w.live(600); w.up(null);
  w.her({ type: 'state', state: 'listening' });
  assert.deepEqual(w.turnFrames(), []);
  w.live(100); w.answer(); w.live(1200, LOUD);
  assert.deepEqual([w.mic(), w.peeks().length, w.sounding()], [false, 0, true]);
});

test('no cut-in, and all as before: a server without the numbers, a phone whose echo cancelling did not start, or an old native part', async () => {
  for (const o of [{ ear: null }, { ...LOUDSPEAKER, clean: false }, { bare: true }] as Opt[]) {
    const w = await world(o);
    w.answer(); w.live(1000, LOUD);
    assert.deepEqual([w.mic(), w.peeks().length, w.volume(), w.sounding()], [false, 0, 1, true], JSON.stringify(o));
    untouched(w);
  }
});

test('her ear gives no answer: no sound of his, short or long, ends her answer; she goes on from the same place', async () => {
  for (const ms of [200, 700, 2000]) for (const at of [300, 1200]) {
    const v = await world();
    v.answer(); v.live(at); v.live(ms, LOUD); v.live(3500 - ms);
    assert.equal(v.sent('stop').length, 0, `${ms} ms from ${at} ms: she was stopped by a sound that nobody read`);
    if (at === 300 && ms === 200) continue;                    // in her first second she says that line again: its own test
    untouched(v);
  }
});

test('her ear is slow, and then it does say words while he still talks: she stops', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(1700, LOUD); w.say('words');
  assert.equal(w.sent('stop').length, 1);
});

test('a noise that goes on (a vacuum cleaner): asked twice, then she talks on over it', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(600, LOUD); w.say('none'); w.live(500, LOUD);
  assert.deepEqual([w.peeks().length, w.sounding()], [2, false]);
  w.say('none');
  w.live(1000, LOUD);
  assert.deepEqual([w.peeks().length, w.sounding(), w.volume()], [2, true, 1]);
  untouched(w);
});

test('he goes on while she thinks (his pause ended his turn too early): she never begins over him, and what he says is his turn from its first word', async () => {
  const w = await world();
  w.think(); w.live(300);
  const [a] = w.live(300, LOUD);
  w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); w.piece(1, 1);
  w.live(260, LOUD);
  assert.deepEqual([w.heard.length, w.peeks().length], [0, 1], 'she began over him');
  w.say('words');
  assert.equal(w.sent('stop').length, 1);
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' });
  assert.ok(w.turnFrames().includes(a));
});

test('his cut-in turn had no word in it after all: the talk stays open and she listens; a silent turn of his own still closes it', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(600, LOUD); w.say('words');
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(100);
  w.her({ type: 'error', code: 'empty' });
  assert.equal(w.sent('start').length, 3);
  assert.equal(w.views.at(-1)!.note, '');
  w.her({ type: 'state', state: 'listening' }); w.her({ type: 'error', code: 'empty' });
  assert.equal(w.views.at(-1)!.note, N12);
});

test('she is silent for him and the microphone gives nothing any more: she talks on after 3 s, never silent for good', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(560, LOUD); w.say('back'); w.mute(); w.live(6100);
  assert.equal(w.sounding() || w.played.length === whole.length, true);
  untouched(w);
});

test('Talk and End while she is silent for him act as before, and her next answer sounds at full', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(560, LOUD);
  void w.m.talk();
  assert.deepEqual(w.sent('stop').at(-1), { type: 'stop', played: 0 });
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(400);
  w.answer(); w.live(100);
  assert.deepEqual([w.volume(), w.sounding()], [1, true]);
  w.live(1100); w.live(560, LOUD); w.m.end();
  assert.equal(w.sent('stop').length, 2);
  await flush();
});

// ---- the reviewer's findings, Dec 22

test('the line drops while he speaks and nothing of hers was given yet: her next answer sounds', async () => {
  const w = await world();
  w.think(); w.live(200); w.live(200, LOUD);                // silent at once: a pause of a player that has nothing to play
  w.last().onclose?.(); w.live(600, LOUD);
  w.up(); w.her({ type: 'state', state: 'listening' }); w.live(100);
  w.answer(); w.live(200);
  assert.equal(w.sounding(), true, 'silent for good');
});

test('a short "yes" or "no" on her last word, or right after it, is in his turn whole', async () => {
  for (const [name, before, answer] of [['on her last word', 80, null], ['her ear says a listening sound', 80, 'back'], ['her ear says no cut-in word', 80, 'none'], ['after her last word', -60, null]] as [string, number, Say | null][]) {
    const w = await world();
    w.answer(); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' });
    w.live(3000 - before);
    const [a, b] = w.live(260, LOUD);
    w.live(280);
    if (before > 0) assert.deepEqual([w.peeks().length, w.sent('start').length], [1, 1], `${name}: her ear says first whether it was she`);
    if (answer) w.say(answer); else if (before > 0) w.live(1200);   // no answer: it counts as his
    w.live(100);
    assert.equal(w.sent('start').length, 2, `${name}: his turn was not asked for`);
    w.her({ type: 'state', state: 'listening' });
    const [, end] = w.live(200), got = w.turnFrames();
    assert.ok(range(a, end).every((x) => got.includes(x)), `${name}: ${b - a + 1 - got.filter((x) => x >= a && x <= b).length} frames of the word are missing`);
    assert.equal(w.sent('stop').length, 0, name);
    assert.equal(w.volume(), 1, name);
    w.her({ type: 'error', code: 'empty' });                 // it was a cough after all: the talk stays open
    assert.equal(w.views.at(-1)!.note, '', name);
  }
});

test('he starts a long sentence on her last word: nothing is stopped, and it is his turn from its first word', async () => {
  const w = await world();
  w.answer(); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' });
  w.live(2920);
  const [a] = w.live(700, LOUD); w.say('words'); w.live(800, LOUD);
  assert.deepEqual([w.sent('stop').length, w.peeks().length, w.sent('start').length], [0, 1, 2]);
  w.her({ type: 'state', state: 'listening' });
  const [, b] = w.live(100, LOUD), got = w.turnFrames();
  assert.ok(range(a, b).every((x) => got.includes(x)));
});

test('against her real server\'s ways: her own last words never become a turn of his, however late they come; a short "yes" there, or his sentence, is in his turn whole', async () => {
  const count: Record<string, number> = {};
  for (const from of [500, 420, 340, 260, 180, 100, 40]) for (const ms of [140, 260, 460, 640]) for (const word of ['echo', 'back', 'words', 'none'] as Say[]) {
    if (from > ms + 340) continue;                           // over and explained while she still talks: other tests
    // an echo ends with her voice: no more than 0.1 s after her end, and not while she is silent for it
    if (word === 'echo' && (ms - from > 100 || (from >= 500 && ms > 500))) continue;
    const w = await world(), what = `${ms} ms from ${from} ms before her end, ${word}`;
    w.answer(); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' });
    w.real(() => word);
    w.live(2980 - from);
    const [a, b] = w.live(ms, LOUD);
    w.live(900);
    assert.ok(w.sent('start').length === 2 || w.sent('stop').length, `${what}: no next turn`);
    if (w.sent('stop').length) { assert.equal(word, 'words', what); continue; }          // he cut her off before her end
    const got = w.turnFrames();
    if (word === 'echo') assert.ok(!got.some((x) => x >= a && x <= b), `${what}: her own words became his turn`);
    else if (w.peeks().length && ms - from >= -100) assert.ok(range(a, b).every((x) => got.includes(x)), `${what}: his word is not whole`);
    count[word] = (count[word] ?? 0) + 1;
  }
  assert.ok(Object.values(count).every((n) => n > 5), JSON.stringify(count));
});

test('the microphone gives nothing any more while her ear is to be asked: his turn is still asked for', async () => {
  const w = await world();
  w.answer(); w.her({ type: 'done' }); w.live(2900); w.live(100, LOUD); w.mute(); w.live(2200);
  assert.equal(w.sent('start').length, 2);
});

test('he pauses in the middle of a thought and goes on while she only thinks: no count of it, also the fifth time', async () => {
  const w = await world();
  for (let i = 1; i <= 5; i++) {
    w.think(); w.live(300);
    const [a] = w.live(560, LOUD); w.say('words');
    assert.equal(w.sent('stop').length, i, `time ${i}`);
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' });
    assert.ok(w.turnFrames().includes(a), `time ${i}: his words are lost`);
    w.live(300);
  }
});

test('steady noise in the room: a turn with no word closes the talk, as without the cut-in', async () => {
  const w = await world();
  w.think(); w.her({ type: 'done' }); w.live(60, LOUD);      // an answer with no voice; the noise is there before his turn
  w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD);
  w.her({ type: 'error', code: 'empty' });
  assert.equal(w.views.at(-1)!.note, N12);
  const v = await world();                                   // after her voice the first empty turn is forgiven, the next is not
  v.answer(); v.her({ type: 'done' }); v.live(1200); v.live(1500, LOUD); if (v.peeks().length) v.say('none'); v.live(2600, LOUD);   // the second question gets no answer: she talks on after 1.2 s, to her end
  for (let i = 0; i < 6 && v.views.at(-1)!.note !== N12; i++) { v.live(100, LOUD); v.her({ type: 'state', state: 'listening' }); v.live(300, LOUD); v.her({ type: 'error', code: 'empty' }); }
  assert.equal(v.views.at(-1)!.note, N12, 'open for good');
  assert.ok(v.sent('start').length <= 4, String(v.sent('start').length));
});

test('he can still cut in after ten coughs and ten mm-hms of any length, in one answer of hers, and after ten while she thinks', async () => {
  for (const [ms, word] of [[120, 'back'], [140, 'none'], [400, 'back'], [540, 'none'], [600, 'none'], [660, 'back']] as [number, Say][]) for (const where of ['talks', 'thinks']) {
    const w = await world(), what = `${ms} ms (${word}) while she ${where}`;
    const nothing = () => { w.live(ms, LOUD); w.live(240); if (w.peeks().length) w.say(word); w.live(600); };
    if (where === 'thinks') { w.think(); for (let i = 0; i < 10; i++) nothing(); }
    w.answer(); for (let i = 5; i <= 80; i++) w.piece(2, i);
    w.live(1100);
    if (where === 'talks') for (let i = 0; i < 10; i++) nothing();
    assert.equal(w.sent('stop').length, 0, what);
    w.live(560, LOUD); assert.equal(w.sounding(), false, `${what}: his voice no longer counts`);
    w.say('words');
    assert.equal(w.sent('stop').length, 1, what);
  }
});

test('her echo gate falls back in the turns after a real echo', async () => {
  const w = await world({ level: 0.6, ...LOUDSPEAKER });
  w.echo(0.3); w.answer();
  let asked = 0;
  for (let i = 0; i < 30; i++) { w.live(100); if (w.peeks().length > asked) { asked = w.peeks().length; w.say('echo'); } }
  assert.ok(asked >= 1);
  w.echo(0);
  for (let i = 0; i < 4; i++) { w.her({ type: 'done' }); w.live(3000); w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300); w.answer(); w.live(1100); }
  w.live(560, LOUD); w.say('words');
  assert.equal(w.sent('stop').length, 1);
});

test('a question goes out with where she is, so that her ear can tell her own words from his', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(560, LOUD);
  const p = w.peeks()[0] as Extract<ToHer, { type: 'peek' }>;
  assert.equal(p.at?.id, 1);
  assert.ok(Math.abs(p.at!.ms - 1700) <= 40, String(p.at!.ms));
});

test('he cuts in between two sentences: the one he heard whole is named with all of its sound', async () => {
  const w = await world();
  w.think(); w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' });
  for (let i = 1; i <= 6; i++) w.piece(1, i);
  w.live(1700);                                              // all of it has played; the next sentence is not here yet
  w.live(560, LOUD); w.say('words');
  assert.deepEqual(stopped(w).at, { id: 1, ms: 1500 });
});

test('silent for him before her first sound: where she went silent is her start', async () => {
  const w = await world();
  w.think(); w.live(200); w.live(300, LOUD);
  w.her({ type: 'sentence', id: 1, text: 'Two pots are left.', filler: false }); w.her({ type: 'state', state: 'speaking' }); for (let i = 1; i <= 8; i++) w.piece(1, i);
  w.live(260, LOUD); w.say('none'); w.live(240);              // she begins now
  assert.equal(w.sounding(), true);
  w.live(560, LOUD); w.say('words');
  const at = stopped(w).at!;
  assert.ok(Math.abs(at.ms - w.heard.length * 20) <= 40, `${at.ms} told, ${w.heard.length * 20} played`);
});

test('five cut-ins in a row, each over an answer that he does not let her finish: five stops', async () => {
  const w = await world();
  for (let i = 1; i <= 5; i++) {
    w.answer(); w.live(1200); w.live(i % 2 ? 560 : 220, LOUD); w.live(300); w.say('words');
    assert.equal(w.sent('stop').length, i, `time ${i}`);
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD);
  }
});

test('a television, with a rowMax of 3 from her line: after three cut-ins in a row she finishes her answer; then it may be cut again; his tap starts the count anew', async () => {
  const w = await world({ ear: { ...EAR, rowMax: 3 } });
  const cut = () => { w.answer(); w.live(1200); w.live(560, LOUD); if (w.sent('stop').length < want) w.say('words'); w.her({ type: 'done' }); };
  let want = 0;
  for (want = 1; want <= 3; want++) { cut(); assert.equal(w.sent('stop').length, want); w.her({ type: 'state', state: 'listening' }); w.live(200, LOUD); }
  const asked = w.peeks().length, n = w.played.length;
  w.answer(); w.live(1200, LOUD);
  assert.deepEqual([w.peeks().length, w.sounding(), w.mic(), w.volume()], [asked, true, false, 1], 'the fourth in a row');
  w.her({ type: 'done' }); w.live(2500);
  assert.equal(w.played.length - n, whole.length, 'she did not finish');
  w.her({ type: 'state', state: 'listening' }); w.live(300, LOUD); w.live(300);
  want = 4; cut();
  assert.equal(w.sent('stop').length, 4, 'after a whole answer he may cut in again');
});

test('the screen stays on while a talk is open, also while nobody touches it, and goes back to normal however the talk ends', async () => {
  const over: [string, (w: World) => void][] = [
    ['End', (w) => w.m.end()], ['a call', (w) => w.sound({ type: 'taken' })],
    ['no room in her plan', (w) => w.her({ type: 'error', code: 'plan_limit' })], ['30 s with no line', (w) => { w.last().onclose?.(); w.live(31_000); }], ['the app closes', (w) => w.m.close()],
  ];
  for (const [name, end] of over) {
    const w = await world();
    assert.equal(w.lit(), true, name);
    w.answer(); w.live(2000); w.m.front(false); w.m.front(true); w.live(500);
    assert.deepEqual(w.lits, [true], `${name}: not once for the whole talk`);
    end(w); await flush();
    if (name !== 'the app closes') assert.equal(w.views.at(-1)!.state, 'idle', name);   // then nothing is drawn any more
    assert.deepEqual(w.lits, [true, false], name);
    w.live(1000);
    assert.equal(w.lit(), false, name);
  }
});

test('the app goes to the background while she talks: the microphone closes and she talks on; back in front it opens; with his own yes it stays', async () => {
  const w = await world();
  w.answer(); w.live(1200); w.live(200, LOUD);
  assert.equal(w.mic(), true);
  w.m.front(false);
  assert.deepEqual([w.mic(), w.volume(), w.sounding()], [false, 1, true]);
  w.live(300, LOUD); w.m.front(true); w.live(20);
  assert.equal(w.mic(), true);
  w.live(400); w.live(560, LOUD); w.m.front(false);          // she was silent for him
  assert.deepEqual([w.mic(), w.sounding()], [false, true]);
  const v = await world({ behind: true });
  v.answer(); v.live(1200); v.m.front(false);
  assert.equal(v.mic(), true);
});

// the roads of his microphone (sound/roads.ts): earbuds without Apple's call processing, where he is much quieter
const mic = (road: MicReport['road'], more: Partial<MicReport> = {}): MicReport => ({ road, asked: road, fell: null, in: 'bluetooth', out: 'earbuds', rate: 48_000, channels: 1, processing: road === 'call', mode: 'standard', muted: false, delayMs: 12, ...more });
const ROADS: Roads = { earbuds: 'plain', speaker: 'call' };
for (const [db, voice] of [[0, LOUD], [20, LOUD / 10], [34, LOUD / 50]] as const) {
  test(`earbuds with no call processing, his voice ${db} dB quieter: he cuts her off as before, and the quiet room does not`, async () => {
    const w = await world({ clean: false, mic: mic('plain'), roads: ROADS, voice, room: voice / 30 });
    w.answer(); w.live(1300);
    assert.deepEqual([w.volume(), w.peeks().length], [1, 0], 'the room counted as his voice');
    w.live(120, voice);
    assert.equal(w.volume(), 0.3, 'not quieter after 0.12 s');
    w.live(600, voice);
    w.say('words');
    assert.equal(stopped(w).at?.id, 1);
  });
}

test('a typed line in an open talk teaches nothing about his voice, in the first turn and in a later one', async () => {
  const w = await world({ clean: false, mic: mic('plain'), roads: ROADS, voice: 0.0004, room: 0.0004 });   // he has said nothing yet: only the room
  const type = (text: string) => { assert.equal(w.m.send(text), true); w.answer(); };
  const noise = () => { w.live(1300, 0.004); assert.deepEqual([w.volume(), w.peeks().length], [1, 0], 'a noise in the room made her quiet'); };
  type('how is the kiln'); noise();
  w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); w.live(4000, 0.0004);
  w.her({ type: 'state', state: 'listening' }); w.live(700, 0.0004);
  type('and the shelf'); noise();
});

test('the call road weighs his sound as it always did, also when he is quiet', async () => {
  const w = await world({ mic: mic('call'), roads: ROADS, voice: 0.012 });
  w.answer(); w.live(1300); w.live(1000, 0.012);
  assert.deepEqual([w.volume(), w.peeks().length], [1, 0]);
});

test('how much louder: his words say it, not one click, a silence teaches nothing, and there is a most', () => {
  const quiet = Array.from({ length: 50 }, () => frame(0.0001, 0)), words = [...quiet, ...Array.from({ length: 10 }, () => frame(OWN / 10, 0)), frame(0.9, 0), frame(0.9, 0)];
  assert.ok(Math.abs(gainOf(learn(0, words)) - 10) < 0.3, String(gainOf(learn(0, words))));
  assert.equal(learn(0.05, []), 0.05);
  assert.deepEqual([gainOf(0), gainOf(0.5), gainOf(1e-6)], [1, 1, MOST]);
  assert.ok(Math.abs(learn(0.1, words) - Math.sqrt(0.1 * (OWN / 10))) < 1e-3, 'halfway with what was known');
});

test('how his microphone runs goes to a line that gave roads: at the opening, at each change, and again on a new line; to any other line nothing', async () => {
  const w = await world({ mic: mic('plain'), roads: ROADS });
  assert.deepEqual(w.sent('mic'), [{ type: 'mic', ...mic('plain') }]);
  w.sound({ type: 'mic', report: mic('call', { asked: 'plain', fell: 'zeros' }) });
  assert.deepEqual(w.sent('mic').at(-1), { type: 'mic', ...mic('call', { asked: 'plain', fell: 'zeros' }) });
  w.last().onclose?.(); w.live(1000); w.up();
  assert.deepEqual(w.last().sent.filter((j) => j.type === 'mic'), [{ type: 'mic', ...mic('call', { asked: 'plain', fell: 'zeros' }) }]);
  w.m.end();
  const old = await world({ mic: mic('call') });
  old.sound({ type: 'mic', report: mic('call', { out: 'speaker' }) });
  assert.equal(old.sent('mic').length, 0);
});

test('a talk that moves from the loudspeaker to earbuds with no call processing: from then on he can talk over her', async () => {
  const w = await world({ out: 'speaker', mic: mic('call', { in: 'phone', out: 'speaker' }), roads: ROADS });
  w.answer(); w.live(1000);
  assert.equal(w.mic(), false, 'on the loudspeaker the microphone is shut while she talks');
  w.sound({ type: 'mic', report: mic('plain') });
  assert.equal(w.mic(), true);
  w.live(120, LOUD);
  assert.equal(w.volume(), 0.3);
  w.sound({ type: 'mic', report: mic('plain', { out: 'speaker' }) });
  assert.equal(w.mic(), false, 'the loudspeaker again');
  const loud = await world({ ...LOUDSPEAKER, mic: mic('call', { in: 'phone', out: 'speaker' }), roads: ROADS });
  loud.answer(); loud.live(1000);
  assert.equal(loud.mic(), true, 'her line allows the loudspeaker, and her own sound is taken out');
  loud.sound({ type: 'mic', report: mic('plain', { out: 'speaker' }) });
  assert.equal(loud.mic(), false, 'nothing takes her own sound out any more: the microphone is shut while she talks');
});

test('her ear is shut: his voice makes her neither quieter nor silent, no sound of his is asked about or kept, and she says all of it', async () => {
  const w = await world();
  w.answer(); w.live(600);
  w.m.mute(true);
  assert.equal(w.mic(), false);
  w.live(900, LOUD);
  assert.deepEqual([w.volume(), w.sounding(), w.peeks().length, w.m.holds()], [1, true, 0, 0]);
  untouched(w);
  assert.equal(w.sent('start').length, 1, 'no turn of his begins');
  w.m.mute(false);
  assert.equal(w.sent('start').length, 2);
});

test('her ear is shut in the middle of a sound of his: she plays on from there, at her full voice', async () => {
  const w = await world();
  w.answer(); w.live(1300);
  w.live(200, LOUD);
  assert.equal(w.volume(), 0.3);
  w.m.mute(true);
  assert.deepEqual([w.volume(), w.sounding(), w.mic()], [1, true, false]);
  w.live(300, LOUD);
  untouched(w);
});

test('her ear is shut while he has the floor: what he had said by then is his turn and she answers it, and after that nothing of his begins; the same when the line drops in between', async () => {
  for (const drops of [false, true]) {
    const w = await world();
    w.answer(); w.live(1200);
    const [a] = w.live(560, LOUD); w.say('words'); const [, b] = w.live(40, LOUD), held = w.m.holds();
    if (drops) w.last().onclose?.();
    w.m.mute(true);
    assert.deepEqual([w.m.holds(), w.mic()], [held, false], 'his words went away with the ear');
    w.live(600, LOUD);
    if (drops) w.up(); else { w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); }
    w.her({ type: 'state', state: 'listening' });
    const got = w.turnFrames();
    assert.deepEqual(got.slice(-(b - a + 1)), range(a, b), 'his sentence is not whole, or something after the ear was shut is in it');
    assert.deepEqual([w.last().log.at(-1), w.mic(), w.views.at(-1)!.note], ['end', false, '']);
    const n = w.sent('start').length;
    w.answer(); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); w.live(9000, LOUD);
    assert.deepEqual([w.sent('start').length, w.m.isMuted(), w.m.isVoiceOpen(), w.sounding()], [n, true, true, false], 'a turn of his began with her ear shut');
    w.m.close();
  }
});

test('he takes the pen while he has the floor: his sentence is his turn, whole, and her answer to it stands in letters: none of it sounds, and home hears that it reached him; folded, the line gives her ear back and her next answer sounds; the same when the line drops in between', async () => {
  for (const drops of [false, true]) {
    const w = await world();
    w.answer(); w.live(1200);
    const [a] = w.live(560, LOUD); w.say('words'); const [, b] = w.live(40, LOUD);
    if (drops) w.last().onclose?.();
    w.m.writing(true); w.live(600, LOUD);
    if (drops) w.up(); else { w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); }
    w.her({ type: 'state', state: 'listening' });
    assert.deepEqual([w.turnFrames().slice(-(b - a + 1)), w.last().log.at(-1), w.mic()], [range(a, b), 'end', false]);
    const before = w.heard.length;
    w.answer(); w.live(3500, LOUD);
    assert.deepEqual([w.sounding(), w.heard.length, w.views.at(-1)!.her.length > 0], [false, before, true], 'something of it sounded, or it does not stand there');
    w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' });
    assert.deepEqual(w.last().sent.filter((j) => j.type === 'played').map((j) => (j as { id: number }).id).slice(-2), [1, 2]);
    w.m.writing(false); w.her({ type: 'state', state: 'listening' }); w.live(400, LOUD);
    w.answer(); w.live(500);
    assert.equal(w.sounding(), true, 'the letters were for that one turn');
    w.m.close();
  }
});

test('her ear is shut after his turn was asked for and before she listens: a word he had begun by then is in it, and it ends there', async () => {
  const w = await world();
  w.answer(); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); w.live(3000);
  assert.equal(w.sent('start').length, 2, 'his turn is asked for');
  const [a, b] = w.live(240, LOUD);
  w.m.mute(true); w.live(300, LOUD);
  w.her({ type: 'state', state: 'listening' });
  assert.deepEqual(w.turnFrames().slice(-(b - a + 1)), range(a, b));
  assert.deepEqual([w.last().log.at(-1), w.mic(), w.views.at(-1)!.note], ['end', false, '']);
  const v = await world();
  v.answer(); v.her({ type: 'done' }); v.her({ type: 'state', state: 'idle' }); v.live(3000);
  v.m.mute(true); v.live(300, LOUD); v.her({ type: 'state', state: 'listening' });
  assert.deepEqual([v.turnFrames(), v.last().log.at(-1)], [[], 'end'], 'nothing said before, nothing sent');
});

test('her ear is shut in the middle of his words, before anybody knows what they are: N14, until she hears him again; a cough before it, or quiet, is nothing', async () => {
  const note = (w: World) => w.views.at(-1)!.note;
  const w = await world();
  w.think(); w.live(300); w.live(300, LOUD);
  w.m.mute(true);
  assert.deepEqual([w.m.holds(), note(w)], [0, N14]);
  w.her({ type: 'sentence', id: 1, text: 'Two pots.', filler: false }); w.her({ type: 'state', state: 'speaking' }); w.piece(1, 1); w.her({ type: 'done' }); w.her({ type: 'state', state: 'idle' }); w.live(400);
  w.m.mute(false); w.her({ type: 'state', state: 'listening' });
  assert.equal(note(w), N14, 'he can say it now');
  w.live(400, LOUD); w.her({ type: 'heard', text: 'and the glaze' });
  assert.equal(note(w), '');
  const v = await world();
  v.answer(); v.live(1200); v.live(80, LOUD); v.live(600);
  v.m.mute(true);
  assert.equal(note(v), '');
});

test('the line drops in the middle of his words, before she was silent for them: N7 while it is down, then N14 until she hears him again; not for a sound that is no word, and not when his words are kept', async () => {
  const note = (w: World) => w.views.at(-1)!.note, back = (w: World) => { w.live(600); w.up(); w.live(60); w.her({ type: 'state', state: 'listening' }); };
  const w = await world();
  w.answer(); w.live(1200); w.live(300, LOUD);
  w.last().onclose?.();
  assert.equal(note(w), N7);
  back(w);
  assert.equal(note(w), N14);
  w.live(400, LOUD); w.her({ type: 'heard', text: 'and the glaze' });
  assert.equal(note(w), '');
  const short = await world();
  short.answer(); short.live(1200); short.live(240, LOUD); short.live(240); short.last().onclose?.(); back(short);
  assert.equal(note(short), N14, 'a short word that had just ended, and her ear had not said yet what it was');
  const click = await world();                                // where he has said nothing she talks on, to the end of what is here
  click.answer(); click.live(1200); click.live(60, LOUD); click.last().onclose?.(); assert.equal(click.sounding(), true); click.live(3000); back(click);
  assert.deepEqual([note(click), click.played.length], ['', whole.length]);
  const noise = await world();
  noise.answer(); noise.live(1200); noise.live(600, LOUD); noise.say('none'); noise.live(600, LOUD); noise.say('none'); noise.live(100, LOUD); noise.last().onclose?.(); noise.live(3000); back(noise);
  assert.equal(note(noise), '', 'a noise that goes on: her ear has said twice that no word is in it');
  const kept = await world();
  kept.answer(); kept.live(1200); kept.live(560, LOUD); kept.last().onclose?.(); back(kept);
  assert.equal(note(kept), '');
  const ended = await world();
  ended.answer(); ended.live(1200); ended.live(300, LOUD); ended.last().onclose?.(); back(ended); ended.m.end();
  await ended.m.talk(); ended.her({ type: 'done' }); ended.her({ type: 'state', state: 'listening' });
  assert.equal(note(ended), '', 'a new talk begins with nothing missed');
});
