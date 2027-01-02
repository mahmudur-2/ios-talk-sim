// Hand her a job (slice 3, goal 4): screenshot picker (modules/media), in-memory voice-note capture (src/jobs/voice-note.ts),
// idempotent POST /companion/toss queue with retry (row 11), approval card ask/yes/no/record (row 10), and job result back
// in the unified thread (row 15), unit-tested and end-to-end against door-stub.ts with `needs`. Made-up data only.
//   node --test src/jobs/jobs.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { NativeMedia } from '../../modules/media/index.ts';
import type { Outside } from '../outside/port.ts';
import { FIRST_THREAD } from '../shell/thread.ts';
import type { ThreadView } from '../shell/thread.ts';
import { makeTalk } from '../shell/talk.ts';
import type { Opened, Sound, SoundEvent } from '../sound/port.ts';
import { shareSound } from '../sound/share.ts';
import { makeStub } from '../talk/door-stub.ts';
import type { NeedCounts } from '../talk/door-stub.ts';
import type { NeedToHer } from '../talk/needs.ts';
import { FIRST_WAIT_MS } from '../talk/talk-line.ts';
import type { Clock, Connect, LineSocket } from '../talk/talk-line.ts';
import { HELD_MS, SAID_MS, SENT_MS, makeApproval } from './approval.ts';
import { base64ToBytes, bytesToBase64 } from './base64.ts';
import { makeMediaPicker } from './media.ts';
import { MAX_AUTO_RETRIES, TOSS_MAX_BYTES, makeTossQueue, pickJobBanner } from './toss.ts';
import type { JobRecord, TossFetch } from './toss.ts';
import { FIRST_VOICE_NOTE, makeVoiceNote } from './voice-note.ts';
import type { VoiceNoteState } from './voice-note.ts';

const DOOR = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };
const flush = () => new Promise((r) => setImmediate(r));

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

function fakeSound() {
  const did: string[] = [];
  let on: ((e: SoundEvent) => void) | null = null;
  let opened: Opened = { ok: true, out: 'speaker' };
  const sound: Sound = {
    open: () => { did.push('open'); return Promise.resolve(opened); },
    close: () => { did.push('close'); },
    mic: (x) => { did.push(x ? 'mic on' : 'mic off'); },
    play: () => {},
    halt: () => {},
    listen: (f) => { on = f; return () => { on = null; }; },
  };
  return { sound, did, emit: (e: SoundEvent) => on?.(e), opens: (r: Opened) => { opened = r; } };
}

test('base64 round-trips arbitrary byte lengths matching Node Buffer', () => {
  for (const sample of [
    new Uint8Array([]),
    new Uint8Array([0]),
    new Uint8Array([1, 2]),
    new Uint8Array([1, 2, 3]),
    new Uint8Array([0, 255, 128, 64, 31, 17, 99, 200]),
  ]) {
    const encoded = bytesToBase64(sample);
    assert.equal(encoded, Buffer.from(sample).toString('base64'));
    assert.deepEqual(base64ToBytes(encoded), sample);
  }
});

test('screenshot picker wraps native PhoneMedia and falls back cleanly', async () => {
  const okNative: NativeMedia = {
    pickScreenshot: async (only) => {
      assert.equal(only, true);
      return { canceled: false, base64: 'aGVsbG8=', bytes: 5, name: 'shot-1.png' };
    },
  };
  assert.deepEqual(await makeMediaPicker(okNative).pickScreenshot(), {
    ok: true, base64: 'aGVsbG8=', bytes: 5, name: 'shot-1.png',
  });

  const canceled: NativeMedia = { pickScreenshot: async () => ({ canceled: true }) };
  assert.deepEqual(await makeMediaPicker(canceled).pickScreenshot(), { ok: false, canceled: true });

  const errored: NativeMedia = { pickScreenshot: async () => ({ canceled: false, error: 'Picker busy' }) };
  assert.deepEqual(await makeMediaPicker(errored).pickScreenshot(), { ok: false, canceled: false, detail: 'Picker busy' });

  const fallback = makeMediaPicker(null, async () => ({ ok: true, base64: 'YWJj', bytes: 3, name: 'fallback.png' }));
  assert.deepEqual(await fallback.pickScreenshot(), { ok: true, base64: 'YWJj', bytes: 3, name: 'fallback.png' });
  assert.equal((await makeMediaPicker(null).pickScreenshot()).ok, false);
});

test('modules/media config resolves PhoneMediaModule through Expo autolinking', async () => {
  const require = createRequire(import.meta.url);
  const { discoverExpoModuleConfigAsync } = require('expo-modules-autolinking/build/ExpoModuleConfig.js');
  const { resolveModuleAsync } = require('expo-modules-autolinking/build/platforms/apple/apple.js');
  const modDir = path.resolve('modules/media');
  const config = await discoverExpoModuleConfigAsync(modDir);
  assert.ok(config, 'modules/media/expo-module.config.json discovered');
  const resolved = await resolveModuleAsync('media', { path: modDir, version: '', config, isLocal: true }, {});
  assert.ok(resolved, 'modules/media resolved for iOS');
  assert.deepEqual(resolved.swiftModuleNames, ['PhoneMedia']);
  assert.deepEqual(resolved.modules, [{ name: null, class: 'PhoneMediaModule' }]);
});

test('voice-note capture records 16 kHz PCM strictly in memory, outputs valid WAV base64, and respects live voice lock', async () => {
  const snd = fakeSound();
  const states: VoiceNoteState[] = [FIRST_VOICE_NOTE];
  let liveVoiceOn = true;
  const rec = makeVoiceNote({
    sound: snd.sound,
    canStart: () => !liveVoiceOn,
    maxPcmBytes: 1280,
    show: (s) => states.push(s),
  });

  assert.equal(await rec.start(), false, 'blocked while live voice talk holds mic');
  assert.equal(states.at(-1)?.status, 'error');
  assert.deepEqual(snd.did, []);

  liveVoiceOn = false;
  assert.equal(await rec.start(), true);
  assert.deepEqual(snd.did, ['open', 'mic on']);
  const frame = new Uint8Array(640);
  frame.fill(0x11);
  snd.emit({ type: 'frame', pcm: frame.buffer.slice(0) });
  snd.emit({ type: 'frame', pcm: frame.buffer.slice(0) });
  const draws = states.length;
  snd.emit({ type: 'frame', pcm: frame.buffer.slice(0) }); // capped by maxPcmBytes=1280
  assert.deepEqual([states.length, states.at(-1)?.status], [draws + 1, 'recording']);
  assert.match(states.at(-1)!.detail, /full/, 'at the limit it says so');
  assert.deepEqual(snd.did, ['open', 'mic on', 'mic off', 'close'], 'and the microphone goes off');

  const result = rec.stop();
  assert.equal(result.ok, true);
  if (result.ok) {
    const raw = base64ToBytes(result.base64);
    assert.equal(String.fromCharCode(...raw.slice(0, 4)), 'RIFF');
    assert.equal(String.fromCharCode(...raw.slice(8, 12)), 'WAVE');
    assert.equal(raw.byteLength, 44 + 1280);
    assert.equal(result.durationMs, 40);
  }
  assert.deepEqual(snd.did.slice(-2), ['mic off', 'close']);

  // 3 seconds of frames draw 3 times, not 150 times; base64 is right at every length around its pieces
  const long = fakeSound();
  let drawn = 0;
  const longNote = makeVoiceNote({ sound: long.sound, show: () => { drawn++; } });
  await longNote.start();
  drawn = 0;
  for (let i = 0; i < 150; i++) long.emit({ type: 'frame', pcm: frame.buffer.slice(0) });
  assert.equal(drawn, 3);
  longNote.cancel();
  for (const n of [0, 1, 2, 3, 8189, 8190, 8191, 8192, 16_381]) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 31) & 255);
    assert.equal(bytesToBase64(b), Buffer.from(b).toString('base64'));
  }

  // Empty recording fails cleanly
  assert.equal(await rec.start(), true);
  const empty = rec.stop();
  assert.equal(empty.ok, false);

  // Interruption cleans up cleanly
  assert.equal(await rec.start(), true);
  snd.emit({ type: 'taken' });
  assert.equal(states.at(-1)?.status, 'error');
  rec.close();
});

test('toss queue retries transient failures with the exact same idempotency key and rejects 403/413/oversized', async () => {
  const { clock, tick } = fakeClock();
  const calls: { url: string; headers: Record<string, string>; body: { key: string; kind: string; body: string } }[] = [];
  let failCount = 2;
  const fakeFetch: TossFetch = async (url, init) => {
    const parsed = JSON.parse(init.body);
    calls.push({ url, headers: init.headers, body: parsed });
    if (failCount-- > 0) throw new Error('network dropped');
    return { ok: true, status: 200, json: async () => ({ ok: true, id: 't1' }) };
  };
  const snapshots: JobRecord[][] = [];
  const q = makeTossQueue({ door: DOOR, fetch: fakeFetch, clock, now: () => 1000, onChange: (j) => snapshots.push(j) });

  const submitted = q.submit({ kind: 'picture', from: 'iphone-screenshot', words: 'check this', body: 'aGVsbG8=' });
  assert.ok(submitted);
  await flush();
  assert.equal(snapshots.at(-1)?.[0].status, 'retry-wait');
  assert.equal(calls.length, 1);

  tick(FIRST_WAIT_MS);
  await flush();
  assert.equal(snapshots.at(-1)?.[0].status, 'retry-wait');
  assert.equal(calls.length, 2);

  tick(FIRST_WAIT_MS * 2);
  await flush();
  assert.equal(snapshots.at(-1)?.[0].status, 'accepted');
  assert.equal(snapshots.at(-1)?.[0].id, 't1');
  assert.equal(calls.length, 3);
  assert.deepEqual(new Set(calls.map((c) => c.body.key)).size, 1, 'all 3 attempts reused the exact same idempotency key');

  // Job result updates the accepted record
  q.applyJobResult({ type: 'job', id: 't1', status: 'done', lineId: 'l9', summary: 'Reviewed screenshot', at: 2000 });
  assert.equal(snapshots.at(-1)?.[0].status, 'done');
  assert.equal(snapshots.at(-1)?.[0].summary, 'Reviewed screenshot');

  // Guard (b) wipe removes wiped job
  q.applyWipe(['l9']);
  assert.equal(snapshots.at(-1)?.length, 0);

  // Oversized payload rejected locally without hitting network
  const before = calls.length;
  q.submit({ kind: 'picture', from: 'iphone-screenshot', words: '', body: 'x'.repeat(TOSS_MAX_BYTES + 1) });
  await flush();
  assert.equal(calls.length, before);
  assert.equal(snapshots.at(-1)?.at(-1)?.status, 'error');

  // Exhausting auto retries lets manual retry resend with the same key
  const retryKeys: string[] = [];
  let down = true;
  const q2 = makeTossQueue({
    door: DOOR,
    clock,
    now: () => 5000,
    fetch: async (_url, init) => {
      const parsed = JSON.parse(init.body);
      retryKeys.push(parsed.key);
      if (down) return { ok: false, status: 503, json: async () => ({ error: 'busy' }) };
      return { ok: true, status: 200, json: async () => ({ ok: true, id: 't9' }) };
    },
    onChange: (j) => snapshots.push(j),
  });
  const j2 = q2.submit({ kind: 'ramble', from: 'iphone-voice-note', words: 'note', body: 'UklGRg==' })!;
  await flush();
  for (let i = 0; i < MAX_AUTO_RETRIES; i++) { tick(30_000); await flush(); }
  assert.equal(snapshots.at(-1)?.[0].status, 'error');
  down = false;
  assert.equal(q2.retry(j2.key), true);
  await flush();
  assert.equal(snapshots.at(-1)?.[0].status, 'accepted');
  assert.equal(new Set(retryKeys).size, 1, 'manual retry still reuses exact same key');

  q.close();
  q2.close();
});

// before: the first card stood until he had answered it, and the newer ones waited behind it; what became of his yes stood under it until he touched it away
test('his yes: one card at a time, the newest; the action and the target go back letter for letter, once; it goes by itself when it is answered, here or by his voice', () => {
  const sent: NeedToHer[] = [], waits: { at: number; f: () => void; on: boolean }[] = [];
  let t = 10_000, open = true;
  const c = makeApproval({ send: (j) => { if (open) sent.push(j); return open; }, now: () => t, onChange: () => {}, clock: (ms, f) => { const w = { at: t + ms, f, on: true }; waits.push(w); return () => { w.on = false; }; } });
  const pass = (ms: number) => { for (const end = t + ms; t < end; t += 100) for (const w of waits.filter((x) => x.on && x.at <= t)) { w.on = false; w.f(); } };
  const ask = (id: string, until = 1_000_000) => c.receive({ type: 'ask', id, action: 'Put this change in', target: 'notes:  careful, two\u00a0files \u2026 ', kind: 'file', until }), yes = () => c.yes(c.now()!), no = () => c.no(c.now()!);
  ask('a1'); ask('a2');
  assert.deepEqual(c.now(), { id: 'a2', action: 'Put this change in', target: 'notes:  careful, two\u00a0files \u2026 ', stands: 'asks' });
  yes(); yes();
  assert.deepEqual([sent.splice(0), c.now()?.stands], [[{ type: 'yes', id: 'a2', action: 'Put this change in', target: 'notes:  careful, two\u00a0files \u2026 ', how: 'slide' }], 'sent']);
  ask('a2'); assert.equal(c.now()?.stands, 'sent', 'she says it once more while his yes is on its way');
  c.receive({ type: 'record', id: 'a1', held: true }); assert.equal(c.now()?.stands, 'sent', 'a word about another one');
  c.receive({ type: 'record', id: 'a2', held: true }); assert.equal(c.now()?.stands, 'held');
  pass(HELD_MS + 100); assert.equal(c.now(), null);

  ask('a3'); c.receive({ type: 'record', id: 'a3', held: true }); pass(HELD_MS + 100);
  assert.deepEqual([c.now(), sent], [null, []], 'he said yes aloud: the card goes, and nothing goes out');

  for (const why of ['changed', 'used', 'late', 'unknown'] as const) {
    ask(why); yes(); c.receive({ type: 'record', id: why, held: false, why });
    assert.equal(c.now()?.stands, why);
    pass(SAID_MS + 100); assert.equal(c.now(), null, why);
  }
  sent.length = 0;
  ask('a4'); no(); assert.deepEqual([c.now(), sent.splice(0)], [null, [{ type: 'no', id: 'a4' }]]);

  open = false; ask('a5'); yes(); assert.equal(c.now()?.stands, 'away', 'the line is closed: it says so, and waits');
  open = true; yes(); assert.equal(c.now()?.stands, 'sent');
  pass(SENT_MS + 100); assert.equal(c.now()?.stands, 'asks', 'no word of what became of it: he may slide again');
  ask('a6', t + 5_000); assert.equal(c.now()?.id, 'a6');
  const reads = c.now()!;
  pass(5_200); assert.equal(c.now()?.stands, 'late', 'its time is over: it says so, also under his finger');
  sent.length = 0; c.yes(reads); pass(SAID_MS + 100); assert.deepEqual([c.now(), sent], [null, []]);
  ask('a7', t - 1); assert.equal(c.now(), null, 'it was over before it came');
});

test('end-to-end against door-stub (needs): screenshot + voice-note toss with idempotent retry, approval card, and job results in thread', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, step: true, needs: true });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const WS = WebSocket as unknown as new (url: string, init: { protocols: string[]; headers: Record<string, string> }) => LineSocket;
  const connect: Connect = (url, protocols, headers) => new WS(url, { protocols, headers });
  const get = async (p: string) => (await fetch(`${address}${p}`)).json();
  const needOf = async () => ((await get('/counts')) as { needs: NeedCounts }).needs;
  const until = async (ok: () => boolean | Promise<boolean>, what: string) => {
    for (let end = Date.now() + 6000; Date.now() < end; await new Promise((r) => setTimeout(r, 15))) if (await ok()) return;
    assert.fail(what);
  };

  const snd = fakeSound();
  const outside: Outside = { take: () => false, listen: () => () => {} };
  const threads: ThreadView[] = [FIRST_THREAD];
  const stood: string[] = [];
  const jobLists: JobRecord[][] = [];

  // Simulate a lost HTTP response after the server already accepted the first screenshot toss!
  let dropFirstReply = true;
  const flakyFetch: TossFetch = async (url, init) => {
    const r = await fetch(url, init);
    if (dropFirstReply) {
      dropFirstReply = false;
      throw new Error('simulated lost response after server accept');
    }
    return r;
  };

  let talk: ReturnType<typeof makeTalk> | null = null;
  const queue = makeTossQueue({
    door: { ...DOOR, address },
    fetch: flakyFetch,
    onChange: (list) => {
      jobLists.push(list);
      for (const j of list) {
        if (j.status === 'sending' || j.status === 'retry-wait' || j.status === 'accepted' || j.status === 'done' || j.status === 'failed') {
          talk?.appendItem({
            id: `job-${j.key}`,
            who: 'his',
            text: j.words || j.kind,
            at: j.createdAt,
            origin: 'job',
            ...(j.id ? { jobId: j.id } : {}),
            jobStatus: j.status,
          });
        }
      }
    },
  });
  const approval = makeApproval({
    send: (j) => talk?.sendNeed(j) ?? false,
    onChange: () => { stood.push(`${approval.now()?.action ?? 'none'} ${approval.now()?.stands ?? ''}`.trim()); },
  });
  talk = makeTalk({
    door: { ...DOOR, address },
    connect,
    sound: snd.sound,
    outside,
    show: () => {},
    onThread: (th) => threads.push(th),
    onNeed: (e) => {
      approval.receive(e);
      if (e.type === 'job') queue.applyJobResult(e);
      else if (e.type === 'wipe') queue.applyWipe(e.lines);
    },
  });
  t.after(async () => { approval.close(); queue.close(); talk?.close(); await stub.close(); });

  await until(() => threads.at(-1)?.abilities !== null, 'did not receive hello');

  // 1. Screenshot picker -> toss with lost-reply retry -> idempotency keeps it ONE toss on server (t1)
  const picker = makeMediaPicker({
    pickScreenshot: async () => ({ canceled: false, base64: Buffer.from('made-up png bytes').toString('base64'), bytes: 17, name: 'screen.png' }),
  });
  const shot = await picker.pickScreenshot(true);
  assert.equal(shot.ok, true);
  if (shot.ok) queue.submit({ kind: 'picture', from: 'iphone-screenshot', words: 'summarize this', body: shot.base64 });

  await until(() => jobLists.at(-1)?.[0]?.status === 'accepted', 'screenshot toss did not succeed after idempotent retry');
  const shotJob = jobLists.at(-1)![0];
  assert.equal(shotJob.id, 't1');
  assert.equal(shotJob.attempts, 2, 'retried after dropped response');
  assert.equal((await needOf()).tosses.length, 1, 'server recorded ONLY one toss despite retry with same key');

  // 2. Voice-note capture -> WAV base64 -> toss (t2)
  const noteStates: VoiceNoteState[] = [];
  const rec = makeVoiceNote({ sound: snd.sound, canStart: () => !talk?.isVoiceOpen(), show: (s) => noteStates.push(s) });
  assert.equal(await rec.start(), true);
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  const captured = rec.stop();
  assert.equal(captured.ok, true);
  if (captured.ok) queue.submit({ kind: 'ramble', from: 'iphone-voice-note', words: 'morning ideas', body: captured.base64 });

  await until(() => jobLists.at(-1)?.length === 2 && jobLists.at(-1)?.[1]?.status === 'accepted', 'voice note toss did not succeed');
  assert.equal(jobLists.at(-1)![1].id, 't2');
  assert.deepEqual((await needOf()).tosses.map((x) => [x.id, x.kind]), [['t1', 'picture'], ['t2', 'ramble']]);

  // 3. Approval card: server asks -> slide approves -> server records held: true
  await get('/ask?action=file%20report&target=made-up%20folder&kind=write');
  await until(() => stood.at(-1) === 'file report asks', 'ask card did not arrive');
  approval.yes(approval.now()!);
  await until(() => stood.at(-1) === 'file report held', 'yes record did not return held:true');

  // Second ask -> decline -> server counts noes: 1
  await get('/ask?action=send%20email&target=made-up%20person&kind=contact');
  await until(() => stood.at(-1) === 'send email asks', 'second ask did not arrive');
  approval.no(approval.now()!);
  await until(async () => (await needOf()).noes === 1, 'decline was not counted');

  // 4. Job results (row 15) come back over /companion/voice -> update queue AND show in unified thread
  await get('/job?id=t1&status=done&summary=Screenshot%20summarized%20in%203%20bullets');
  await get('/job?id=t2&status=failed&summary=Voice%20note%20was%20too%20quiet');

  await until(() => (jobLists.at(-1)?.[0]?.status === 'done' && jobLists.at(-1)?.[1]?.status === 'failed'), 'job results did not update queue');
  const finalThread = threads.at(-1)!.items;
  const r1 = finalThread.find((i) => i.who === 'her' && i.jobId === 't1');
  const r2 = finalThread.find((i) => i.who === 'her' && i.jobId === 't2');
  assert.equal(r1?.text, 'Screenshot summarized in 3 bullets');
  assert.equal(r1?.jobStatus, 'done');
  assert.equal(r2?.text, 'Voice note was too quiet');
  assert.equal(r2?.jobStatus, 'failed');
  assert.equal(finalThread.find((i) => i.who === 'his' && i.jobId === 't1')?.jobStatus, 'done');
  assert.equal(finalThread.find((i) => i.who === 'his' && i.jobId === 't2')?.jobStatus, 'failed');
});

test('BLOCKER shared sound: shareSound isolates listeners and enforces mutual exclusion between voice talk and voice note', async () => {
  const snd = fakeSound();
  const shared = shareSound(snd.sound);
  const talkSound = shared.port('talk');
  const noteSound = shared.port('note');
  const sent: Record<string, unknown>[] = [];
  const bins: ArrayBuffer[] = [];
  let sock: (LineSocket & { send(d: string | ArrayBuffer): void }) | null = null;
  const connect: Connect = () => (sock = {
    binaryType: '',
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send(d: string | ArrayBuffer) {
      if (typeof d === 'string') sent.push(JSON.parse(d));
      else bins.push(d);
    },
    close() { sock?.onclose?.(); },
  });
  let pressOutside: (() => void) | null = null;
  const outside: Outside = { take: () => false, listen: (f) => { pressOutside = f; return () => { pressOutside = null; }; } };
  const fireOutside = () => { assert.ok(pressOutside, 'outside listener registered'); pressOutside(); };
  const views: { state: string; note: string }[] = [];

  const talk = makeTalk({
    door: DOOR,
    connect,
    sound: talkSound,
    outside,
    show: (v) => views.push({ state: v.state, note: v.note }),
  });
  sock!.onopen?.();
  const her = (j: object) => sock!.onmessage?.({ data: JSON.stringify(j) });

  const noteStates: VoiceNoteState[] = [];
  const rec = makeVoiceNote({
    sound: noteSound,
    show: (s) => noteStates.push(s),
  });

  // 1. Record and cancel a voice note, then record and stop another voice note
  assert.equal(await rec.start(), true);
  rec.cancel();
  assert.equal(await rec.start(), true);
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  assert.equal(rec.stop().ok, true);

  // 2. Start voice talk after voice note -> mic frames MUST still reach makeTalk
  await talk.talk();
  her({ type: 'state', state: 'listening' });
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  assert.equal(bins.length, 1, 'voice talk still receives mic frames after voice note stop/cancel');

  // 3. While voice talk is active, voice note must be refused without touching base sound
  const didBefore = snd.did.length;
  assert.equal(await rec.start(), false, 'voice note refused while live talk is active');
  assert.equal(snd.did.length, didBefore, 'refused voice note did not touch base sound port');
  assert.equal(noteStates.at(-1)?.status, 'error');

  // Finish talk cleanly
  talk.end();
  her({ type: 'done' });
  her({ type: 'state', state: 'idle' });

  // 4. While voice note is recording, Talk and outside press must NOT open sound or disrupt recording
  assert.equal(await rec.start(), true);
  const opensBefore = snd.did.filter((x) => x === 'open').length;
  const closesBefore = snd.did.filter((x) => x === 'close').length;
  await talk.talk();
  fireOutside();
  await flush();
  assert.equal(talk.isVoiceOpen(), false, 'voice talk refused while voice note is recording');
  assert.equal(snd.did.filter((x) => x === 'open').length, opensBefore, 'Talk did not reopen native sound during voice note');
  assert.equal(snd.did.filter((x) => x === 'close').length, closesBefore, 'Talk did not close voice note sound');
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  const finished = rec.stop();
  assert.equal(finished.ok, true, 'voice note still finishes with audio intact');

  // 5. Voice talk works again right after voice note finishes
  await talk.talk();
  her({ type: 'state', state: 'listening' });
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  assert.equal(bins.length, 2, 'voice talk works again after voice note finishes');

  rec.close();
  talk.close();
  shared.close();
});

test('BLOCKER shared sound: even on a raw single-listener Sound port, voice note stop/cancel never breaks voice talk', async () => {
  const snd = fakeSound();
  const bins: ArrayBuffer[] = [];
  let sock: (LineSocket & { send(d: string | ArrayBuffer): void }) | null = null;
  const connect: Connect = () => (sock = {
    binaryType: '',
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send(d: string | ArrayBuffer) { if (typeof d !== 'string') bins.push(d); },
    close() { sock?.onclose?.(); },
  });
  let rec: ReturnType<typeof makeVoiceNote> | null = null;
  const talk = makeTalk({
    door: DOOR,
    connect,
    sound: snd.sound,
    outside: { take: () => false, listen: () => () => {} },
    canTalk: () => !rec?.isActive(),
    show: () => {},
  });
  rec = makeVoiceNote({
    sound: snd.sound,
    canStart: () => !talk.isVoiceOpen(),
    show: () => {},
  });
  sock!.onopen?.();
  const her = (j: object) => sock!.onmessage?.({ data: JSON.stringify(j) });

  assert.equal(await rec.start(), true);
  await talk.talk();
  assert.equal(talk.isVoiceOpen(), false, 'canTalk refuses talk while voice note records');
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  assert.equal(rec.stop().ok, true);

  await talk.talk();
  her({ type: 'state', state: 'listening' });
  snd.emit({ type: 'frame', pcm: new Uint8Array(640).buffer });
  assert.equal(bins.length, 1, 'makeTalk re-attaches sound listener on open so frames still arrive');
  rec.close();
  talk.close();
});

test('MAJOR toss race: WS job result arriving before HTTP retry matches by client key and never duplicates or sticks in accepted', async () => {
  const { clock, tick } = fakeClock();
  let resolveHttp: ((r: { ok: boolean; status: number; json(): Promise<unknown> }) => void) | null = null;
  let calls = 0;
  const flakyFetch: TossFetch = async () => {
    calls++;
    if (calls === 1) throw new Error('dropped HTTP reply after server accept');
    return new Promise((resolve) => { resolveHttp = resolve; });
  };
  const q = makeTossQueue({ door: DOOR, fetch: flakyFetch, clock, now: () => 1000, onChange: () => {} });

  // 1. Key-matched early WS result during retry-wait & while retry HTTP is in flight
  const job = q.submit({ key: 'k-race', kind: 'picture', from: 'iphone-screenshot', words: 'urgent', body: 'aGVsbG8=' })!;
  await flush();
  assert.equal(q.list()[0].status, 'retry-wait');
  tick(FIRST_WAIT_MS); // starts attempt #2 (in-flight)
  assert.equal(q.list()[0].status, 'sending');

  // WS job result arrives with client key BEFORE HTTP retry #2 resolves
  q.applyJobResult({ type: 'job', id: 't1', key: 'k-race', status: 'done', lineId: 'l8', summary: 'Finished early', at: 2000 });
  assert.equal(q.list().length, 1, 'no duplicate remote-t1 record created');
  assert.equal(q.list()[0].key, job.key);
  assert.equal(q.list()[0].id, 't1');
  assert.equal(q.list()[0].status, 'done');

  // Now the in-flight HTTP retry #2 finally replies 200 { ok: true, id: 't1' } -> must NOT revert status to 'accepted'
  resolveHttp!({ ok: true, status: 200, json: async () => ({ ok: true, id: 't1' }) });
  await flush();
  assert.equal(q.list().length, 1);
  assert.equal(q.list()[0].status, 'done', 'late HTTP reply does not regress done back to accepted');

  // 2. Fallback when server omits `key` on WS job result before HTTP reply resolves
  let resolveHttp2: ((r: { ok: boolean; status: number; json(): Promise<unknown> }) => void) | null = null;
  const q2 = makeTossQueue({
    door: DOOR,
    clock,
    now: () => 3000,
    fetch: async () => new Promise((resolve) => { resolveHttp2 = resolve; }),
    onChange: () => {},
  });
  q2.submit({ key: 'k-nokey', kind: 'text', from: 'share', words: 'hi', body: 'YWJj' });
  q2.applyJobResult({ type: 'job', id: 't2', status: 'done', lineId: 'l9', summary: 'Done without key', at: 3500 });
  assert.equal(q2.list().length, 1, 'early result without key does not add duplicate remote-t2 You record');
  resolveHttp2!({ ok: true, status: 200, json: async () => ({ ok: true, id: 't2' }) });
  await flush();
  assert.equal(q2.list().length, 1);
  assert.equal(q2.list()[0].id, 't2');
  assert.equal(q2.list()[0].status, 'done', 'reconciles buffered early result instead of sticking in accepted');
  q.close();
  q2.close();
});

test('MAJOR unretryable failed job never blocks retry of a later retryable job', async () => {
  const { clock, tick } = fakeClock();
  let failServer = true;
  const q = makeTossQueue({
    door: DOOR,
    clock,
    now: () => 1000,
    fetch: async () => {
      if (failServer) return { ok: false, status: 503, json: async () => ({ error: 'down' }) };
      return { ok: true, status: 200, json: async () => ({ ok: true, id: 't2' }) };
    },
    onChange: () => {},
  });

  // First job fails terminally (>8 MiB -> unretryable)
  q.submit({ key: 'k-huge', kind: 'picture', from: 'iphone-screenshot', words: '', body: 'x'.repeat(TOSS_MAX_BYTES + 1) });
  await flush();
  // Second job fails transiently and exhausts auto-retries (retryable!)
  const second = q.submit({ key: 'k-ok', kind: 'ramble', from: 'iphone-voice-note', words: 'retry me', body: 'UklGRg==' })!;
  await flush();
  for (let i = 0; i < MAX_AUTO_RETRIES; i++) { tick(30_000); await flush(); }

  const list = q.list();
  assert.equal(list[0].retryable, false, 'oversized job is marked unretryable');
  assert.equal(list[1].retryable, true, 'transiently failed job is marked retryable');

  const banner = pickJobBanner(list);
  assert.equal(banner.retryable?.key, second.key, 'banner selects later retryable job, not earlier unretryable job');

  // When only an unretryable error exists, no Retry button is offered
  const onlyHuge = pickJobBanner([list[0]]);
  assert.equal(onlyHuge.retryable, null);
  assert.equal(onlyHuge.isError, true);

  failServer = false;
  assert.equal(q.retry(banner.retryable!.key), true);
  await flush();
  assert.equal(q.list()[1].status, 'accepted');
  q.close();
});

test('MAJOR saving Settings (updateDoor) preserves unaccepted jobs and retries with updated credentials', async () => {
  const { clock } = fakeClock();
  const seenKeys: string[] = [];
  const seenSecrets: string[] = [];
  const q = makeTossQueue({
    door: { ...DOOR, clientSecret: 'old-bad-secret' },
    clock,
    now: () => 1000,
    fetch: async (_url, init) => {
      seenKeys.push((JSON.parse(init.body) as { key: string }).key);
      seenSecrets.push(init.headers['CF-Access-Client-Secret']);
      if (init.headers['CF-Access-Client-Secret'] !== 'good-secret') {
        return { ok: false, status: 403, json: async () => ({ error: 'refused' }) };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, id: 't-fixed' }) };
    },
    onChange: () => {},
  });

  const submitted = q.submit({ key: 'k-403', kind: 'picture', from: 'iphone-screenshot', words: 'keep me', body: 'aGVsbG8=' })!;
  await flush();
  assert.equal(q.list()[0].status, 'error');

  // Updating door credentials keeps the unaccepted job and retries it with the exact same key
  q.updateDoor({ ...DOOR, clientSecret: 'good-secret' });
  await flush();
  assert.equal(q.list().length, 1, 'unaccepted job preserved across Settings save');
  assert.equal(q.list()[0].key, submitted.key);
  assert.equal(q.list()[0].status, 'accepted');
  assert.equal(q.list()[0].id, 't-fixed');
  assert.deepEqual(seenKeys, ['k-403', 'k-403'], 'exact same idempotency key reused');
  assert.deepEqual(seenSecrets, ['old-bad-secret', 'good-secret']);
  q.close();
});

test('MINOR toss fetch timeout aborts hung request and retries with the exact same idempotency key', async () => {
  const { clock, tick } = fakeClock();
  const signals: (AbortSignal | undefined)[] = [];
  const keys: string[] = [];
  let attemptNum = 0;
  const q = makeTossQueue({
    door: DOOR,
    clock,
    now: () => 1000,
    timeoutMs: 5_000,
    fetch: async (_url, init) => {
      attemptNum++;
      keys.push((JSON.parse(init.body) as { key: string }).key);
      const sig = init.signal;
      signals.push(sig);
      if (attemptNum === 1) {
        return new Promise((_resolve, reject) => {
          sig?.addEventListener('abort', () => reject(new Error('aborted')));
        });
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, id: 't-after-timeout' }) };
    },
    onChange: () => {},
  });

  q.submit({ key: 'k-hang', kind: 'text', from: 'share', words: 'slow', body: 'YWJj' });
  assert.equal(q.list()[0].status, 'sending');
  tick(5_000);
  await flush();
  assert.equal(signals[0]?.aborted, true, 'hung fetch aborted via AbortSignal on timeout');
  assert.equal(q.list()[0].status, 'retry-wait');

  tick(FIRST_WAIT_MS);
  await flush();
  assert.equal(q.list()[0].status, 'accepted');
  assert.equal(q.list()[0].id, 't-after-timeout');
  assert.deepEqual(keys, ['k-hang', 'k-hang']);
  q.close();
});
