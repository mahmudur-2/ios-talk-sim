// Unified thread (slice 1, goal 1): scrollable typed + spoken turns together, history pagination (row 12),
// wipe + dropped acknowledgement (row 13, guard (b)), always-shown way-back (row 9, guard (a)), and
// 12-hour US Eastern timestamps (src/time/eastern.ts). Unit tests + end-to-end against door-stub.ts with `needs`.
// Made-up data only.
//   node --test src/shell/thread.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Outside } from '../outside/port.ts';
import type { Opened, Sound, SoundEvent } from '../sound/port.ts';
import { H1, HISTORY, S1, S2, makeStub } from '../talk/door-stub.ts';
import type { NeedCounts } from '../talk/door-stub.ts';
import { FIRST_WAIT_MS } from '../talk/talk-line.ts';
import type { Clock, Connect, LineSocket, Piece } from '../talk/talk-line.ts';
import { makeTalk } from './talk.ts';
import type { View } from './talk.ts';
import {
  FIRST_THREAD,
  applyWipe,
  callWayBack,
  canShow,
  formatDayHeading,
  formatStamp,
  formatTime,
  mergeHistory,
  oldestHistoryId,
  shouldScrollToEnd,
} from './thread.ts';
import type { ThreadView, WayBackFetch } from './thread.ts';

const DOOR = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };

function fakeSound() {
  const plays: Piece[] = [];
  let on: ((e: SoundEvent) => void) | null = null;
  const opened: Opened = { ok: true, out: 'speaker' };
  const sound: Sound = {
    open: () => Promise.resolve(opened),
    close: () => {},
    mic: () => {},
    play: (p) => { plays.push(p); },
    halt: () => {},
    listen: (f) => { on = f; return () => { on = null; }; },
  };
  return { sound, plays, emit: (e: SoundEvent) => on?.(e) };
}

test('timestamps format through eastern() in 12-hour US Eastern time, month first, never 24-hour', () => {
  // 2026-01-01T18:30:00Z = 1:30 PM EST; 2026-07-04T03:05:00Z = July 3, 11:05 PM EDT
  const winter = Date.UTC(2026, 0, 1, 18, 30);
  const summer = Date.UTC(2026, 6, 4, 3, 5);
  assert.equal(formatTime(winter), '1:30 PM');
  assert.equal(formatStamp(winter), 'January 1, 1:30 PM');
  assert.equal(formatDayHeading(winter), 'Thu, January 1');
  assert.equal(formatTime(summer), '11:05 PM');
  assert.equal(formatStamp(summer), 'July 3, 11:05 PM');
  assert.equal(formatDayHeading(summer), 'Fri, July 3');
});

test('guard (a): way-back is always shown even with no abilities list; other controls require hello', () => {
  assert.equal(canShow('way-back', { abilities: null }), true);
  assert.equal(canShow('way-back', { abilities: [] }), true);
  assert.equal(canShow('way-back', { abilities: ['talk'] }), true);
  assert.equal(canShow('deeper', { abilities: null }), false);
  assert.equal(canShow('deeper', { abilities: ['talk'] }), false);
  assert.equal(canShow('deeper', { abilities: ['talk', 'deeper'] }), true);
});

test('mergeHistory and applyWipe keep oldest-first order, deduplicate, and never resurrect wiped lines', () => {
  const initial = mergeHistory([], HISTORY.slice(4), new Set());
  assert.deepEqual(initial.map((i) => i.id), ['l5', 'l6', 'l7']);
  assert.equal(oldestHistoryId(initial), 'l5');

  const withLive = [
    ...initial,
    { id: 'live-1', who: 'his' as const, text: 'typed turn', at: Date.UTC(2026, 0, 2, 14, 0), origin: 'typed' as const },
  ];
  const paged = mergeHistory(withLive, HISTORY.slice(1, 4), new Set(['l3']));
  assert.deepEqual(paged.map((i) => i.id), ['l2', 'l4', 'l5', 'l6', 'l7', 'live-1']);

  const afterSome = applyWipe(paged, ['l5', 'live-1']);
  assert.deepEqual(afterSome.map((i) => i.id), ['l2', 'l4', 'l6', 'l7']);
  assert.deepEqual(applyWipe(afterSome, 'all'), []);
});

test('a fresh history: a live turn that she has not written down yet stays, one that her history has reached goes, and nothing shows twice', () => {
  const live = (id: string, who: 'his' | 'her', text: string, at: number) => ({ id, who, text, at, origin: 'spoken' as const });
  const items = [live('live-1', 'his', 'made-up old', 100), live('live-2', 'her', 'a cut answer', 110), live('live-3', 'his', 'made-up new', 300)];
  const line = (id: string, who: 'his' | 'her', text: string, at: number) => ({ id, who, text, at });
  const opts = { replaceProvisional: true, resetOnGap: true };
  const one = mergeHistory(items, [line('1', 'his', 'made-up old', 200), line('1a', 'her', 'a cut answer, whole', 200)], new Set(), opts);
  assert.deepEqual(one.map((i) => i.text), ['made-up old', 'a cut answer, whole', 'made-up new']);
  const two = mergeHistory(one, [line('1a', 'her', 'a cut answer, whole', 200), line('2', 'his', 'made-up new', 299)], new Set(), opts);
  assert.deepEqual(two.map((i) => i.id), ['1', '1a', '2'], 'the same words count as the same line, also when the clocks differ a little');
});

test('callWayBack sends POST /companion/way-back with CF-Access headers and handles errors cleanly', async () => {
  const calls: { url: string; method: string; headers: Record<string, string> }[] = [];
  const okFetch: WayBackFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers });
    return { ok: true, status: 202, json: async () => ({ ok: true, from: 'b', to: 'a' }) };   // as her server answers
  };
  const ok = await callWayBack(DOOR, okFetch);
  assert.equal(ok.status, 'ok');
  assert.deepEqual(calls, [{
    url: 'https://door.example/companion/way-back',
    method: 'POST',
    headers: { 'CF-Access-Client-Id': DOOR.clientId, 'CF-Access-Client-Secret': DOOR.clientSecret },
  }]);

  assert.equal((await callWayBack({ ...DOOR, address: 'http://door.example' }, okFetch)).status, 'error');
  assert.equal((await callWayBack(DOOR, async () => ({ ok: false, status: 403, json: async () => ({ error: 'refused' }) }))).detail, 'Her door refused the way-back request.');
  assert.equal((await callWayBack(DOOR, async () => ({ ok: false, status: 404, json: async () => ({ error: 'not found' }) }))).detail, 'Way back is not ready on her server yet.');
  assert.match((await callWayBack(DOOR, async () => { throw new Error('offline'); })).detail, /offline/);
});

test('the way back counts as sent only when home itself says so: a gate that leads a wrong key to its login page has taken nothing', async (t) => {
  // before: any page that answered was a yes. A phone's fetch follows the gate to that page, and she said "Sent." of a wish that had never reached home
  const gate = http.createServer((req, res) => {
    if (req.url === '/login') res.writeHead(200, { 'content-type': 'text/html' }).end('<html>Sign in</html>'); else res.writeHead(302, { location: '/login' }).end();
  });
  await new Promise<void>((r) => gate.listen(0, '127.0.0.1', () => r()));
  t.after(() => { gate.close(); gate.closeAllConnections(); });
  const led = await callWayBack({ ...DOOR, address: `http://127.0.0.1:${(gate.address() as AddressInfo).port}` });
  assert.deepEqual(led, { status: 'error', detail: 'Her door refused the way-back request.' });
  assert.equal((await callWayBack(DOOR, async () => ({ ok: true, status: 200, json: async () => ({ hello: 'there' }) }))).status, 'error', 'nor has a page of somebody else');
  assert.equal((await callWayBack(DOOR, async () => ({ ok: false, status: 401, json: async () => ({}) }))).detail, 'Her door refused the way-back request.', 'a gate says no with 401 too');
});

test('makeTalk unit: typed and spoken turns join history in one thread, pagination works, and wipe sends dropped', async () => {
  const sent: Record<string, unknown>[] = [];
  let sock: LineSocket | null = null;
  const connect: Connect = () => (sock = {
    binaryType: '',
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send(d: string) { sent.push(JSON.parse(d)); },
    close() { sock?.onclose?.(); },
  });
  const snd = fakeSound();
  const outside: Outside = { take: () => false, listen: () => () => {} };
  const views: View[] = [];
  const threads: ThreadView[] = [FIRST_THREAD];
  let clockNow = Date.UTC(2026, 0, 2, 15, 0);

  const talk = makeTalk({
    door: DOOR,
    connect,
    sound: snd.sound,
    outside,
    show: (v) => views.push(v),
    onThread: (t) => threads.push(t),
    now: () => (clockNow += 1000),
    historyLimit: 3,
  });

  sock!.onopen?.();
  const her = (j: object) => sock!.onmessage?.({ data: JSON.stringify(j) });

  // 1. Row 9 hello -> stores abilities & auto-requests history
  her({ type: 'hello', abilities: ['talk', 'deeper'] });
  assert.deepEqual(threads.at(-1)?.abilities, ['talk', 'deeper']);
  assert.deepEqual(sent.at(-1), { type: 'history', limit: 3 });

  // 2. Row 12 history page + loadEarlier
  her({ type: 'history', lines: HISTORY.slice(4), more: true });
  assert.deepEqual(threads.at(-1)?.items.map((i) => i.id), ['l5', 'l6', 'l7']);
  assert.equal(threads.at(-1)?.more, true);

  assert.equal(talk.loadEarlier(), true);
  assert.deepEqual(sent.at(-1), { type: 'history', before: 'l5', limit: 3 });
  her({ type: 'history', lines: HISTORY.slice(1, 4), more: false });
  assert.deepEqual(threads.at(-1)?.items.map((i) => i.id), ['l2', 'l3', 'l4', 'l5', 'l6', 'l7']);
  assert.equal(talk.loadEarlier(), false, 'no more pages');

  // 3. Standalone typed turn joins the same thread
  assert.equal(talk.send('check the kiln'), true);
  her({ type: 'state', state: 'listening' });
  her({ type: 'heard', text: 'check the kiln' });
  her({ type: 'state', state: 'thinking' });
  her({ type: 'sentence', id: 1, text: S1, filler: false });
  her({ type: 'sentence', id: 2, text: 'Ready soon.', filler: false });
  her({ type: 'done', model: 'made-up-model' });
  her({ type: 'state', state: 'idle' });

  // 4. Spoken turn joins right after the typed turn
  await talk.talk();
  her({ type: 'state', state: 'listening' });
  her({ type: 'heard', text: H1 });
  her({ type: 'state', state: 'thinking' });
  her({ type: 'sentence', id: 1, text: 'All clear.', filler: false });
  her({ type: 'done' });
  her({ type: 'state', state: 'idle' });
  talk.end();

  const items = threads.at(-1)!.items;
  assert.deepEqual(
    items.slice(-4).map((i) => [i.who, i.origin, i.text]),
    [
      ['his', 'typed', 'check the kiln'],
      ['her', 'typed', `${S1} Ready soon.`],
      ['his', 'spoken', H1],
      ['her', 'spoken', 'All clear.'],
    ],
  );
  assert.equal(items.at(-3)?.pending, false);
  assert.equal(items.at(-3)?.model, 'made-up-model');

  // 5. Row 13 wipe specific lines -> dropped from memory and acknowledged with { type: 'dropped', id }
  her({ type: 'wipe', id: 'w1', lines: ['l4', 'l6'] });
  assert.deepEqual(sent.at(-1), { type: 'dropped', id: 'w1' });
  assert.equal(threads.at(-1)?.items.some((i) => i.id === 'l4' || i.id === 'l6'), false);

  // 6. Row 13 wipe all -> thread and live screen emptied, acknowledged
  her({ type: 'wipe', id: 'w2', lines: 'all' });
  assert.deepEqual(sent.at(-1), { type: 'dropped', id: 'w2' });
  assert.deepEqual(threads.at(-1)?.items, []);
  assert.deepEqual([views.at(-1)?.his, views.at(-1)?.her], ['', []]);
  talk.close();
});

test('end-to-end against door-stub (needs): history, typed + spoken turns, live & offline wipe, and always-shown way-back', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, needs: true });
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

  // Even when abilities list is empty, way-back remains shown (guard (a))
  await get('/abilities?list=');

  const openClient = () => {
    const snd = fakeSound();
    const views: View[] = [];
    const threads: ThreadView[] = [FIRST_THREAD];
    const outside: Outside = { take: () => false, listen: () => () => {} };
    const m = makeTalk({
      door: { ...DOOR, address },
      connect,
      sound: snd.sound,
      outside,
      show: (v) => views.push(v),
      onThread: (th) => threads.push(th),
      historyLimit: 3,
    });
    return { m, snd, views, threads };
  };

  const a = openClient();
  let b: ReturnType<typeof openClient> | null = null;
  t.after(async () => { a.m.close(); b?.m.close(); await stub.close(); });

  // 1. Connect receives hello ([]) and loads newest 3 history lines (l5..l7)
  await until(() => a.threads.at(-1)?.items.length === 3, 'initial history page did not load');
  assert.deepEqual(a.threads.at(-1)?.abilities, []);
  assert.equal(canShow('way-back', a.threads.at(-1)!), true, 'guard (a): way-back shown when abilities is empty');
  assert.deepEqual(a.threads.at(-1)?.items.map((i) => i.id), ['l5', 'l6', 'l7']);
  assert.equal(a.threads.at(-1)?.more, true);

  // 2. Paginate older history
  assert.equal(a.m.loadEarlier(), true);
  await until(() => a.threads.at(-1)?.items.length === 6, 'second history page did not load');
  assert.deepEqual(a.threads.at(-1)?.items.map((i) => i.id), ['l2', 'l3', 'l4', 'l5', 'l6', 'l7']);

  // 3. Always-shown way-back hits POST /companion/way-back
  const wb = await a.m.wayBack();
  assert.equal(wb.status, 'ok');
  assert.equal(((await get('/counts')) as { wayBacks: number }).wayBacks, 1);

  // 4. Standalone typed turn + spoken turn appear together in the thread
  assert.equal(a.m.send('typed question'), true);
  await until(() => a.threads.at(-1)!.items.some((i) => i.who === 'her' && i.origin === 'typed' && i.pending === false), 'typed turn did not finish');

  await a.m.talk();
  await until(() => a.views.at(-1)?.state === 'listening', 'voice turn did not listen');
  a.snd.emit({ type: 'frame', pcm: new ArrayBuffer(640) });
  a.m.talk(); // Done -> sends { type: 'end' }
  await until(() => a.threads.at(-1)!.items.some((i) => i.who === 'her' && i.origin === 'spoken' && i.pending === false), 'spoken turn did not finish');
  a.m.end();

  const tail = a.threads.at(-1)!.items.slice(-4);
  assert.deepEqual(tail.map((i) => [i.who, i.origin, i.text]), [
    ['his', 'typed', 'typed question'],
    ['her', 'typed', `${S1} ${S2}`],
    ['his', 'spoken', H1],
    ['her', 'spoken', `${S1} ${S2}`],
  ]);

  // 5. Live wipe drops l6 immediately and marks dropped on server
  await get('/wipe?lines=l6');
  await until(async () => (await needOf()).wipes[0]?.dropped === true, 'live wipe was not acknowledged');
  assert.equal(a.threads.at(-1)!.items.some((i) => i.id === 'l6'), false);

  // 6. Close client, run offline wipe=all, reconnect -> wiped immediately and dropped acknowledged
  a.m.close();
  await get('/wipe?lines=all');
  assert.equal((await needOf()).wipes[1]?.dropped, false);

  b = openClient();
  await until(async () => (await needOf()).wipes[1]?.dropped === true, 'offline wipe was not acknowledged on reconnect');
  await until(() => b!.threads.at(-1)?.loadingHistory === false && b!.threads.at(-1)?.abilities !== null, 'reconnect history did not settle');
  assert.deepEqual(b.threads.at(-1)?.items, []);
});

test('BLOCKER live turns & server ids: adopts server ids, targeted wipe drops live turns, and reconnect history never duplicates', async (t) => {
  // Part A: unit test with server-supplied lineId / hisLineId / herLineId AND without server IDs (provisional)
  let nowMs = 0;
  const timers: { at: number; f: () => void; on: boolean }[] = [];
  const clock: Clock = (ms, f) => { const w = { at: nowMs + ms, f, on: true }; timers.push(w); return () => { w.on = false; }; };
  const tick = (ms: number) => {
    const end = nowMs + ms;
    for (;;) {
      const next = timers.filter((w) => w.on && w.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      nowMs = next.at; next.on = false; next.f();
    }
    nowMs = end;
  };
  const sent: Record<string, unknown>[] = [];
  let sock: LineSocket | null = null;
  const connect: Connect = () => (sock = {
    binaryType: '',
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null,
    send(d: string) { sent.push(JSON.parse(d)); },
    close() { sock?.onclose?.(); },
  });
  const snd = fakeSound();
  const outside: Outside = { take: () => false, listen: () => () => {} };
  const views: View[] = [];
  const threads: ThreadView[] = [FIRST_THREAD];
  const talk = makeTalk({
    door: DOOR,
    connect,
    sound: snd.sound,
    outside,
    clock,
    show: (v) => views.push(v),
    onThread: (th) => threads.push(th),
    historyLimit: 10,
  });
  t.after(() => talk.close());

  sock!.onopen?.();
  const her = (j: object) => sock!.onmessage?.({ data: JSON.stringify(j) });
  her({ type: 'hello', abilities: ['talk'] });
  her({ type: 'history', lines: HISTORY.slice(5), more: true }); // l6, l7

  // Live turn WITH server IDs (l8 on heard, l9 on done)
  assert.equal(talk.send('server id turn'), true);
  her({ type: 'state', state: 'listening' });
  her({ type: 'heard', text: 'server id turn', lineId: 'l8' });
  her({ type: 'state', state: 'thinking' });
  her({ type: 'sentence', id: 1, text: S1, filler: false });
  her({ type: 'done', model: 'made-up-model', hisLineId: 'l8', herLineId: 'l9' });
  her({ type: 'state', state: 'idle' });

  const afterTurn = threads.at(-1)!.items;
  assert.deepEqual(afterTurn.map((i) => i.id), ['l6', 'l7', 'l8', 'l9'], 'live turn adopts server IDs l8 and l9');

  // Reconnect history containing l6..l9 must NOT duplicate l8 or l9
  sock!.onclose?.();
  tick(FIRST_WAIT_MS);
  sock!.onopen?.();
  her({ type: 'hello', abilities: ['talk'] });
  her({
    type: 'history',
    lines: [
      ...HISTORY.slice(5),
      { id: 'l8', who: 'his', text: 'server id turn', at: Date.UTC(2026, 0, 2, 10, 0) },
      { id: 'l9', who: 'her', text: S1, at: Date.UTC(2026, 0, 2, 10, 1), model: 'made-up-model' },
    ],
    more: true,
  });
  assert.deepEqual(threads.at(-1)!.items.map((i) => i.id), ['l6', 'l7', 'l8', 'l9'], 'reconnect history does not duplicate live turn');

  // Targeted wipe of live turn l8 removes it AND clears screen.his
  her({ type: 'wipe', id: 'w-live', lines: ['l8'] });
  assert.deepEqual(threads.at(-1)!.items.map((i) => i.id), ['l6', 'l7', 'l9']);
  assert.equal(views.at(-1)?.his, '', 'wiped live turn cleared from voice card display');
  assert.deepEqual(sent.at(-1), { type: 'dropped', id: 'w-live' });

  // Part B: live turn WITHOUT server IDs (provisional live-*) -> targeted wipe & reconnect still never miss or duplicate
  assert.equal(talk.send('provisional turn'), true);
  her({ type: 'state', state: 'listening' });
  her({ type: 'heard', text: 'provisional turn' });
  her({ type: 'state', state: 'thinking' });
  her({ type: 'sentence', id: 1, text: 'Reply without id.', filler: false });
  her({ type: 'done' });
  her({ type: 'state', state: 'idle' });
  assert.equal(threads.at(-1)!.items.some((i) => i.text === 'provisional turn'), true);

  // Targeted wipe for an unknown server ID l10 while provisional items exist -> drops provisional items before dropped ack
  her({ type: 'wipe', id: 'w-prov', lines: ['l10'] });
  assert.equal(threads.at(-1)!.items.some((i) => i.text === 'provisional turn'), false, 'unmatched targeted wipe drops provisional live turn');
  assert.deepEqual(sent.at(-1), { type: 'dropped', id: 'w-prov' });

  // Another provisional live turn, then reconnect with server history -> never duplicated
  assert.equal(talk.send('no-id reconnect'), true);
  her({ type: 'state', state: 'listening' });
  her({ type: 'heard', text: 'no-id reconnect' });
  her({ type: 'state', state: 'thinking' });
  her({ type: 'sentence', id: 1, text: 'No-id reply.', filler: false });
  her({ type: 'done' });
  her({ type: 'state', state: 'idle' });

  sock!.onclose?.();
  tick(FIRST_WAIT_MS);
  sock!.onopen?.();
  her({ type: 'hello', abilities: ['talk'] });
  her({
    type: 'history',
    lines: [
      ...HISTORY.slice(5),
      { id: 'l12', who: 'his', text: 'no-id reconnect', at: Date.UTC(2026, 0, 2, 11, 0) },
      { id: 'l13', who: 'her', text: 'No-id reply.', at: Date.UTC(2026, 0, 2, 11, 1) },
    ],
    more: true,
  });
  const texts = threads.at(-1)!.items.map((i) => i.text);
  assert.equal(texts.filter((x) => x === 'no-id reconnect').length, 1, 'provisional turn not duplicated after reconnect');
  assert.equal(texts.filter((x) => x === 'No-id reply.').length, 1, 'provisional reply not duplicated after reconnect');
});

test('BLOCKER end-to-end against door-stub (needs): live turn gets server IDs, targeted wipe removes it, and reconnect never duplicates', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, needs: true });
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
  const threads: ThreadView[] = [FIRST_THREAD];
  const m = makeTalk({
    door: { ...DOOR, address },
    connect,
    sound: snd.sound,
    outside: { take: () => false, listen: () => () => {} },
    show: () => {},
    onThread: (th) => threads.push(th),
    historyLimit: 10,
  });
  t.after(async () => { m.close(); await stub.close(); });

  await until(() => threads.at(-1)!.items.length === 7, 'initial 7 history lines loaded');
  assert.equal(m.send('live server id check'), true);
  await until(() => threads.at(-1)!.items.some((i) => i.who === 'her' && i.origin === 'typed' && i.pending === false), 'live turn finished');

  const liveHis = threads.at(-1)!.items.find((i) => i.text === 'live server id check');
  assert.ok(liveHis, 'live turn present');
  assert.equal(liveHis.id, 'l8', 'live turn received server ID l8 from stub');

  // Drop socket and let makeTalk reconnect -> l8/l9 must NOT duplicate
  await get('/drop');
  await until(() => threads.at(-1)!.loadingHistory === false && threads.at(-1)!.items.some((i) => i.id === 'l9'), 'reconnected history loaded');
  assert.equal(threads.at(-1)!.items.filter((i) => i.text === 'live server id check').length, 1, 'no duplicate after reconnect');

  // Targeted wipe of l8 removes it cleanly
  await get('/wipe?lines=l8');
  await until(async () => (await needOf()).wipes[0]?.dropped === true, 'wipe acknowledged');
  assert.equal(threads.at(-1)!.items.some((i) => i.id === 'l8' || i.text === 'live server id check'), false, 'targeted wipe removed live turn l8');
});

test('MAJOR Load earlier keeps scroll position (shouldScrollToEnd is false on prepend, true on initial load and appended items)', () => {
  const initial = mergeHistory([], HISTORY.slice(4), new Set()); // l5, l6, l7
  assert.equal(shouldScrollToEnd([], initial), true, 'scrolls to bottom on initial load');

  const afterEarlier = mergeHistory(initial, HISTORY.slice(1, 4), new Set()); // l2..l7 (prepended!)
  assert.equal(shouldScrollToEnd(initial, afterEarlier), false, 'does NOT scroll to bottom when Load earlier prepends older items');

  const afterNewTurn = [...afterEarlier, { id: 'l8', who: 'his' as const, text: 'new msg', at: Date.UTC(2026, 0, 2, 12, 0), origin: 'typed' as const }];
  assert.equal(shouldScrollToEnd(afterEarlier, afterNewTurn), true, 'scrolls to bottom when a new message is appended');

  const longer = afterNewTurn.map((i) => (i.id === 'l8' ? { ...i, text: 'new msg, and more' } : i));
  assert.equal(shouldScrollToEnd(afterNewTurn, longer), true, 'goes on while the last line grows');
  assert.equal(shouldScrollToEnd(longer, longer), false);

  const withProv = [...initial, { id: 'live-1', who: 'his' as const, text: 'hello', at: Date.UTC(2026, 0, 2, 12, 0), origin: 'typed' as const }];
  const afterAdopt = [...initial, { id: 'l8', who: 'his' as const, text: 'hello', at: Date.UTC(2026, 0, 2, 12, 0), origin: 'typed' as const }];
  assert.equal(shouldScrollToEnd(withProv, afterAdopt), false, 'does NOT jump when live turn adopts server ID in place');

  const afterWipeTail = initial.slice(0, 2);
  assert.equal(shouldScrollToEnd(initial, afterWipeTail), false, 'does NOT scroll when tail item is wiped');
  assert.equal(shouldScrollToEnd(initial, []), false, 'does NOT scroll when thread becomes empty');
});

test('MINOR targeted wipe drops paired job-${key} his bubble, and reconnect after >20 missed lines leaves no unloadable gap', () => {
  // 1. Targeted wipe of her job result lineId also removes his paired job-${key} bubble
  const withJob = [
    ...mergeHistory([], HISTORY.slice(5), new Set()),
    { id: 'job-k1', who: 'his' as const, text: 'Screenshot: check', at: 1000, origin: 'job' as const, jobId: 't1', jobStatus: 'done' as const },
    { id: 'l9', who: 'her' as const, text: 'Reviewed screenshot', at: 1001, origin: 'job' as const, jobId: 't1', jobStatus: 'done' as const },
  ];
  const wiped = applyWipe(withJob, ['l9']);
  assert.deepEqual(wiped.map((i) => i.id), ['l6', 'l7'], 'targeted wipe removes both l9 and paired job-k1 bubble');

  // 2. Reconnect after >20 missed lines resets pre-gap history so Load earlier fetches the gap cleanly
  let nowMs = 0;
  const timers: { at: number; f: () => void; on: boolean }[] = [];
  const clock: Clock = (ms, f) => { const w = { at: nowMs + ms, f, on: true }; timers.push(w); return () => { w.on = false; }; };
  const tick = (ms: number) => {
    const end = nowMs + ms;
    for (;;) {
      const next = timers.filter((w) => w.on && w.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      nowMs = next.at; next.on = false; next.f();
    }
    nowMs = end;
  };
  const sent: Record<string, unknown>[] = [];
  let sock: LineSocket | null = null;
  const connect: Connect = () => (sock = {
    binaryType: '', onopen: null, onmessage: null, onerror: null, onclose: null,
    send(d: string) { sent.push(JSON.parse(d)); },
    close() { sock?.onclose?.(); },
  });
  const threads: ThreadView[] = [FIRST_THREAD];
  const talk = makeTalk({
    door: DOOR,
    connect,
    sound: fakeSound().sound,
    outside: { take: () => false, listen: () => () => {} },
    clock,
    show: () => {},
    onThread: (th) => threads.push(th),
    historyLimit: 3,
  });

  sock!.onopen?.();
  const her = (j: object) => sock!.onmessage?.({ data: JSON.stringify(j) });
  her({ type: 'hello', abilities: ['talk'] });
  her({ type: 'history', lines: HISTORY.slice(0, 3), more: false }); // l1, l2, l3
  assert.deepEqual(threads.at(-1)!.items.map((i) => i.id), ['l1', 'l2', 'l3']);

  // Disconnect; 30 lines happen elsewhere; reconnect gets newest page l30..l32 (no overlap with l1..l3!)
  sock!.onclose?.();
  tick(FIRST_WAIT_MS);
  sock!.onopen?.();
  her({ type: 'hello', abilities: ['talk'] });
  her({
    type: 'history',
    lines: [
      { id: 'l30', who: 'his', text: 'new 30', at: Date.UTC(2026, 0, 2, 12, 30) },
      { id: 'l31', who: 'her', text: 'new 31', at: Date.UTC(2026, 0, 2, 12, 31) },
      { id: 'l32', who: 'his', text: 'new 32', at: Date.UTC(2026, 0, 2, 12, 32) },
    ],
    more: true,
  });
  assert.deepEqual(threads.at(-1)!.items.map((i) => i.id), ['l30', 'l31', 'l32'], 'stale pre-gap history dropped so no unloadable gap exists');
  assert.equal(talk.loadEarlier(), true);
  assert.deepEqual(sent.at(-1), { type: 'history', before: 'l30', limit: 3 }, 'Load earlier requests before l30 to fill the gap');
  talk.close();
});
