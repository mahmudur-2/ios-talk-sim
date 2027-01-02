// The talk machine (talk.ts): the rules T1 to T15 of slice 1, each test named by its number. On a scripted fake line (her lines
// one by one), a fake sound (the sound port: it gives his frames whether the microphone gate is on or not, so the tests see what
// the talk lets out), a fake press from outside, and a fake clock given from outside (nothing waits unless a test moves it).
// Made-up data only.
//   node --test src/shell/talk.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Outside } from '../outside/port.ts';
import type { Opened, Sound, SoundEvent } from '../sound/port.ts';
import { shareSound } from '../sound/share.ts';
import { H1, S1 as STUB_S1, makeStub } from '../talk/door-stub.ts';
import type { TurnCount } from '../talk/door-stub.ts';
import type { ToHer } from '../talk/lines.ts';
import { FIRST_WAIT_MS } from '../talk/talk-line.ts';
import type { Clock, Connect, LineSocket, Piece } from '../talk/talk-line.ts';
import { makeTalkGate } from './boot.ts';
import { ANEW_MS, FAILS, FIRST_VIEW, MIND_MS, N1, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, N2, N3, N4, N5, N6, N7, N8, N9, PRESS_MS, makeTalk, oldSound } from './talk.ts';
import type { View } from './talk.ts';

const DOOR = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };
const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const S1 = 'Two pots are left.', S2 = 'The glaze is dry.';
const flush = () => new Promise((r) => setImmediate(r));

// the fake clock: the waits run only when the test moves it, in the order of their times
function fakeClock() {
  let now = 0;
  const waits: { at: number; f: () => void; on: boolean }[] = [];
  const clock: Clock = (ms, f) => { const w = { at: now + ms, f, on: true }; waits.push(w); return () => { w.on = false; }; };
  const next = (end: number) => waits.filter((w) => w.on && w.at <= end).sort((a, b) => a.at - b.at)[0];
  const tick = (ms: number) => {
    const end = now + ms;
    for (let w = next(end); w; w = next(end)) { now = w.at; w.on = false; w.f(); }
    now = end;
  };
  return { clock, tick };
}

// the fake sound: what the talk asked of it (did), the pieces it was given (plays), and its events on demand
function fakeSound() {
  const did: string[] = [], plays: Piece[] = [];
  let on: ((e: SoundEvent) => void) | null = null, opened: Opened = { ok: true, out: 'speaker' }, gate: Promise<Opened> | null = null;
  const sound: Sound = {
    open: () => { did.push('open'); return gate ?? Promise.resolve(opened); },
    close: () => { did.push('close'); },
    mic: (x) => { did.push(x ? 'mic on' : 'mic off'); },
    play: (p) => { plays.push(p); },
    halt: () => { did.push('halt'); },
    listen: (f) => { on = f; return () => { on = null; }; },
  };
  return { sound, did, plays, emit: (e: SoundEvent) => on?.(e), opens: (r: Opened) => { opened = r; }, hold: (g: Promise<Opened> | null) => { gate = g; } };
}

type Sock = LineSocket & { sent: ToHer[]; bins: ArrayBuffer[]; closed: boolean; up: boolean; locked: boolean };
function rig(o: { pressed?: boolean; front?: boolean; restore?: (text: string) => void; down?: boolean; thread?: (texts: string[]) => void; now?: () => number } = {}) {
  const { clock, tick } = fakeClock(), snd = fakeSound(), sockets: Sock[] = [], views: View[] = [];
  const connect: Connect = (_url, _protocols, headers) => {
    const s: Sock = { binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null, sent: [], bins: [], closed: false, up: false, locked: headers['ae-locked'] === '1',
      send(d: string | ArrayBuffer) { if (typeof d === 'string') s.sent.push(JSON.parse(d)); else s.bins.push(d); },
      close() { s.closed = true; s.onclose?.(); } };
    sockets.push(s);
    return s;
  };
  let pressed = o.pressed ?? false, press: Parameters<Outside['listen']>[0] | null = null;
  const outside: Outside = { take: () => { const p = pressed; pressed = false; return p; }, listen: (f) => { press = f; return () => { press = null; }; } };
  const m = makeTalk({ door: DOOR, name: 'Mira', connect, sound: snd.sound, outside, show: (v) => views.push(v), clock, now: o.now, front: o.front, onRestoreText: o.restore, onThread: (th) => o.thread?.(th.items.map((i) => i.text)) });
  const last = () => { const s = sockets.at(-1); assert.ok(s, 'no line'); return s; };
  const up = () => { last().up = true; last().onopen?.(); };
  if (!o.down) up();
  const her = (j: object) => last().onmessage?.({ data: JSON.stringify(j) });
  const piece = (id: number, seq = 1) => {
    her({ type: 'audio', id, seq, sampleRate: 24_000 }); last().onmessage?.({ data: new ArrayBuffer(480) });
    const p = snd.plays.at(-1);
    assert.ok(p && p.id === id && p.seq === seq, 'the piece did not go to the player');
    return p;
  };
  const view = () => { const v = views.at(-1); assert.ok(v, 'nothing shown'); return v; };
  const sent = () => sockets.flatMap((s) => s.sent);
  return {
    m, snd, sockets, views, tick, last, up, her, piece, view, sent,
    starts: () => sent().filter((j) => j.type === 'start').length,
    played: () => sent().flatMap((j) => (j.type === 'played' ? [j.id] : [])),
    bins: () => sockets.reduce((n, s) => n + s.bins.length, 0),
    frames: (n: number) => { for (let i = 0; i < n; i++) snd.emit({ type: 'frame', pcm: new ArrayBuffer(640) }); },
    ended: (p: Piece) => snd.emit({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq }),
    listen: () => her({ type: 'state', state: 'listening' }),
    press: (...by: Parameters<typeof press & {}>) => { assert.ok(press, 'no listener for a press'); press(...by); },
    drop: () => { const s = last(); s.closed = true; s.onerror?.(); s.onclose?.(); },
  };
}
type Rig = ReturnType<typeof rig>;
// a talk that is open, and she listens
async function begin(r: Rig) { await r.m.talk(); r.listen(); }
// his typed line, then her answer: heard, thinking, her sentences, speaking, one piece of sound each
function answer(r: Rig, ...texts: string[]) {
  r.m.send('how is the kiln');
  r.her({ type: 'heard', text: 'how is the kiln' });
  r.her({ type: 'state', state: 'thinking' });
  return texts.map((text, i) => {
    r.her({ type: 'sentence', id: i + 1, text, filler: false });
    if (i === 0) r.her({ type: 'state', state: 'speaking' });
    return r.piece(i + 1);
  });
}

test('T1 Talk with no talk open: the sound opens, then the start goes out: mode, the zone, out from the sound, rate 16000', async () => {
  const r = rig();
  await r.m.talk();
  assert.deepEqual(r.snd.did, ['open', 'mic on'], 'the microphone with it: what he says before she listens is kept (T2)');   // before: only with her listening
  assert.deepEqual(r.sent(), [{ type: 'start', mode: 'here', timeZone: ZONE, out: 'speaker', rate: 16_000 }]);
});

test('T1 the start waits for the line: Talk before it is open; the start goes out when it opens', async () => {
  const r = rig();
  r.drop();
  await r.m.talk();
  assert.deepEqual([r.snd.did, r.starts()], [['open'], 0]);
  r.tick(FIRST_WAIT_MS);
  r.up();
  assert.equal(r.starts(), 1);
});

test('T1 the sound does not open: N9 (the microphone) or N10 (the sound); no start, no talk; Talk then tries again', async () => {
  const r = rig();
  r.snd.opens({ ok: false, why: 'microphone', detail: 'made-up' });
  await r.m.talk();
  assert.deepEqual([r.view().note, r.view().state, r.starts()], [N9, 'idle', 0]);
  r.snd.opens({ ok: false, why: 'sound', detail: 'made-up' });
  await r.m.talk();
  assert.deepEqual([r.view().note, r.starts()], [N10, 0]);
  r.snd.opens({ ok: true, out: 'earbuds' });
  await r.m.talk();
  assert.deepEqual([r.view().note, r.sent()], ['', [{ type: 'start', mode: 'here', timeZone: ZONE, out: 'earbuds', rate: 16_000 }]]);
});

test('T2 nothing of his sound leaves outside his turn: frames only from her listening on (640 bytes each), first what he said between his touch and that; 0 while she thinks or speaks, after his end, after End, after a close; the microphone gate follows', async () => {
  const r = rig();
  await r.m.talk();
  r.frames(3);                                             // before her listening: kept, and the glass says that she listens
  assert.deepEqual([r.bins(), r.view().state], [0, 'listening']);
  r.listen();
  assert.equal(r.bins(), 3);
  r.frames(2);
  assert.deepEqual([r.bins(), r.last().bins.every((b) => b.byteLength === 640)], [5, true]);
  r.m.talk();                                              // his end (T3)
  r.frames(3);
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.frames(3);
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.frames(3);
  assert.equal(r.bins(), 5, 'none while she thinks or speaks, none after his end');
  r.her({ type: 'done' });
  r.ended(p);                                              // the next start (T6)
  r.listen();
  r.frames(2);
  r.m.end();
  r.frames(3);
  assert.equal(r.bins(), 7, 'none after End');
  r.her({ type: 'done' });                                 // her done of the stopped turn
  await begin(r);
  r.frames(1);
  r.drop();
  r.frames(3);
  assert.equal(r.bins(), 8, 'none after a close');
  assert.deepEqual(r.snd.did, ['open', 'mic on', 'mic off', 'mic on', 'close', 'open', 'mic on', 'mic off']);
});

test('T2 his first words of a talk, said before she listens: kept in their order, at most four seconds, gone with the talk or with a turn that she did not take; with a line of his that waits, or an ear that is shut, none is kept; a touch is his end of it', async () => {
  const say = (r: Rig, ...ns: number[]) => { for (const n of ns) r.snd.emit({ type: 'frame', pcm: new Uint8Array(640).fill(n).buffer }); }, went = (r: Rig) => r.sockets.flatMap((s) => s.bins.map((b) => new Uint8Array(b)[0]));
  const r = rig(); await r.m.talk(); say(r, 1, 2, 3); r.listen(); say(r, 4); assert.deepEqual(went(r), [1, 2, 3, 4]);
  const long = rig(); await long.m.talk(); for (let i = 0; i < 250; i++) say(long, i); long.listen(); assert.deepEqual([went(long).length, went(long)[0]], [200, 50]);
  const ends = rig(); await ends.m.talk(); say(ends, 1, 2); ends.m.end(); ends.her({ type: 'done' }); await begin(ends); assert.deepEqual(went(ends), []);
  const busy = rig(); await busy.m.talk(); say(busy, 1, 2); busy.her({ type: 'error', code: 'busy', message: 'made-up' }); busy.tick(500); say(busy, 3); busy.listen(); assert.deepEqual(went(busy), [3]);
  const shut = rig(); await shut.m.talk(); say(shut, 1); shut.m.mute(true); say(shut, 2); shut.listen(); assert.deepEqual([went(shut), shut.sent().at(-1)?.type], [[1], 'end'], 'what he had said by then is his turn');
  const done = rig(); await done.m.talk(); assert.equal(done.view().state, 'listening', 'the glass says it from his touch on'); say(done, 1, 2); done.m.talk(); say(done, 3);
  assert.deepEqual([done.view().state, done.snd.did.at(-1), done.sent().length], ['listening', 'mic off', 1]); done.listen(); assert.deepEqual([went(done), done.sent().slice(1)], [[1, 2], [{ type: 'end' }]], 'done before she listened: his words, then his end');
  const writes = rig(); await writes.m.talk(); say(writes, 1); writes.m.send('the glaze'); writes.listen(); assert.deepEqual([went(writes), writes.sent().filter((j) => j.type === 'heard').length], [[], 1]);
});

test('T3 Talk while she listens: end goes out once and his frames stop; Talk does nothing more until she thinks', async () => {
  const r = rig();
  await begin(r);
  r.frames(2);
  r.m.talk();
  r.m.talk();
  r.frames(2);
  assert.deepEqual([r.sent().filter((j) => j.type === 'end').length, r.sent().at(-1), r.bins(), r.view().state], [1, { type: 'end' }, 2, 'listening']);
});

// before: "no Send outside her listening during a talk", and a line sent before she listened was refused with "She is still answering". She did not answer
// then, so that was not true; and with her ear shut she never listens, so no line of his went out at all. It waits for her listening now, which the tests
// after this one hold. While she thinks or speaks it is refused as before
test('T4 Send while she listens: his typed line goes out as the final of the ear "keyboard" and the frames stop; no Send while she thinks or speaks', async () => {
  const r = rig();
  await r.m.talk();
  r.listen();
  r.frames(1);
  assert.equal(r.m.send('is the glaze dry'), true);
  r.frames(2);
  assert.deepEqual([r.sent().at(-1), r.bins()], [{ type: 'heard', text: 'is the glaze dry', final: true, ear: 'keyboard' }, 1]);
  assert.deepEqual([r.m.send('and the kiln'), r.view().note], [false, N2], 'one final a turn');
  r.her({ type: 'heard', text: 'is the glaze dry' }); r.her({ type: 'state', state: 'thinking' });
  const again = () => { const ok = r.m.send('and the kiln'); r.tick(ANEW_MS); return [ok, r.view().note]; };     // the same note is said anew
  assert.deepEqual(again(), [false, N2]);
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.her({ type: 'done', made: 1, sent: 1, played: 0 }); r.her({ type: 'state', state: 'idle' });
  assert.deepEqual(again(), [false, N2], 'her last word still plays');
  r.ended(p);
  assert.equal(r.sent().filter((j) => j.type === 'heard').length, 1);
});

const finals = (r: Rig) => r.sent().flatMap((j) => (j.type === 'heard' && j.final ? [j.text] : [])), ons = (r: Rig) => r.snd.did.filter((x) => x === 'mic on').length;
// a talk that is open, with her ear shut and no turn in it
async function deaf(r: Rig) { await begin(r); r.m.mute(true); r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' }); }

test('he writes with her ear shut: one more turn of the talk, answered aloud; the microphone never opens, her ear stays shut, and the talk goes on', async () => {
  const r = rig();
  await deaf(r);
  const before = ons(r);
  assert.equal(r.m.send('how is the kiln'), true);
  assert.deepEqual([r.starts(), r.sent().at(-1)], [2, { type: 'start', mode: 'here', timeZone: ZONE, out: 'speaker', rate: 16_000 }], 'a turn of the talk, with her voice');
  r.frames(3); r.listen(); r.frames(3);
  assert.deepEqual([r.sent().at(-1), r.view().note], [{ type: 'heard', text: 'how is the kiln', final: true, ear: 'keyboard' }, '']);
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.her({ type: 'done', made: 1, sent: 1, played: 0 }); r.her({ type: 'state', state: 'idle' });
  r.ended(p);
  r.frames(3); r.tick(299_900);
  assert.deepEqual([r.view().her, r.played(), r.m.isVoiceOpen(), r.m.isMuted(), r.starts(), r.bins(), ons(r)], [[S1], [1], true, true, 2, 0, before]);
  r.tick(100);
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note], [false, N12], 'five quiet minutes, from the end of her voice');
});

test('he writes before she listens: the line waits, goes out once as she does, and nothing of his sound goes with it', async () => {
  const r = rig();
  await r.m.talk();
  assert.equal(r.m.send('is the glaze dry'), true);
  assert.deepEqual([r.m.send('and the kiln'), finals(r)], [false, []], 'one line waits, not two');
  r.frames(2); r.listen(); r.frames(2);
  assert.deepEqual([finals(r), r.starts(), r.bins()], [['is the glaze dry'], 1, 0]);
});

// before: between his Send and her "heard" his words were in neither place, for a moment on a good line and for up to 30 s on one that had dropped
test('his written line is on the screen from the moment it is taken until she answers, or it is back in his field: in no picture is it gone from both', async () => {
  const LINE = 'how is\n the kiln ', SAID = 'how is the kiln', back: string[] = [], his = (r: Rig, from: number) => [...new Set(r.views.slice(from).map((v) => v.his))];
  const answers = (r: Rig) => { r.listen(); r.her({ type: 'heard', text: SAID }); r.her({ type: 'state', state: 'thinking' }); r.her({ type: 'sentence', id: 1, text: S1, filler: false }); };
  const roads: Record<string, [begins: (r: Rig) => unknown, between: (r: Rig) => void]> = {
    'at rest': [() => {}, () => {}],
    'at rest, on a line that drops': [() => {}, (r) => { r.drop(); r.tick(FIRST_WAIT_MS); r.up(); }],
    'at rest, on a busy line': [() => {}, (r) => { r.her({ type: 'error', code: 'busy' }); r.tick(FIRST_WAIT_MS); }],
    'in a talk, before she listens': [(r) => r.m.talk(), () => {}],
    'in a talk, with her ear shut': [deaf, () => {}],
    'in a talk, with her ear shut, on a line that drops': [deaf, (r) => { r.drop(); r.tick(FIRST_WAIT_MS); r.up(); }],
  };
  for (const [road, [begins, between]] of Object.entries(roads)) {
    const r = rig({ restore: (x) => back.push(x) });
    await begins(r);
    const from = r.views.length;
    assert.equal(r.m.send(LINE), true, road);
    assert.deepEqual([r.view().his, r.view().her], [SAID, []], `${road}: it stands there at once, as she will say it back`);
    between(r); answers(r);
    assert.deepEqual([his(r, from), r.view().her, back], [[SAID], [S1], []], road);
  }
  const now = rig(); await begin(now);
  const from = now.views.length;
  now.m.send(LINE);
  assert.deepEqual(his(now, from), [SAID], 'in a talk, while she listens');

  // given back: gone from the screen in the same moment, so that it does not stand in two places
  const ends: [what: string, begins: (r: Rig) => unknown, end: (r: Rig) => void][] = [
    ['no line for 30 s', () => {}, (r) => { r.drop(); r.tick(30_000); }], ['no line for 30 s, in a talk', deaf, (r) => { r.drop(); r.tick(30_000); }],
    ['it had gone out, and no word of hers came', () => {}, (r) => { r.listen(); r.drop(); }], ['End', () => {}, (r) => r.m.end()], ['End, in a talk', deaf, (r) => r.m.end()],
  ];
  for (const [what, begins, end] of ends) {
    back.length = 0;
    const r = rig({ restore: (x) => { back.push(x); } });
    await begins(r); r.m.send(LINE); end(r);
    assert.deepEqual([r.view().his, back], ['', [LINE]], `${what}: it is his again, as he wrote it`);
  }
});

test('a written line that waits in a talk is never lost and never sent twice: a busy line and a line that drops keep it, and a talk that closes gives it back', async () => {
  const back: string[] = [], waits = async () => { const r = rig({ restore: (x) => back.push(x) }); await deaf(r); assert.equal(r.m.send('how is the kiln'), true); return r; };
  const busy = await waits();
  busy.her({ type: 'error', code: 'busy' });
  assert.equal(busy.view().note, N2);
  busy.tick(FIRST_WAIT_MS); busy.listen();
  assert.deepEqual([finals(busy), busy.m.isMuted(), busy.view().note], [['how is the kiln'], true, '']);

  const drop = await waits();
  drop.drop();
  assert.equal(drop.view().note, N7);
  drop.tick(FIRST_WAIT_MS); drop.up(); drop.listen();
  assert.deepEqual([finals(drop), drop.m.isMuted(), back], [['how is the kiln'], true, []]);
  drop.drop();
  assert.deepEqual(back, ['how is the kiln'], 'it had gone out, and no word of hers came');

  const down = await waits();
  down.drop(); down.tick(30_000);
  assert.deepEqual([down.m.isVoiceOpen(), down.view().note, back.length], [false, N19, 2], 'no line for 30 s: the talk closes, and the note asks him to send it again');

  const end = await waits();
  end.m.end();
  assert.deepEqual([end.m.isVoiceOpen(), end.view().note, back.length], [false, '', 3]);
  end.her({ type: 'done' }); end.her({ type: 'state', state: 'idle' });

  const shut = rig();
  await deaf(shut); shut.drop();
  assert.deepEqual([shut.m.send('how is the kiln'), shut.view().note], [false, N16], 'the line is down: his words stay before him, in the field');

  const call = await waits();
  call.snd.emit({ type: 'taken' });
  assert.deepEqual([call.view().note, back.length], [N8, 4]);
  call.her({ type: 'done' }); call.her({ type: 'state', state: 'idle' });
  for (const r of [down, end, call]) assert.deepEqual([finals(r), r.starts()], [[], 2], 'nothing of it goes out after that');
  assert.deepEqual(new Set(back), new Set(['how is the kiln']));
});

// before: her "I heard nothing" had been on its way as he sent it. His field was empty, the line left the glass, and she never had it
test('a written line that crosses the end of her listening goes out on the next one, once more and no oftener; where the talk closes, it is his again', async () => {
  const back: string[] = [], crosses = (r: Rig, code = 'empty') => { r.her({ type: 'error', code }); r.her({ type: 'state', state: 'idle' }); };
  const r = rig({ restore: (x) => back.push(x) }); await begin(r);             // (from the glass none crosses it any more: the pen has shut her ear before he can send)
  r.m.send('how is the kiln'); crosses(r);
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.view().his], [true, '', 'how is the kiln']);
  r.listen();
  assert.deepEqual([finals(r), r.view().his, back], [['how is the kiln', 'how is the kiln'], 'how is the kiln', []]);
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'done' }); r.listen();
  // a line that she reads as nothing goes round no longer than that
  r.m.send('...'); crosses(r); r.listen(); crosses(r);
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.view().his, back.splice(0), finals(r).length], [false, N12, '', ['...'], 4]);
  const room = rig({ restore: (x) => back.push(x) }); await begin(room);       // she had just taken the sound of his room for his words
  room.m.send('how is\n the kiln'); room.her({ type: 'heard', text: 'and now the weather' }); room.her({ type: 'state', state: 'thinking' });
  assert.deepEqual([room.view().his, room.view().note, back.splice(0)], ['and now the weather', N2, ['how is\n the kiln']]);
  const ears = rig({ restore: (x) => back.push(x) }); await begin(ears);
  ears.m.send('and the glaze'); crosses(ears, 'ears');                       // her ears failed: the talk goes on, and his line with it
  assert.deepEqual([ears.m.isVoiceOpen(), ears.view().note, ears.view().his, back], [true, N3, 'and the glaze', []]);
  const full = rig({ restore: (x) => back.push(x) }); await begin(full);
  full.m.send('and the glaze'); crosses(full, 'plan_limit');
  assert.deepEqual([full.m.isVoiceOpen(), full.view().note, full.view().his, back], [false, N5, '', ['and the glaze']]);
});

// before: she heard on while he wrote, over a line that has no End; his silence closed nothing for five minutes then, and ten seconds after he had folded the line it did
test('the pen shuts her ear, and his line is for one turn: with no word said before it the talk waits, nothing of his goes out while the line is open, his line is the next turn, and with the line gone she hears him again', async () => {
  const r = rig(), rests = () => { r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' }); };
  await begin(r); r.frames(2);
  r.m.writing(true);
  assert.deepEqual([r.sent().at(-1), r.view().state, r.m.isMuted(), r.snd.did.at(-1)], [{ type: 'end' }, 'listening', true, 'mic off'], 'what he has said by then is his turn');
  r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' }); r.frames(3); r.tick(60_000);
  assert.deepEqual([r.bins(), r.starts(), r.view().note, r.m.isVoiceOpen()], [2, 1, '', true]);
  assert.equal(r.m.send('how is the kiln'), true); r.m.writing(false);        // as the glass does it: the line goes with his words
  r.frames(2); r.listen(); r.frames(2);
  assert.deepEqual([finals(r), r.starts(), r.bins(), r.m.isMuted()], [['how is the kiln'], 2, 2, false], 'and nothing of his sound with them');
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.m.writing(true);                                                          // over her voice: she says it to its end, and a line that he sends meanwhile stays his
  assert.deepEqual([r.view().state, r.m.send('and the glaze'), r.view().note, r.snd.did.includes('halt')], ['speaking', false, N2, false]);
  rests(); r.ended(p); r.tick(1_000);
  assert.deepEqual([r.starts(), r.m.isMuted()], [2, true]);
  r.m.writing(false);
  assert.deepEqual([r.starts(), r.m.isMuted()], [3, false], 'folded without a word: she listens');
  r.listen(); r.frames(3);
  assert.equal(r.bins(), 5);
});

test('the pen gives her ear back as it was: shut by his own hand it stays shut, a press opens it at once, five quiet minutes end the talk, and nothing of it is left for the next one', async () => {
  const own = rig(); await deaf(own);
  own.m.writing(true); own.m.writing(false);
  assert.deepEqual([own.m.isMuted(), own.starts()], [true, 1]);

  const early = rig(); await early.m.talk();                                  // before she listens
  early.m.writing(true); early.listen(); assert.deepEqual(early.sent().at(-1), { type: 'end' });
  early.her({ type: 'error', code: 'empty' }); early.press();                                 // the Action button while he writes
  assert.deepEqual([early.m.isMuted(), early.starts()], [false, 2]);
  early.listen(); early.m.writing(false); early.frames(1);
  assert.deepEqual([early.starts(), early.bins()], [2, 1], 'and the line that goes then changes nothing');

  const opens = rig(); let open: (o: Opened) => void = () => {};              // while the sound still opens
  opens.snd.hold(new Promise((ok) => { open = ok; }));
  const talk = opens.m.talk(); opens.m.writing(true); open({ ok: true, out: 'speaker' }); await talk;
  assert.deepEqual([opens.m.isMuted(), opens.starts()], [true, 0]);
  opens.m.writing(false); assert.equal(opens.starts(), 1);

  const long = rig(); await begin(long); long.m.writing(true); long.her({ type: 'error', code: 'empty' }); long.her({ type: 'state', state: 'idle' });
  long.tick(299_999); assert.equal(long.m.isVoiceOpen(), true);
  long.tick(1); assert.deepEqual([long.m.isVoiceOpen(), long.view().note, long.m.isMuted()], [false, N12, false]);
  long.m.writing(false); await begin(long);
  assert.deepEqual([long.m.isMuted(), long.view().state], [false, 'listening']);
  const none = rig(); none.m.writing(true); await begin(none);                // the line stood there before the talk: the glass folds it, and no ear is shut for it
  assert.deepEqual([none.m.isMuted(), none.view().state], [false, 'listening']);
});

test('what he had said when he took the pen is his turn: her answer to it stands in letters, not one piece of it sounds, and home hears that it reached him; his line comes next, and her answer to that sounds', async () => {
  const r = rig(), sound = (id: number) => { r.her({ type: 'audio', id, seq: 1, sampleRate: 24_000 }); r.last().onmessage?.({ data: new ArrayBuffer(480) }); };
  await begin(r); r.frames(40);
  r.m.writing(true);
  r.her({ type: 'heard', text: 'write to sam at' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: 'Which address?', filler: false }); r.her({ type: 'state', state: 'speaking' }); sound(1);
  assert.deepEqual([r.view().his, r.view().her, r.snd.plays.length, r.snd.did.at(-1)], ['write to sam at', ['Which address?'], 0, 'mic off']);
  r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' });
  assert.deepEqual([r.played(), r.starts(), r.m.isMuted(), r.m.isVoiceOpen(), r.view().note], [[1], 1, true, true, '']);
  assert.equal(r.m.send('twelve elm street'), true); r.m.writing(false); r.listen();
  assert.deepEqual([finals(r), r.starts()], [['twelve elm street'], 2]);
  r.her({ type: 'heard', text: 'twelve elm street' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: 'It is on its way.', filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1); assert.equal(r.snd.plays.length, 1, 'his line is gone: she speaks again');
  r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' }); r.ended(p);
  assert.deepEqual([r.starts(), r.m.isMuted()], [3, false]);
});

test('he sends his line while she still writes about the first half: that answer ends, his line is not refused and is the next turn, aloud again; the pen before he said a word ends nothing and says nothing', async () => {
  const r = rig(); await begin(r); r.frames(40); r.m.writing(true);
  r.her({ type: 'heard', text: 'write to sam at' }); r.her({ type: 'state', state: 'thinking' });
  assert.equal(r.m.send('twelve elm street'), true); r.m.writing(false);
  assert.deepEqual([r.sent().at(-1), r.starts(), r.view().note], [{ type: 'stop', played: 0 }, 1, '']);
  r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' });
  assert.equal(r.starts(), 2); r.listen();
  assert.deepEqual(finals(r), ['twelve elm street']);
  r.her({ type: 'heard', text: 'twelve elm street' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: 'It is on its way.', filler: false }); r.her({ type: 'state', state: 'speaking' });
  r.piece(1); assert.equal(r.snd.plays.length, 1);

  // he folds the line without a word: before she has begun she answers aloud, for he talks again; in the middle of her letters the rest of them stays in letters
  for (const begun of [false, true]) {
    const x = rig(), sound = (id: number) => { x.her({ type: 'audio', id, seq: 1, sampleRate: 24_000 }); x.last().onmessage?.({ data: new ArrayBuffer(480) }); };
    await begin(x); x.frames(40); x.m.writing(true);
    x.her({ type: 'heard', text: 'is the kiln on' }); x.her({ type: 'state', state: 'thinking' });
    x.her({ type: 'sentence', id: 1, text: 'Yes.', filler: false }); x.her({ type: 'state', state: 'speaking' });
    if (begun) sound(1);
    x.m.writing(false);
    if (!begun) sound(1);
    x.her({ type: 'sentence', id: 2, text: 'Since noon.', filler: false }); sound(2);
    assert.deepEqual([x.snd.plays.length, x.m.isMuted()], [begun ? 0 : 2, false], begun ? 'half an answer aloud' : 'he waits for a voice that does not come');
  }

  // the letters are for that one turn: whatever ends it, what he says next is answered aloud
  for (const by of ['a press', 'the line drops'] as const) {
    const x = rig(); await begin(x); x.frames(40); x.m.writing(true);
    x.her({ type: 'heard', text: 'write to sam at' }); x.her({ type: 'state', state: 'thinking' });
    if (by === 'a press') { x.press(); x.her({ type: 'done' }); x.her({ type: 'state', state: 'idle' }); }
    else { x.drop(); x.tick(1_000); x.up(); x.m.writing(false); }
    x.m.writing(false); x.listen(); x.frames(40);
    x.her({ type: 'heard', text: 'never mind' }); x.her({ type: 'state', state: 'thinking' });
    x.her({ type: 'sentence', id: 1, text: 'All right.', filler: false }); x.her({ type: 'state', state: 'speaking' });
    x.piece(1); assert.deepEqual([x.snd.plays.length, x.m.isMuted()], [1, false], by);
  }

  const none = rig(); await begin(none); none.m.writing(true);
  none.her({ type: 'error', code: 'empty' }); none.her({ type: 'state', state: 'idle' });
  assert.deepEqual([none.m.isVoiceOpen(), none.view().note, none.starts(), none.m.isMuted()], [true, '', 1, true]);
  none.m.writing(false); assert.deepEqual([none.starts(), none.m.isMuted()], [2, false]);
});

// before: a touch on her light, or a press from outside, took the pen's hold off her ear and left the letters: what he said next was answered in silence
test('the letters are for the turn that his pen ended, and only while his line stands there: her light touched meanwhile, he talks again and so does she; the line taken again before she has begun, her answer stands in letters', async () => {
  const begins = (r: Rig) => {
    r.her({ type: 'heard', text: 'is the kiln on' }); r.her({ type: 'state', state: 'thinking' });
    r.her({ type: 'sentence', id: 1, text: 'Yes.', filler: false }); r.her({ type: 'state', state: 'speaking' });
    r.her({ type: 'audio', id: 1, seq: 1, sampleRate: 24_000 }); r.last().onmessage?.({ data: new ArrayBuffer(480) });
    return [r.snd.plays.length, r.m.isMuted()];
  };
  const early = rig(); await early.m.talk();                                  // his turn is asked for, and she does not listen yet
  early.m.writing(true); early.press(); early.m.writing(false); early.listen(); early.frames(40);
  assert.deepEqual([early.bins(), ...begins(early)], [40, 1, false], 'he spoke, and her answer is silent');

  const soon = rig(); await begin(soon); soon.frames(40);                     // his turn is over, and home has not said so yet
  soon.m.writing(true); soon.press(); soon.m.writing(false);
  assert.deepEqual([soon.sent().filter((j) => j.type === 'end').length, ...begins(soon)], [1, 1, false]);

  const again = rig(); await begin(again); again.frames(40);
  again.m.writing(true); again.m.writing(false); again.m.writing(true);
  assert.deepEqual([again.starts(), ...begins(again)], [1, 0, true], 'aloud over his open line');

  const own = rig(); await begin(own); own.frames(40);                        // he had ended his turn himself: what she thinks as he takes the pen goes on
  own.press(); own.m.writing(true);
  assert.deepEqual([own.sent().filter((j) => j.type === 'end').length, ...begins(own)], [1, 1, true], 'the pen has not ended this turn');
});

// before: the sound of a wait line counted as her beginning; he folded his line after it, and the answer he waited for came in letters
test('her wait line is no part of her answer: silent over his open line, and with the line folded after it, or in its middle, she answers aloud', async () => {
  for (const [folds, sounds] of [['before it', ['1/1', '1/2', '2/1']], ['in its middle', ['2/1']], ['after it', ['2/1']], ['never', []]] as const) {
    const r = rig(), sound = (id: number, seq: number) => { r.her({ type: 'audio', id, seq, sampleRate: 24_000 }); r.last().onmessage?.({ data: new ArrayBuffer(480) }); };
    const goes = (when: string) => { if (when === folds) r.m.writing(false); };
    await begin(r); r.frames(40); r.m.writing(true);
    r.her({ type: 'heard', text: 'look up the kiln' }); r.her({ type: 'state', state: 'thinking' }); goes('before it');
    r.her({ type: 'sentence', id: 1, text: 'Let me look.', filler: true }); r.her({ type: 'state', state: 'speaking' }); sound(1, 1); goes('in its middle'); sound(1, 2); goes('after it');
    r.her({ type: 'sentence', id: 2, text: 'It is a gas kiln.', filler: false }); sound(2, 1);
    assert.deepEqual([r.snd.plays.map((p) => `${p.id}/${p.seq}`), r.m.isMuted()], [sounds, folds === 'never'], `folded ${folds}`);
  }
});

test('T5 her sound: each piece goes to the player as it comes, in order; the cue plays, is no speaking and is never reported; played a sentence by the rule of stage A', async () => {
  const r = rig();
  await r.m.talk();
  const cue = r.piece(0);
  r.listen();
  assert.equal(r.view().state, 'listening');
  r.ended(cue);
  const [a1] = answer(r, S1);
  const a2 = r.piece(1, 2);
  r.her({ type: 'sentence', id: 2, text: S2, filler: false });
  const b = r.piece(2);
  assert.deepEqual(r.snd.plays.map((p) => [p.id, p.seq]), [[0, 1], [1, 1], [1, 2], [2, 1]]);
  assert.ok(r.snd.plays.every((p) => p.pcm instanceof ArrayBuffer), 'from memory, never a file (T15)');
  r.ended(a1);
  assert.deepEqual(r.played(), [], 'one piece of sentence 1 has not played');
  r.ended(a2);
  assert.deepEqual(r.played(), [1]);
  r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' });
  assert.deepEqual([r.view().state, r.played()], ['speaking', [1]], 'her sound still plays');
  r.ended(b);
  assert.deepEqual([r.played(), r.view().state], [[1, 2], 'idle']);
});

// before: its sentence was never reported, and her side waited a minute for the word
test('T5 a piece that cannot be played: the turn goes on, and its sentence is reported when its turn comes, never before the one he still hears', async () => {
  const r = rig();
  await begin(r);
  const [a, b, c] = answer(r, S1, S2, 'A third one.');
  r.snd.emit({ type: 'dropped', turn: b.turn, id: b.id, seq: b.seq, why: 'made-up' });
  assert.deepEqual(r.played(), [], 'she is still at the first');
  r.ended(a);
  assert.deepEqual(r.played(), [1, 2]);
  r.ended(c);
  r.her({ type: 'done' });
  assert.deepEqual([r.played(), r.starts(), r.m.isVoiceOpen()], [[1, 2, 3], 2, true]);
  const first = rig();
  await begin(first);
  const [x] = answer(first, S1); first.her({ type: 'done' });
  first.snd.emit({ type: 'dropped', turn: x.turn, id: x.id, seq: x.seq, why: 'made-up' });
  assert.deepEqual([first.played(), first.starts()], [[1], 2], 'nothing of her answer could be played: his next turn comes all the same');
});

test('T6 her done and her last sound played: the next start goes out by itself, with out read again; not while her sound plays', async () => {
  const r = rig();
  await begin(r);
  const [p] = answer(r, S1);
  r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' });
  r.tick(10_000);
  assert.deepEqual([r.starts(), r.view().state], [1, 'speaking']);
  r.snd.emit({ type: 'out', out: 'earbuds', lost: false });
  r.ended(p);
  assert.deepEqual(r.sent().slice(-2), [{ type: 'played', id: 1 }, { type: 'start', mode: 'here', timeZone: ZONE, out: 'earbuds', rate: 16_000 }]);
  r.listen();
  assert.deepEqual([r.view().state, r.view().his, r.view().her], ['listening', '', []], 'a new turn: his line and hers are cleared');
});

test('T7 End: stop goes out, her sound halts, idle in the same step before any line of hers, the frames stop, the sound is given back; no note, no start follows', async () => {
  const r = rig();
  await begin(r);
  answer(r, S1);
  r.m.end();
  assert.deepEqual([r.view(), r.sent().at(-1), r.snd.did.at(-1)], [{ line: 'open', state: 'idle', his: 'how is the kiln', her: [S1], note: '' }, { type: 'stop', played: 0 }, 'close']);
  const n = r.views.length;
  r.her({ type: 'sentence', id: 2, text: S2, filler: false });   // already on the way
  r.her({ type: 'audio', id: 2, seq: 1, sampleRate: 24_000 }); r.last().onmessage?.({ data: new ArrayBuffer(480) });
  r.her({ type: 'state', state: 'idle' }); r.her({ type: 'done' });
  r.frames(3);
  r.tick(60_000);
  assert.deepEqual([...new Set(r.views.slice(n).map((v) => v.state))], ['idle']);
  assert.deepEqual([r.starts(), r.bins(), r.snd.plays.length, r.view().her], [1, 0, 1, [S1]]);
});

test('T7 End before her listening, and End while the sound opens: a stop for a start that went out; a sound that opens late is given back', async () => {
  const r = rig();
  await r.m.talk();
  r.m.end();
  assert.deepEqual(r.sent().map((j) => j.type), ['start', 'stop']);
  r.her({ type: 'state', state: 'listening' });            // a late line of the stopped turn
  assert.equal(r.view().state, 'idle');
  r.her({ type: 'done' });
  let open: (o: Opened) => void = () => {};
  r.snd.hold(new Promise((ok) => { open = ok; }));
  const talk = r.m.talk();
  r.m.end();
  open({ ok: true, out: 'speaker' });
  await talk;
  assert.deepEqual([r.snd.did.slice(-2), r.starts(), r.view().state], [['open', 'close'], 1, 'idle']);
});

test('T7 Talk, End and Talk again while the sound still opens: the last press counts, and the talk opens', async () => {
  const r = rig();
  let open: (o: Opened) => void = () => {};
  r.snd.hold(new Promise((ok) => { open = ok; }));
  const talk = r.m.talk();
  r.m.end();
  void r.m.talk();
  open({ ok: true, out: 'speaker' });
  await talk; await flush();
  assert.deepEqual([r.snd.did.filter((x) => x === 'open' || x === 'close'), r.starts(), r.m.isVoiceOpen()], [['open'], 1, true]);
  r.listen(); r.frames(3);
  assert.deepEqual([r.bins(), r.view().state], [3, 'listening']);
});

test('T8 Talk while she speaks: her sound halts, stop goes out, idle in the same step with her words, N2 until her done; then the next start by itself', async () => {
  const r = rig();
  await begin(r);
  answer(r, S1);
  r.m.talk();
  assert.deepEqual([r.view(), r.sent().at(-1), r.snd.did.at(-1)], [{ line: 'open', state: 'idle', his: 'how is the kiln', her: [S1], note: N2 }, { type: 'stop', played: 0 }, 'halt']);
  r.her({ type: 'state', state: 'idle' });
  r.tick(10_000);
  assert.deepEqual([r.starts(), r.view().note], [1, N2], 'her done of the stopped turn has not come');
  r.her({ type: 'done' });
  assert.deepEqual([r.starts(), r.view().note], [2, N2]);
  r.listen();
  assert.deepEqual([r.view().state, r.view().note, r.snd.did.includes('close')], ['listening', '', false], 'the talk stayed open');
});

test('T8 Talk while she thinks: the same; Talk over her sound after her done: the stop says how far it got, the next start at once', async () => {
  const r = rig();
  await begin(r);
  r.m.send('how is the kiln');
  r.her({ type: 'state', state: 'thinking' });
  r.m.talk();
  assert.deepEqual([r.view().state, r.view().note, r.sent().at(-1)], ['idle', N2, { type: 'stop', played: 0 }]);
  r.her({ type: 'done' });
  r.listen();
  answer(r, S1);
  r.her({ type: 'done' });
  assert.equal(r.view().state, 'speaking');
  r.m.talk();
  assert.deepEqual([r.view().note, r.sent().slice(-2).map((j) => j.type), r.starts(), r.snd.did.at(-1)], ['', ['stop', 'start'], 3, 'halt']);
});

test('T8 End in her answer, then Talk before her done: N2 while her old answer still ends; the start goes out at her done; 30 s with no done leaves N2, not N11', async () => {
  const r = rig();
  await begin(r);
  answer(r, S1);
  r.m.end();
  await r.m.talk();
  assert.deepEqual([r.view().state, r.view().note, r.starts()], ['idle', N2, 1], 'Talk before her done');
  r.her({ type: 'state', state: 'idle' }); r.her({ type: 'done' });
  assert.equal(r.starts(), 2, 'her done: the start goes out');
  r.listen();
  assert.deepEqual([r.view().state, r.view().note], ['listening', '']);

  const b = rig();
  await begin(b);
  answer(b, S1);
  b.m.end();
  await b.m.talk();
  b.tick(30_000);
  assert.deepEqual([b.view().note, b.snd.did.at(-1), b.starts()], [N2, 'close', 1], 'no done in 30 s');
});

test('T9 his quiet and no room in her plan close the talk with their note and no stop; no start follows', async () => {
  for (const [code, note] of [['empty', N1], ['plan_limit', N5]]) {
    const r = rig();
    await begin(r);
    r.her({ type: 'error', code });
    r.her({ type: 'state', state: 'idle' });
    r.tick(60_000);
    assert.deepEqual([r.view().state, r.view().note, r.snd.did.at(-1), r.sent().some((j) => j.type === 'stop'), r.starts()], ['idle', note, 'close', false, 1], code);
  }
});

// before: each of these ended the call, and he had to begin anew
test('T9 a turn of hers that went wrong ends no talk: its note stands until she has heard him again, and she listens again by herself', async () => {
  for (const [code, note] of [['ears', N3], ['voice', N4], ['brain', N6], ['zzz', N6]]) {
    const r = rig();
    await begin(r);
    if (code === 'voice') { r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' }); r.her({ type: 'sentence', id: 1, text: S1, filler: false }); }
    r.her({ type: 'error', code });
    r.her({ type: 'state', state: 'idle' });
    assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.snd.did.includes('close'), r.sent().some((j) => j.type === 'stop'), r.starts()], [true, note, false, false, 1], code);
    if (code === 'voice') assert.deepEqual(r.view().her, [S1], 'her words stay');
    r.tick(FIRST_WAIT_MS);
    assert.equal(r.starts(), 2, code);
    r.listen(); r.frames(2);
    assert.deepEqual([r.view().state, r.view().note, r.last().bins.length], ['listening', note, 2], `${code}: he sees what happened while she hears him`);
    r.her({ type: 'heard', text: 'how is the kiln' });
    assert.equal(r.view().note, '', code);
  }
});

test(`T9 ${FAILS} turns in a row that went wrong close the talk with their note; an answer between them counts anew; what was missed goes with the talk`, async () => {
  const r = rig();
  await begin(r);
  const wrong = () => { r.her({ type: 'error', code: 'brain' }); r.her({ type: 'state', state: 'idle' }); };
  for (let i = 1; i < FAILS; i++) { wrong(); r.tick(2_000); r.listen(); }
  const [p] = answer(r, S1); r.her({ type: 'done' }); r.ended(p); r.listen();
  for (let i = 1; i < FAILS; i++) { wrong(); assert.equal(r.m.isVoiceOpen(), true); r.tick(2_000); r.listen(); }
  const n = r.starts();
  wrong(); r.tick(60_000);
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.snd.did.at(-1), r.starts()], [false, N6, 'close', n]);
  await r.m.talk(); r.listen();
  assert.equal(r.view().note, '');
});

// before: "I heard nothing. Touch me and try again.", though he had closed it himself
test('T9 he touches her and at once again: the talk closes with no sentence of hers. Later, or with something said before it, she says what she heard', async () => {
  let t = 0;
  const ends = async (ms: number, soon = false) => { const r = rig({ now: () => t }); await r.m.talk(); if (soon) r.m.talk(); r.listen(); t += ms; if (!soon) r.m.talk(); r.her({ type: 'error', code: 'empty', message: 'made-up' }); return [r.m.isVoiceOpen(), r.view().note, r.sent().filter((j) => j.type === 'end').length]; };
  assert.deepEqual([await ends(MIND_MS - 1), await ends(0, true), await ends(MIND_MS)], [[false, '', 1], [false, '', 1], [false, N1, 1]]);
});

test('T9 empty in a later turn: N12, the quiet close', async () => {
  const r = rig();
  await begin(r);
  r.m.send('how is the kiln');
  r.her({ type: 'done' });
  r.listen();
  r.her({ type: 'error', code: 'empty' });
  assert.deepEqual([r.view().note, r.snd.did.at(-1), r.starts()], [N12, 'close', 2]);
});

test('T9 busy: N2, the talk stays open, and the start goes out again after 0.5 s, 1 s, 2 s, 4 s, until she listens', async () => {
  const r = rig();
  await r.m.talk();
  for (const wait of [500, 1000, 2000, 4000]) {
    r.her({ type: 'error', code: 'busy' });
    assert.deepEqual([r.view().note, r.view().state, r.snd.did.includes('close')], [N2, 'idle', false]);
    const n = r.starts();
    r.tick(wait - 1);
    assert.equal(r.starts(), n, `not before ${wait} ms`);
    r.tick(1);
    assert.equal(r.starts(), n + 1, `at ${wait} ms`);
  }
  r.listen();
  assert.deepEqual([r.view().state, r.view().note], ['listening', '']);
});

test('T10 behind the lock: an open talk goes on (his frames, her sound, played, the next start); a talk never opens while the app is not in front', async () => {
  const r = rig();
  await begin(r);
  r.m.front(false);
  r.frames(2);
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.her({ type: 'done' });
  r.ended(p);
  assert.deepEqual([r.bins(), r.played(), r.starts()], [2, [1], 2]);
  r.m.end();
  r.her({ type: 'done' });
  await r.m.talk();
  assert.deepEqual([r.snd.did.filter((d) => d === 'open').length, r.starts()], [1, 2], 'no talk opens behind');
  r.m.front(true);
  await flush();
  assert.deepEqual([r.snd.did.filter((d) => d === 'open').length, r.starts()], [2, 3], 'the press acts in front');
});

test('T11 a the dead line, on the clock given from outside: 5 s after a start with no line of hers the line closes (not at 4.9 s), N7, and the start goes out again on the new line', async () => {
  const r = rig();
  await r.m.talk();
  r.tick(4_900);
  assert.equal(r.sockets[0].closed, false);
  r.tick(100);
  assert.deepEqual([r.sockets[0].closed, r.view()], [true, { line: 'closed', state: 'idle', his: '', her: [], note: N7 }]);
  r.tick(FIRST_WAIT_MS);
  r.up();
  assert.deepEqual([r.sockets.length, r.last().sent.map((j) => j.type), r.view().line], [2, ['start'], 'open']);
  r.listen();
  assert.equal(r.view().note, '');
});

// before: her voice broke off in the word she was at
test('T11 b the line closes in her answer: what is here of it plays to its end, nothing of the cut turn is reported, N7; it opens again by the growing wait, and the start goes out when she is done', async () => {
  const r = rig();
  await begin(r);
  const [a, b] = answer(r, S1, S2);
  r.drop();
  assert.deepEqual([r.view().line, r.view().state, r.view().note, r.snd.did.includes('halt')], ['closed', 'speaking', N7, false]);
  r.ended(a);
  r.tick(FIRST_WAIT_MS - 1);
  assert.equal(r.sockets.length, 1);
  r.tick(1);
  r.up();
  assert.deepEqual(r.last().sent, [], 'not over her voice');
  r.ended(b);
  assert.deepEqual([r.last().sent, r.played()], [[{ type: 'start', mode: 'here', timeZone: ZONE, out: 'speaker', rate: 16_000 }], []]);
  r.listen();
  assert.deepEqual([r.view().line, r.view().state, r.view().note], ['open', 'listening', '']);
});

test('T11 b the line closes after her done, while her answer still plays: she says it to its end, and only then his turn is asked for on the new line', async () => {
  const r = rig();
  await begin(r);
  const [a, b] = answer(r, S1, S2);
  r.her({ type: 'done', made: 2, sent: 2, played: 0 }); r.her({ type: 'state', state: 'idle' });
  r.drop();
  assert.deepEqual([r.snd.did.includes('halt'), r.view().state, r.view().note], [false, 'speaking', N7]);
  r.tick(FIRST_WAIT_MS); r.up();
  r.ended(a);
  assert.deepEqual(r.last().sent, [], 'his turn was asked for over her voice');
  r.ended(b);
  assert.deepEqual([r.last().sent.map((j) => j.type), r.snd.did.includes('halt')], [['start'], false]);
  r.listen(); r.frames(2);
  assert.deepEqual([r.last().bins.length, r.view().state, r.view().note], [2, 'listening', '']);
});

test('T11 the wire of her line breaks for a moment (Wi-Fi to the cell): nothing starts anew and he reads of nothing; while it lasts and she has nothing left to say, N7; back, she goes on where she was', async () => {
  let t = 0;
  const r = rig({ now: () => t }), go = (ms: number) => { for (let i = 0; i < ms; i += 50) { t += 50; r.tick(50); } }, steady = (o: object) => r.her({ type: 'steady', ...o });
  const lines = (s: Sock) => s.sent.filter((j) => (j as { type: string }).type !== 'steady').length + s.bins.length;
  steady({ keep: 20_000 });
  await begin(r);
  const [p1] = answer(r, S1), had = lines(r.last());
  r.drop(); go(50);
  assert.equal(r.sockets.length, 2, 'a new wire at once'); r.up();
  r.ended(p1); assert.deepEqual(r.played(), [], 'not before she has said what she has');
  r.her({ type: 'steady', back: had }); r.her({ type: 'sentence', id: 2, text: S2, filler: false }); r.piece(2);
  assert.deepEqual([r.played(), r.starts(), r.view().note, r.view().state], [[1], 1, '', 'speaking']);
  const begun = r.sockets.length; r.drop();
  for (let i = 0; i < 40; i++) { go(50); if (!r.last().closed) r.drop(); }                          // no way through for two seconds
  assert.ok(r.sockets.length > begun + 1); assert.equal(r.view().note, '', 'her voice still plays what is here');
  r.ended(r.snd.plays.at(-1)!);
  for (let i = 0; i < 60; i++) { go(50); if (!r.last().closed) r.drop(); }
  assert.deepEqual([r.view().note, r.view().state !== 'idle'], [N7, true]);
  while (r.last().closed) go(50);
  r.up(); r.her({ type: 'steady', back: had + 1 }); assert.equal(r.view().note, '');
  r.her({ type: 'done', d: {} }); go(50);
  assert.equal(r.starts(), 2, 'and the talk goes on');
});

test('T11 no way through for 18 seconds, in her answer and while he talks: nobody takes the line for dead, and the talk goes on where it was', async () => {
  for (const his of [false, true]) {
    let t = 0;
    const r = rig({ now: () => t }), go = (ms: number, each = () => {}) => { for (let i = 0; i < ms; i += 50) { t += 50; each(); r.tick(50); } }, steady = (o: object) => r.her({ type: 'steady', ...o });
    steady({ keep: 20_000 }); r.her({ type: 'hello', abilities: ['talk', 'history'] });
    await begin(r);
    if (!his) answer(r, S1);
    r.drop(); go(18_000, () => { if (!r.last().closed) r.drop(); });
    while (r.last().closed) go(50);
    r.up(); steady({ back: 99 }); go(1_500);
    assert.deepEqual([r.starts(), r.last().closed, r.view().state], [1, false, his ? 'listening' : 'speaking'], his ? 'while he talks' : 'in her answer');
  }
});

test('T11 c the patience: 30 s in a row with no line closes the talk with N11; 30 s of busy leaves N2 standing; she listens in time: the talk goes on', async () => {
  const r = rig();
  await begin(r);
  r.drop();
  for (let ms = 100; ms < 30_000; ms += 100) { r.tick(100); if (!r.last().closed) r.drop(); }   // each try is refused
  assert.deepEqual([r.view().note, r.snd.did.includes('close')], [N7, false], 'at 29.9 s');
  r.tick(100);
  assert.deepEqual([r.view().note, r.view().state, r.view().line, r.snd.did.at(-1)], [N11, 'idle', 'closed', 'close']);
  r.tick(30_000);
  r.up();
  assert.deepEqual([r.view().line, r.starts()], ['open', 1], 'nothing starts by itself after the close');

  const b = rig();
  await b.m.talk();
  for (let ms = 0, n = 0; ms < 30_000; ms += 100) { if (b.starts() > n) { n = b.starts(); b.her({ type: 'error', code: 'busy' }); } b.tick(100); }
  assert.deepEqual([b.view().note, b.snd.did.at(-1), b.starts()], [N2, 'close', 6], 'starts at 0, 0.5, 1.5, 3.5, 7.5, 15.5 s');

  const c = rig();
  await begin(c);
  c.drop();
  c.tick(20_000);
  c.up();
  c.listen();
  c.tick(60_000);
  assert.deepEqual([c.view().state, c.view().note, c.snd.did.includes('close')], ['listening', '', false]);
});

test('T12 the sound is taken for good: the talk closes with N8 (stop, idle, the sound given back); nothing starts again by itself', async () => {
  const r = rig();
  await begin(r);
  answer(r, S1);
  r.snd.emit({ type: 'taken' });
  r.her({ type: 'state', state: 'idle' }); r.her({ type: 'done' });
  r.tick(60_000);
  assert.deepEqual([r.view().state, r.view().note, r.sent().filter((j) => j.type === 'stop').length, r.snd.did.at(-1), r.starts()], ['idle', N8, 1, 'close', 1]);
});

// before: the talk closed, and the rest of her answer was lost
test('T12 the earbuds go away in her answer: she goes on, each piece that still comes goes to the player, and his next turn says where she sounds now', async () => {
  const r = rig();
  r.snd.opens({ ok: true, out: 'earbuds' });
  await begin(r);
  const [a] = answer(r, S1);
  r.snd.emit({ type: 'out', out: 'speaker', lost: true });
  assert.deepEqual([r.snd.did.filter((d) => d === 'halt' || d === 'close'), r.view().note, r.view().state], [[], '', 'speaking']);
  const b = r.piece(1, 2);
  r.her({ type: 'done' }); r.ended(a); r.ended(b);
  assert.deepEqual(r.sent().slice(-2), [{ type: 'played', id: 1 }, { type: 'start', mode: 'here', timeZone: ZONE, out: 'speaker', rate: 16_000 }]);
});

test('T12 something else has the sound for a moment (a call that rings): N13, no turn of his begins and his quiet closes nothing; back, she goes on and then hears him', async () => {
  const r = rig();
  await begin(r);
  const [p] = answer(r, S1);
  r.snd.emit({ type: 'away', on: true });
  assert.deepEqual([r.view().note, r.m.isVoiceOpen(), r.snd.did.includes('halt')], [N13, true, false]);
  r.her({ type: 'done' }); r.tick(35_000);
  r.snd.emit({ type: 'away', on: false });
  assert.deepEqual([r.view().note, r.view().state, r.starts()], ['', 'speaking', 1]);
  r.ended(p);
  assert.equal(r.starts(), 2);
  r.listen(); r.frames(3);                                  // it rings while he is silent: her ear gets nothing, and that is not his quiet
  r.snd.emit({ type: 'away', on: true });
  r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' }); r.tick(35_000);
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.starts()], [true, N13, 2]);
  r.snd.emit({ type: 'away', on: false });
  assert.deepEqual([r.view().note, r.starts()], ['', 3]);
});

test('T13 the note: emptied when a talk opens and at each listening of hers', async () => {
  const r = rig();
  await begin(r);
  r.her({ type: 'error', code: 'plan_limit' });
  assert.equal(r.view().note, N5);
  const talk = r.m.talk();
  assert.equal(r.view().note, '', 'a talk opens');
  await talk;
  r.her({ type: 'error', code: 'busy' });
  assert.equal(r.view().note, N2);
  r.tick(FIRST_WAIT_MS);
  r.listen();
  assert.equal(r.view().note, '', 'her listening');
});

test('T14 a press from outside: one that came before the app was ready acts once; while the app runs it does what Talk does (T1, T3, T8)', async () => {
  const r = rig({ pressed: true });
  await flush();
  assert.deepEqual([r.snd.did, r.starts()], [['open', 'mic on'], 1], 'the kept press opened a talk');
  r.listen();
  r.press();
  assert.deepEqual(r.sent().at(-1), { type: 'end' }, 'T3');
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.press();
  assert.deepEqual([r.sent().at(-1), r.view().note], [{ type: 'stop', played: 0 }, N2], 'T8');
  r.m.end();
  r.her({ type: 'done' });
  r.press();
  await flush();
  assert.deepEqual([r.snd.did.filter((d) => d === 'open').length, r.starts()], [2, 2], 'T1');
});

test('T14 a press that started the app before it is in front is kept, and acts once when the app comes to the front', async () => {
  const r = rig({ pressed: true, front: false });
  await flush();
  assert.deepEqual([r.snd.did, r.starts()], [[], 0], 'nothing opens behind');
  r.m.front(true);
  await flush();
  assert.deepEqual([r.snd.did, r.starts()], [['open', 'mic on'], 1], 'the press acts in front');
  r.m.front(false); r.m.front(true);
  await flush();
  assert.deepEqual([r.snd.did, r.starts()], [['open', 'mic on'], 1], 'once');
  // before: however long it took. He pressed, the phone stayed locked, and her ear opened when he looked at the app an hour later
  let t = 0; const late = rig({ pressed: true, front: false, now: () => t }); await flush(); t = PRESS_MS + 1; late.m.front(true); await flush();
  assert.deepEqual([late.snd.did, late.starts()], [[], 0], 'and not when he has long forgotten it');
});

test('T15 a clean start: nothing of a talk before on the screen; the files to delete at the start: her-* and .wav, nothing else', () => {
  assert.deepEqual(FIRST_VIEW, { line: 'closed', state: 'idle', his: '', her: [], note: '' });
  assert.deepEqual(rig().view(), { line: 'open', state: 'idle', his: '', her: [], note: '' });
  for (const f of ['her-1-1-1.wav', 'her-12-3-2.wav', 'her-x', 'old.WAV', 'a.wav']) assert.equal(oldSound(f), true, f);
  for (const f of ['door.json', 'notes.txt', 'wave.mp3', 'ther-1.txt', 'a.wav.json', '']) assert.equal(oldSound(f), false, f);
});

test('one mind: standalone Send (no voice talk open) uses the same /companion/voice line without opening the mic or playing audio', () => {
  const r = rig();
  assert.equal(r.m.send('   '), false, 'blank line ignored');
  assert.equal(r.m.send('is the glaze dry'), true);
  assert.equal(r.m.send('second line'), false, 'one turn at a time');
  assert.deepEqual(r.snd.did, [], 'sound never opened for standalone typing');
  assert.deepEqual(r.sent(), [{ type: 'start', mode: 'here', timeZone: ZONE, out: 'unknown', tap: true }]);

  r.listen();
  assert.deepEqual(r.sent().at(-1), { type: 'heard', text: 'is the glaze dry', final: true, ear: 'keyboard' });
  assert.deepEqual(r.snd.did, [], 'mic stays off');

  r.her({ type: 'heard', text: 'is the glaze dry' });
  r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: S1, filler: false });
  r.her({ type: 'state', state: 'speaking' });
  r.her({ type: 'audio', id: 1, seq: 1, sampleRate: 24_000 });
  r.last().onmessage?.({ data: new ArrayBuffer(480) });
  assert.equal(r.snd.plays.length, 0, 'silent while voice talk is off');
  r.her({ type: 'done' });
  r.her({ type: 'state', state: 'idle' });
  assert.deepEqual(r.view(), { line: 'open', state: 'idle', his: 'is the glaze dry', her: [S1], note: '' });
  assert.equal(r.starts(), 1, 'no auto-listening turn after a standalone typed turn');

  // Errors and End on a standalone typed turn
  assert.equal(r.m.send('check again'), true);
  r.her({ type: 'error', code: 'busy' });
  assert.deepEqual([r.view().state, r.view().note], ['idle', N2]);

  assert.equal(r.m.send('cancel me'), true);
  r.m.end();
  assert.deepEqual([r.sent().at(-1), r.view().state], [{ type: 'stop', played: 0 }, 'idle']);
  r.her({ type: 'done' });

  r.drop();
  assert.equal(r.m.send('offline'), false, 'refused while line is closed');
});

test('a typed turn: its start says tap (his whole text, not its first 500 characters); the part she cut off is said; a long text never goes into a talk', async () => {
  const r = rig(), long = 'kiln '.repeat(120).trim();
  assert.equal(r.m.send(long), true);
  assert.deepEqual(r.sent(), [{ type: 'start', mode: 'here', timeZone: ZONE, out: 'unknown', tap: true }]);
  r.listen();
  r.her({ type: 'heard', text: long.slice(0, 500), cut: { words: 20 } });
  assert.equal(r.view().note, N14);
  r.her({ type: 'done' });
  await begin(r);
  assert.equal('tap' in r.sent().findLast((j) => j.type === 'start')!, false, 'a spoken turn still ends by itself at his pause');
  assert.equal(r.m.send(long), false);
  assert.deepEqual([r.view().note, r.view().state, r.sent().at(-1)?.type], [N15, 'listening', 'start']);
});

test('a typed turn reports each of her sentences as played: he reads them, and nothing of hers plays', () => {
  const r = rig();
  r.m.send('how is the kiln');
  r.listen();
  r.her({ type: 'heard', text: 'how is the kiln' });
  for (const [id, text] of [[1, S1], [2, S2]] as const) {
    r.her({ type: 'sentence', id, text, filler: false });
    r.her({ type: 'audio', id, seq: 1, sampleRate: 24_000 });
    r.last().onmessage?.({ data: new ArrayBuffer(480) });
  }
  r.her({ type: 'done' });
  assert.deepEqual([r.played(), r.snd.plays.length], [[1, 2], 0]);
});

test('Send that cannot go out says why and keeps his text; a line that closes before she has said his text back gives it back', () => {
  const back: string[] = [], r = rig({ restore: (x) => back.push(x) });
  r.m.send('first');
  assert.deepEqual([r.m.send('second'), r.view().note], [false, N2]);
  r.listen();
  r.drop();
  assert.deepEqual([back, r.view().note], [['first'], N19], 'it went out, and no word of hers came: it is back, and the note asks him to send it, not to talk');
  assert.deepEqual([r.m.send('second'), r.view().note], [false, N16]);
  // before: the same sentence stood there, and his second touch looked dead
  r.m.send('second'); assert.equal(r.view().note, ''); r.tick(ANEW_MS); assert.equal(r.view().note, N16, 'it is said anew');
  r.tick(FIRST_WAIT_MS); r.up();
  r.m.send('third');
  r.listen();
  r.her({ type: 'heard', text: 'third' });
  r.drop();
  assert.deepEqual([back, r.view().note], [['first'], N11], 'she has it');
  const s = rig({ restore: (x) => back.push(x) });
  s.m.send('fourth');
  s.drop();
  assert.equal(s.view().note, N7, 'it waits for the next line');
  s.tick(30_000);
  assert.deepEqual([back.at(-1), s.view().note], ['fourth', N19], 'no line for 30 s: it is back too');
});

test('her door does not open: after the second try the note says so in plain words; a refused token at once; it goes when the door opens', () => {
  const r = rig({ down: true });
  r.drop();
  assert.equal(r.view().note, '', 'one failed try is nothing yet');
  r.tick(FIRST_WAIT_MS); r.drop();
  assert.equal(r.view().note, N17);
  r.tick(2 * FIRST_WAIT_MS); r.last().onclose?.({ reason: 'Received bad response code from server: 403.' });
  assert.equal(r.view().note, N18);
  r.tick(4 * FIRST_WAIT_MS); r.up();
  assert.deepEqual([r.view().note, r.view().line], ['', 'open']);
  r.last().onclose?.({ reason: 'Received bad response code from server: 403.' });
  assert.equal(r.view().note, '', 'a door that has opened once has the right address and key');
  r.m.front(true);
  assert.equal(r.sockets.length, 5, 'back in front: a new line at once');
});

test('he stops her and her end of that turn never comes: after 30 s the line is cut, so the next Talk is taken', async () => {
  const r = rig();
  await begin(r);
  answer(r, S1);
  r.m.talk();
  r.tick(30_000);
  assert.deepEqual([r.view().note, r.last().closed], [N2, true]);
  r.tick(FIRST_WAIT_MS); r.up();
  const n = r.starts();
  await r.m.talk();
  assert.equal(r.starts(), n + 1);
});

test('late: an answer that comes after its turn is hers in the thread, in its place, and a fresh history does not lose or double it; a wait line is no part of an answer', () => {
  let items: string[] = [];
  const r = rig({ thread: (x) => { items = x; } });
  r.her({ type: 'hello', abilities: ['talk', 'history'] });
  r.her({ type: 'history', lines: [], more: false });
  r.m.send('think about the kiln'); r.listen();
  r.her({ type: 'heard', text: 'think about the kiln' });
  r.her({ type: 'sentence', id: 1, text: 'One moment.', filler: true });
  r.her({ type: 'sentence', id: 2, text: 'I will look.', filler: false });
  r.her({ type: 'done', deepPending: true });
  r.her({ type: 'late', id: 7, replyTo: 7, text: 'It needs a new door.', sentences: ['It needs a new door.'], chat: 'voice:1', spoken: true });
  const all = ['think about the kiln', 'I will look.', 'It needs a new door.'];
  assert.deepEqual(items, all);
  const sync = (lines: object[]) => { r.drop(); r.tick(FIRST_WAIT_MS); r.up(); r.her({ type: 'hello', abilities: ['talk', 'history'] }); r.her({ type: 'history', lines, more: false }); };
  const at = Date.now() + 1000, first = [{ id: '1', who: 'his', text: all[0], at }, { id: '1a', who: 'her', text: all[1], at }];
  sync(first);
  assert.deepEqual([...items].sort(), [...all].sort(), 'not in her history: it stays');
  sync([...first, { id: '2a', who: 'her', text: all[2], at: at + 1 }]);
  assert.deepEqual(items, all, 'in her history: it stands once');
});

// her ear shut (mute): each moment of a talk on its own
test('mute while she listens and he has said something: his turn ends there, she answers it, and no turn of his begins until the ear opens', async () => {
  const r = rig();
  await begin(r);
  r.frames(5);
  r.m.mute(true);
  assert.deepEqual([r.m.isMuted(), r.sent().at(-1)?.type, r.snd.did.at(-1)], [true, 'end', 'mic off']);
  const before = r.bins();
  r.frames(20);
  assert.equal(r.bins(), before, 'his sound left the phone with her ear shut');
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.her({ type: 'done', made: 1, sent: 1, played: 0 }); r.her({ type: 'state', state: 'idle' });
  r.ended(p);
  r.tick(120_000);
  assert.deepEqual([r.starts(), r.m.isVoiceOpen(), r.view().note, r.bins()], [1, true, '', before], 'the talk did not wait quietly');
  r.m.mute(false);
  assert.equal(r.starts(), 2, 'her ear is open and nothing begins');
  r.listen(); r.frames(3);
  assert.equal(r.bins(), before + 3);
});

test('mute while she listens and he has said nothing yet: her "empty" closes nothing, however fast he opens the ear again', async () => {
  const r = rig();
  await begin(r);
  r.m.mute(true);
  assert.equal(r.sent().at(-1)?.type, 'end');
  r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' });
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.starts()], [true, '', 1]);
  r.m.mute(false);
  assert.equal(r.starts(), 2);
  r.listen();
  r.m.mute(true); r.m.mute(false);                                          // shut and open before her "empty" is here
  r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' });
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note, r.starts()], [true, '', 3]);
});

// before: the microphone did not open at all before she listened
test('mute between his start and her listening: the microphone shuts at once, and nothing of his after that goes out', async () => {
  const r = rig();
  await r.m.talk();
  r.m.mute(true);
  r.listen();
  r.frames(10);
  assert.deepEqual([r.sent().at(-1)?.type, r.snd.did.at(-1), r.bins()], ['end', 'mic off', 0]);
  r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' });
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note], [true, '']);
});

// before: "for as long as he likes", asked after 300 s. A talk that he forgot with the ear shut kept the screen of his phone awake for good; now five
// quiet minutes end it, and the test after this one holds that
test('mute while she thinks and while she speaks: she goes on to the end; then it is quiet, with no note, for almost five minutes', async () => {
  for (const when of ['thinks', 'speaks'] as const) {
    const r = rig();
    await begin(r);
    r.m.send('how is the kiln');
    r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
    if (when === 'thinks') r.m.mute(true);
    r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
    const p = r.piece(1);
    if (when === 'speaks') r.m.mute(true);
    assert.deepEqual([r.view().state, r.view().her, r.sent().some((j) => j.type === 'stop')], ['speaking', [S1], false], when);
    r.her({ type: 'done', made: 1, sent: 1, played: 0 }); r.her({ type: 'state', state: 'idle' });
    r.ended(p);
    r.tick(299_900);
    assert.deepEqual([r.starts(), r.m.isVoiceOpen(), r.m.isMuted(), r.view().note], [1, true, true, ''], when);
    r.m.mute(false);
    assert.equal(r.starts(), 2, when);
  }
});

test('five quiet minutes with her ear shut end the talk like the quiet of an open one: N12, the sound given back. They count from the end of her voice, and anew each time he shuts it', async () => {
  const r = rig();
  await begin(r);
  r.m.send('how is the kiln');
  r.her({ type: 'heard', text: 'how is the kiln' }); r.her({ type: 'state', state: 'thinking' });
  r.m.mute(true);
  r.her({ type: 'sentence', id: 1, text: S1, filler: false }); r.her({ type: 'state', state: 'speaking' });
  const p = r.piece(1);
  r.tick(400_000);
  assert.equal(r.m.isVoiceOpen(), true, 'she still speaks: nothing of hers is cut off by it');
  r.her({ type: 'done', made: 1, sent: 1, played: 0 }); r.her({ type: 'state', state: 'idle' });
  r.ended(p);
  r.tick(299_900);
  r.m.mute(false); r.listen(); r.m.mute(true); r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' });
  r.tick(299_900);
  assert.deepEqual([r.m.isVoiceOpen(), r.view().note], [true, '']);
  r.tick(100);
  assert.deepEqual([r.m.isVoiceOpen(), r.m.isMuted(), r.view().note, r.snd.did.at(-1), r.starts()], [false, false, N12, 'close', 2]);
});

test('the line drops with her ear shut: N7, it opens again, and still nothing of his begins until he opens the ear', async () => {
  const r = rig();
  await begin(r);
  r.m.mute(true);
  r.drop();
  assert.equal(r.view().note, N7);
  r.tick(FIRST_WAIT_MS); r.up();
  assert.equal(r.view().note, '', 'the line is open again, and nothing of his is asked for that would say so');
  r.tick(60_000);
  assert.deepEqual([r.starts(), r.m.isVoiceOpen(), r.m.isMuted()], [1, true, true]);
  r.m.mute(false);
  assert.equal(r.starts(), 2);
});

test('Talk opens her ear again: at rest his turn begins, over her voice she stops first; End forgets the shut ear', async () => {
  const r = rig();
  await begin(r);
  r.m.mute(true);
  r.her({ type: 'error', code: 'empty' }); r.her({ type: 'state', state: 'idle' });
  await r.m.talk();
  assert.deepEqual([r.m.isMuted(), r.starts()], [false, 2]);
  r.listen();
  answer(r, S1);
  r.m.mute(true);
  await r.m.talk();
  assert.deepEqual([r.m.isMuted(), r.sent().at(-1)?.type, r.view().state], [false, 'stop', 'idle']);
  r.her({ type: 'done', made: 1, sent: 1, played: 0 });
  r.listen();
  r.m.mute(true);
  r.m.end();
  assert.equal(r.m.isMuted(), false);
  r.m.mute(true);
  assert.equal(r.m.isMuted(), false, 'no talk is open, so there is no ear to shut');
});

// she thinks on: her done says that this answer comes later
test('her done promises an answer for later: End, and Talk over the last of her voice, send no stop that would end that thinking; a done without the promise is told as before', async () => {
  for (const [deep, by] of [[true, 'end'], [true, 'talk'], [false, 'end'], [false, 'talk']] as const) {
    const r = rig();
    await begin(r);
    answer(r, 'I’ll think about it and tell you.');
    r.her({ type: 'done', made: 1, sent: 1, played: 0, ...(deep ? { deepPending: true } : {}) }); r.her({ type: 'state', state: 'idle' });
    assert.equal(r.m.thinksOn(), deep);
    if (by === 'end') r.m.end(); else await r.m.talk();
    assert.equal(r.sent().filter((j) => j.type === 'stop').length, deep ? 0 : 1, `${by}, promise: ${deep}`);
    assert.equal(r.m.thinksOn(), deep, 'she still thinks');
  }
});

test('the promised answer comes: on the open line as a late line, or written into the thread while no line was open; either way she thinks no more', async () => {
  const hers = { who: 'her' as const, text: 'Take the lighter one.' }, promise = async (r: Rig) => { await begin(r); answer(r, 'Later.'); r.her({ type: 'done', made: 1, sent: 1, played: 0, deepPending: true }); r.m.end(); };
  const a = rig();
  await promise(a);
  a.her({ type: 'hello', abilities: ['late', 'history'] });
  a.her({ type: 'late', id: 7, replyTo: 7, text: hers.text });
  assert.equal(a.m.thinksOn(), false);
  const b = rig();
  await promise(b);
  b.drop(); b.tick(FIRST_WAIT_MS); b.up();
  b.her({ type: 'hello', abilities: ['late', 'history'] });
  b.her({ type: 'history', lines: [{ id: '12', who: 'his', text: 'which tent', at: 1 }, { id: '12a', who: 'her', text: 'Later.', at: 2 }], more: false });
  assert.equal(b.m.thinksOn(), true, 'her answer to his own line is not the promised one');
  b.drop(); b.tick(FIRST_WAIT_MS); b.up();
  b.her({ type: 'hello', abilities: ['late', 'history'] });
  b.her({ type: 'history', lines: [{ id: '12', who: 'his', text: 'which tent', at: 1 }, { id: '12a', who: 'her', text: 'Later.', at: 2 }, { id: '13a', at: 3, ...hers }], more: false });
  assert.equal(b.m.thinksOn(), false);
});

test('one mind end-to-end against door stub: standalone typed, spoken, and in-talk typed turns share ONE /companion/voice socket and server conversation', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const WS = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => LineSocket;
  const connect: Connect = (url, protocols, headers) => new WS(url, { protocols, headers });
  const snd = fakeSound();
  const views: View[] = [];
  const outside: Outside = { take: () => false, listen: () => () => {} };
  const m = makeTalk({ door: { ...DOOR, address }, connect, sound: snd.sound, outside, show: (v) => views.push(v) });
  t.after(async () => { m.close(); await stub.close(); });

  const until = async (ok: () => boolean, what: string) => {
    for (let end = Date.now() + 5000; Date.now() < end; await new Promise((r) => setTimeout(r, 10))) if (ok()) return;
    assert.fail(what);
  };

  await until(() => views.at(-1)?.line === 'open', 'line did not open');

  // 1. Standalone typed turn (no Talk tapped, mic stays closed)
  assert.equal(m.send('typed alone'), true);
  await until(() => views.at(-1)?.his === 'typed alone' && views.at(-1)?.her.length === 3 && views.at(-1)?.state === 'idle', 'standalone typed answer did not finish');
  assert.deepEqual(snd.did, [], 'mic/audio stayed closed');

  // 2. Spoken turn on the same socket
  await m.talk();
  await until(() => views.at(-1)?.state === 'listening', 'did not start listening for voice');
  snd.emit({ type: 'frame', pcm: new ArrayBuffer(640) });
  m.talk(); // Done -> sends { type: 'end' }
  await until(() => views.at(-1)?.his === H1 && views.at(-1)?.her.length === 3, 'spoken answer did not arrive');
  // Play out all queued pieces so the talk advances to listening for turn 3
  await until(() => snd.plays.length >= 4, 'audio pieces did not queue');
  for (const p of [...snd.plays]) snd.emit({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq });
  await until(() => views.at(-1)?.state === 'listening', 'did not listen for turn 3');

  // 3. Typed turn inside the active voice talk
  assert.equal(m.send('typed in talk'), true);
  await until(() => views.at(-1)?.his === 'typed in talk' && views.at(-1)?.her.length === 3, 'in-talk typed answer did not arrive');

  // 4. The same with her ear shut: she answers aloud, and the microphone does not open for it
  m.mute(true);
  const plays = snd.plays.length, ons = snd.did.filter((x) => x === 'mic on').length;
  await until(() => { for (const p of [...snd.plays]) snd.emit({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq }); return views.at(-1)?.state === 'idle'; }, 'her answer did not end');
  assert.equal(m.send('typed with her ear shut'), true);
  await until(() => views.at(-1)?.his === 'typed with her ear shut' && views.at(-1)?.her.length === 3, 'the answer with her ear shut did not arrive');
  assert.deepEqual([snd.plays.length > plays, snd.did.filter((x) => x === 'mic on').length, m.isMuted(), m.isVoiceOpen()], [true, ons, true, true]);
  m.end();

  const counts = await (await fetch(`${address}/counts`)).json() as { lines: number };
  assert.equal(counts.lines, 1, 'all four turns shared ONE /companion/voice WebSocket connection');
  assert.deepEqual(stub.asked.map((a) => a.text), ['typed alone', H1, 'typed in talk', 'typed with her ear shut']);
  assert.deepEqual(stub.asked.map((a) => (a.heard as { ear: string }).ear), ['keyboard', 'made-up-ear', 'keyboard', 'keyboard']);
});

test('MAJOR typed text never lost on busy or disconnect, and standalone End with no done never locks out send()', () => {
  // 1. Busy before listening -> retries automatically and delivers typed text
  const r1 = rig();
  assert.equal(r1.m.send('keep on busy'), true);
  r1.her({ type: 'error', code: 'busy' });
  assert.equal(r1.view().note, N2);
  r1.tick(FIRST_WAIT_MS);
  r1.listen();
  assert.deepEqual(r1.sent().at(-1), { type: 'heard', text: 'keep on busy', final: true, ear: 'keyboard' }, 'typed text retried and delivered after busy');
  r1.her({ type: 'done' });
  r1.her({ type: 'state', state: 'idle' });
  r1.m.close();

  // 2. Disconnect before listening -> retries automatically on reconnect and delivers typed text
  const r2 = rig();
  assert.equal(r2.m.send('keep on drop'), true);
  r2.drop();
  r2.tick(FIRST_WAIT_MS);
  r2.up();
  r2.listen();
  assert.deepEqual(r2.sent().at(-1), { type: 'heard', text: 'keep on drop', final: true, ear: 'keyboard' }, 'typed text retried and delivered after reconnect');
  r2.her({ type: 'done' });
  r2.m.close();

  // 3. Give-up after 30 s patience restores unsent text via onRestoreText so composer never loses it
  const { clock, tick } = fakeClock();
  const snd = fakeSound();
  const socks: Sock[] = [];
  const restored: string[] = [];
  const m3 = makeTalk({
    door: DOOR,
    connect: () => {
      const s: Sock = {
        binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null, sent: [], bins: [], closed: false, up: false, locked: false,
        send(d: string | ArrayBuffer) { if (typeof d === 'string') s.sent.push(JSON.parse(d)); else s.bins.push(d); },
        close() { s.closed = true; s.onclose?.(); },
      };
      socks.push(s);
      return s;
    },
    sound: snd.sound,
    outside: { take: () => false, listen: () => () => {} },
    show: () => {},
    clock,
    onRestoreText: (txt) => restored.push(txt),
  });
  socks[0].onopen?.();
  assert.equal(m3.send('restore after timeout'), true);
  socks[0].onclose?.(); // stays down for 30s
  tick(30_000);
  assert.deepEqual(restored, ['restore after timeout'], 'unsent text restored to composer after patience timeout');
  m3.close();

  // 4. Standalone typed turn + End when done never arrives -> patience recovers and send() is never locked out
  const r4 = rig();
  assert.equal(r4.m.send('stuck stop'), true);
  r4.listen();
  r4.her({ type: 'heard', text: 'stuck stop' });
  r4.her({ type: 'state', state: 'thinking' });
  r4.m.end(); // sets turn = 'stopped', sends { type: 'stop', played: 0 }
  assert.deepEqual(r4.sent().at(-1), { type: 'stop', played: 0 });
  // done never arrives -> 30 s patience cuts wedged socket and reconnects
  r4.tick(30_000);
  r4.tick(FIRST_WAIT_MS);
  r4.up();
  assert.equal(r4.m.send('after hung stop'), true, 'send() unlocked after standalone stopped turn timed out');
  r4.listen();
  assert.deepEqual(r4.sent().at(-1), { type: 'heard', text: 'after hung stop', final: true, ear: 'keyboard' });
  r4.m.close();
});

test('F8 against step-mode door stub (shareSound + makeTalk): open -> listening -> thinking -> speaking -> listening -> idle and exact /counts', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, step: true });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const WS = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => LineSocket;
  const connect: Connect = (url, protocols, headers) => new WS(url, { protocols, headers });
  const get = async (route: string) => { const r = await fetch(`${address}${route}`); return { status: r.status, j: await r.json() }; };

  const snd = fakeSound();
  const shared = shareSound(snd.sound);
  const talkSound = shared.port('talk');
  const views: View[] = [];
  const m = makeTalk({
    door: { ...DOOR, address },
    connect,
    sound: talkSound,
    outside: { take: () => false, listen: () => () => {} },
    show: (v) => views.push(v),
  });
  t.after(async () => { m.close(); shared.close(); await stub.close(); });

  const until = async (ok: () => boolean, what: string) => {
    for (let end = Date.now() + 5000; Date.now() < end; await new Promise((r) => setTimeout(r, 10))) if (ok()) return;
    assert.fail(what);
  };

  // F8: line opens ("open"), tap composer.talk -> listening
  await until(() => views.at(-1)?.line === 'open', 'thread.status.text did not reach open');
  await m.talk();
  await until(() => views.at(-1)?.state === 'listening', 'voice.state did not reach listening');

  // F8 step 2: type "is the glaze dry", tap composer.send -> thinking; voice.said = "is the glaze dry"
  assert.equal(m.send('is the glaze dry'), true);
  await until(() => views.at(-1)?.state === 'thinking' && views.at(-1)?.his === 'is the glaze dry', 'voice.state did not reach thinking with voice.said');
  // In step mode, thinking holds until /go
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(views.at(-1)?.state, 'thinking');

  // F8 step 3: /go -> speaking; voice.words starts with S1
  assert.equal((await get('/go')).status, 200);
  await until(() => views.at(-1)?.state === 'speaking' && views.at(-1)!.her.join(' ').startsWith(STUB_S1), 'voice.state did not reach speaking with S1');

  // F8 step 4: /go + play out audio pieces -> listening for turn 2
  assert.equal((await get('/go')).status, 200);
  await until(() => snd.plays.length >= 5, 'cue + 4 answer pieces did not queue');
  for (const p of [...snd.plays]) snd.emit({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq });
  await until(() => views.at(-1)?.state === 'listening', 'did not auto-advance to listening for turn 2');

  // F8 step 5: tap voice.end -> idle; thread.note empty
  m.end();
  assert.equal(views.at(-1)?.state, 'idle');
  assert.equal(views.at(-1)?.note, '');

  // F8 step 6: exact /counts check
  const counts = (await get('/counts')).j as { turns: TurnCount[] };
  assert.equal(counts.turns.length, 2);
  assert.equal(counts.turns[0].ear, 'keyboard');
  assert.equal(counts.turns[0].made, 3);
  assert.equal(counts.turns[0].played, 3);
  assert.equal(counts.turns[0].badPlayed, 0);
  assert.equal(counts.turns[1].stopped, true);
  const seq = views.map((v) => v.state).filter((s, i, a) => s !== a[i - 1]);
  assert.deepEqual(seq, ['idle', 'listening', 'thinking', 'speaking', 'idle', 'listening', 'idle']);
});

test('F1 cold-start against step-mode door stub (makeTalkGate + shareSound + makeTalk): early composer.talk -> listening -> /hear thinking -> speaking -> listening -> /quiet N12', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, step: true });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const WS = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => LineSocket;
  const connect: Connect = (url, protocols, headers) => new WS(url, { protocols, headers });
  const get = async (route: string) => { const r = await fetch(`${address}${route}`); return { status: r.status, j: await r.json() }; };

  // Simulate Maestro tapping composer.talk right after launchApp before Keychain resolves
  const gate = makeTalkGate();
  gate.pressTalk();
  assert.equal(gate.hasQueued(), true);

  const snd = fakeSound();
  const shared = shareSound(snd.sound);
  const views: View[] = [];
  gate.doorResolved(true);
  const m = makeTalk({
    door: { ...DOOR, address },
    connect,
    sound: shared.port('talk'),
    outside: { take: () => false, listen: () => () => {} },
    show: (v) => views.push(v),
  });
  gate.attach(m);
  t.after(async () => { gate.detach(m); m.close(); shared.close(); await stub.close(); });

  const until = async (ok: () => boolean, what: string) => {
    for (let end = Date.now() + 5000; Date.now() < end; await new Promise((r) => setTimeout(r, 10))) if (ok()) return;
    assert.fail(what);
  };

  await until(() => views.at(-1)?.line === 'open' && views.at(-1)?.state === 'listening', 'queued cold-start talk did not reach listening');
  assert.equal((await get('/hear')).status, 200);
  await until(() => views.at(-1)?.state === 'thinking' && views.at(-1)?.his === H1, 'F1 /hear did not reach thinking with H1');
  assert.equal((await get('/go')).status, 200);
  await until(() => views.at(-1)?.state === 'speaking' && views.at(-1)!.her.join(' ').startsWith(STUB_S1), 'F1 /go did not reach speaking');
  assert.equal((await get('/go')).status, 200);
  await until(() => snd.plays.length >= 5, 'cue + 4 answer pieces did not queue');
  for (const p of [...snd.plays]) snd.emit({ type: 'ended', turn: p.turn, id: p.id, seq: p.seq });
  await until(() => views.at(-1)?.state === 'listening', 'F1 did not advance to turn 2 listening');
  assert.equal((await get('/quiet')).status, 200);
  await until(() => views.at(-1)?.state === 'idle' && views.at(-1)?.note === N12, 'F1 /quiet did not close with N12');

  const counts = (await get('/counts')).j as { turns: TurnCount[] };
  assert.equal(counts.turns.length, 2);
  assert.equal(counts.turns[0].ear, 'sound');
  assert.equal(counts.turns[0].made, 3);
  assert.equal(counts.turns[0].played, 3);
  assert.equal(counts.turns[0].badPlayed, 0);
  assert.equal(counts.turns[0].cue, true);
  assert.equal(counts.turns[0].stopped, false);
  assert.equal(counts.turns[1].ended, 'empty');
});

// The phone heard her name by itself (sound/hark.ts), or he pressed the button that leaves the phone locked (outside/port.ts)
const HELLO = { type: 'hello', abilities: ['talk', 'history', 'named'] }, lines = (r: Rig) => r.sent().filter((j) => !('before' in j)).map((j) => j.type as string).filter((t) => t === 'history' || t === 'unlocked'), asks = (r: Rig) => lines(r).filter((t) => t === 'history').length;   // with `before` it is the question whether the line lives
const start = (r: Rig) => r.sent().filter((j) => j.type === 'start').at(-1) as { named?: boolean; locked?: boolean } | undefined;

test('called by her name behind a locked screen: the talk opens there on a line of its own, both say so, and his thread is asked for only when the phone is unlocked', async () => {
  const r = rig({ front: false }); r.her(HELLO);
  assert.equal(asks(r), 1);
  r.m.called({ locked: true });
  assert.deepEqual(r.sockets.map((s) => [s.closed, s.locked]), [[true, false], [false, true]], 'never the line from before');
  r.up(); r.her(HELLO); await flush(); await flush();
  assert.deepEqual([r.snd.did.includes('open'), start(r)?.named, start(r)?.locked], [true, true, true]);
  r.drop(); r.tick(600); r.up(); r.her(HELLO);
  assert.deepEqual([asks(r), r.last().locked], [1, true], 'the line came back: nothing of his thread comes onto a locked phone');
  r.m.unlocked(); r.m.front(true);
  assert.equal(asks(r), 2);
  assert.deepEqual(lines(r), ['history', 'unlocked', 'history'], 'her side hears it first, and once');
  r.listen(); r.her({ type: 'heard', text: 'Hey Meera, what is next?' }); r.her({ type: 'state', state: 'thinking' }); r.her({ type: 'done' }); r.her({ type: 'state', state: 'idle' }); r.tick(600);
  assert.deepEqual([start(r)?.named, start(r)?.locked], [true, false], 'from then on it is his own talk');
});

test('he unlocks the phone when that talk is over, or while its line still opens: her side hears it all the same, for without it his thread would never come', async () => {
  const r = rig({ front: false }); r.her(HELLO);
  r.m.called({ locked: true }); r.up(); r.her(HELLO); await flush(); await flush(); r.listen(); r.her({ type: 'heard', text: 'Hey Mira, what time is it?' }); r.her({ type: 'done' }); r.m.end();
  assert.deepEqual(lines(r), ['history']); r.m.unlocked(); r.m.unlocked(); assert.deepEqual(lines(r), ['history', 'unlocked', 'history']);
  r.m.called({ locked: true }); assert.deepEqual([r.sockets.length, r.last().locked], [3, true], 'each such talk has its own');
  r.m.unlocked(); r.up(); r.her(HELLO); assert.deepEqual(lines(r).slice(3), ['unlocked', 'history'], 'it was asked for as the line of a locked phone');
  r.drop(); r.tick(600); r.up(); r.her(HELLO); assert.deepEqual([r.last().locked, lines(r).slice(5)], [false, ['history']], 'from then on it is his own');
});

test('what the phone took for her name has to be there in the words that her own ear wrote down; else it is over before she says a word', async () => {
  const r = rig({ front: false }); r.her(HELLO);
  r.m.called({ locked: true }); r.up(); r.her(HELLO); await flush(); await flush(); r.listen();
  r.her({ type: 'heard', text: 'So I told him about it.' });
  assert.deepEqual([r.view().state, r.view().note, r.snd.did.at(-1)], ['idle', '', 'close']);
  const ok = rig({ front: false }); ok.her(HELLO);
  ok.m.called({ locked: false }); await flush(); await flush(); ok.listen();
  ok.her({ type: 'heard', text: 'Hey Mira, what is next?' });
  assert.equal(ok.snd.did.includes('close'), false);
  ok.her({ type: 'done' }); ok.her({ type: 'state', state: 'idle' }); ok.tick(600); ok.listen(); ok.her({ type: 'heard', text: 'And after that?' });
  assert.equal(ok.snd.did.includes('close'), false, 'only the first words of a talk are asked for it');
});

test('the press that leaves the phone locked: she listens, nobody asks for her name, and the next press ends the talk', async () => {
  const r = rig({ front: false }); r.her(HELLO);
  r.press({ locked: true, sure: true }); r.up(); r.her(HELLO); await flush(); await flush(); r.listen();
  assert.deepEqual([start(r)?.named, start(r)?.locked], [true, true]);
  r.her({ type: 'heard', text: 'what time is it' });
  assert.equal(r.snd.did.includes('close'), false);
  r.press({ locked: true, sure: true });
  assert.deepEqual([r.view().state, r.snd.did.at(-1)], ['idle', 'close']);
});
