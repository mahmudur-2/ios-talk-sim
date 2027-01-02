// The push controller (push.ts): OFF by default (zero native prompts, zero network calls),
// ON registration to her door only with CF-Access headers, deduplication, token rotation,
// error states, turn-OFF cleanup, close() keeping server registration, real door-stub integration,
// and Expo autolinking verification for modules/push. Made-up data only.
//   node --test src/push/push.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { Door } from '../shell/shell.ts';
import { makeStub } from '../talk/door-stub.ts';
import type { NeedCounts } from '../talk/door-stub.ts';
import type { PushEnableResult, PushEvent, PushNotice, PushPort } from './port.ts';
import { FIRST_WAIT_MS } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';
import { makePush } from './push.ts';
import type { PushFetch, PushStore, PushStoreState, PushView } from './push.ts';

const DOOR: Door = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' };
const TOK1 = 'a1b2c3d4'.repeat(8);
const TOK2 = 'f0e1d2c3'.repeat(8);
const flush = () => new Promise((r) => setImmediate(r));

function fakePort(o: { enable?: PushEnableResult; token?: string | null; opened?: PushNotice | null } = {}) {
  const calls: string[] = [];
  let listener: ((e: PushEvent) => void) | null = null;
  let token = o.token ?? null;
  let opened = o.opened ?? null;
  const port: PushPort = {
    async enable() { calls.push('enable'); return o.enable ?? { ok: true }; },
    disable() { calls.push('disable'); token = null; },
    currentToken: () => token,
    takeOpened: () => { const cur = opened; opened = null; return cur; },
    listen(fn) { listener = fn; return () => { if (listener === fn) listener = null; }; },
  };
  return {
    port, calls,
    hasListener: () => listener !== null,
    emit: (e: PushEvent) => { if (e.type === 'token') token = e.token; listener?.(e); },
  };
}

type HttpCall = { url: string; method: 'POST' | 'DELETE'; headers: Record<string, string>; body: string };
// her own answers carry `ok`, as a word of hers; a test that says nothing of it means such an answer
type Reply = { ok: boolean; status: number; json?: () => Promise<unknown> };
function fakeFetch(reply: (c: HttpCall) => Promise<Reply> = async () => ({ ok: true, status: 200 })) {
  const calls: HttpCall[] = [];
  const fn: PushFetch = async (url, init) => {
    const c: HttpCall = { url, method: init.method, headers: init.headers, body: init.body };
    calls.push(c);
    const r = await reply(c);
    return { json: async () => ({ ok: r.ok }), ...r };
  };
  return { fn, calls };
}

test('OFF by default: never asks permission, never listens, never calls fetch', async () => {
  const p = fakePort({ token: TOK1 });
  const http = fakeFetch();
  const views: PushView[] = [];
  const ctrl = makePush({ door: DOOR, port: p.port, fetch: http.fn, show: (v) => views.push(v) });
  await flush();
  assert.deepEqual(views, [{ status: 'off', detail: '' }]);
  assert.deepEqual(p.calls, []);
  assert.equal(p.hasListener(), false);
  assert.deepEqual(http.calls, []);
  await ctrl.setEnabled(false);
  assert.deepEqual(p.calls, [], 'turning off while already off does nothing');
  ctrl.close();
});

test('ON registers APNs hex token ONLY to her door with CF-Access headers, deduplicates, handles rotation, and unregisters on OFF', async () => {
  const p = fakePort();
  const http = fakeFetch();
  const views: PushView[] = [];
  const notices: PushNotice[] = [];
  const ctrl = makePush({ door: DOOR, port: p.port, fetch: http.fn, show: (v) => views.push(v), onNotice: (n) => notices.push(n) });

  await ctrl.setEnabled(true);
  assert.deepEqual(p.calls, ['enable']);
  assert.equal(views.at(-1)?.status, 'waiting-token');

  p.emit({ type: 'token', token: TOK1 });
  await flush();
  assert.equal(views.at(-1)?.status, 'on');
  assert.equal(http.calls.length, 1);
  assert.deepEqual(http.calls[0], {
    url: 'https://door.example/companion/push',
    method: 'POST',
    headers: {
      'CF-Access-Client-Id': DOOR.clientId,
      'CF-Access-Client-Secret': DOOR.clientSecret,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ platform: 'ios', token: TOK1 }),
  });

  // Same token again: deduplicated
  p.emit({ type: 'token', token: TOK1 });
  await flush();
  assert.equal(http.calls.length, 1);

  // Rotated token: re-registered
  p.emit({ type: 'token', token: TOK2 });
  await flush();
  assert.equal(http.calls.length, 2);
  assert.equal(http.calls[1].body, JSON.stringify({ platform: 'ios', token: TOK2 }));

  // Incoming foreground notice forwarded
  const n: PushNotice = { id: 'm1', title: 'Her', body: 'Timer is up', tapped: false };
  p.emit({ type: 'notice', notice: n });
  assert.deepEqual(notices, [n]);

  // Turn OFF: disables native registration and DELETEs last registered token
  await ctrl.setEnabled(false);
  assert.deepEqual(p.calls, ['enable', 'disable']);
  assert.equal(views.at(-1)?.status, 'off');
  assert.equal(http.calls.length, 3);
  assert.deepEqual([http.calls[2].method, http.calls[2].url, http.calls[2].body], [
    'DELETE',
    'https://door.example/companion/push',
    JSON.stringify({ platform: 'ios', token: TOK2 }),
  ]);
  ctrl.close();
});

test('close() keeps server push registration intact so messages arrive while app is closed', async () => {
  const p = fakePort({ token: TOK1 });
  const http = fakeFetch();
  const views: PushView[] = [];
  const ctrl = makePush({ door: DOOR, port: p.port, enabled: true, fetch: http.fn, show: (v) => views.push(v) });
  await flush();
  assert.equal(views.at(-1)?.status, 'on');
  ctrl.close();
  assert.deepEqual(p.calls, ['enable'], 'disable is NOT called on app unmount');
  assert.deepEqual(http.calls.map((c) => c.method), ['POST'], 'DELETE is NOT sent on app unmount');
});

test('permission denied, native error, 404 server-not-ready, 403 refused, and cold-launch opened notice', async () => {
  const deniedPort = fakePort({ enable: { ok: false, why: 'denied', detail: 'Notifications are off.' } });
  const http = fakeFetch();
  const views: PushView[] = [];
  makePush({ door: DOOR, port: deniedPort.port, enabled: true, fetch: http.fn, show: (v) => views.push(v) });
  await flush();
  assert.deepEqual(views.at(-1), { status: 'denied', detail: 'Notifications are off.' });
  assert.equal(http.calls.length, 0);

  const opened: PushNotice = { id: 'o1', title: 'Her', body: 'Morning check-in', tapped: true };
  const p404 = fakePort({ token: TOK1, opened });
  const gotNotices: PushNotice[] = [];
  const views404: PushView[] = [];
  const http404 = fakeFetch(async () => ({ ok: false, status: 404 }));
  const c404 = makePush({ door: DOOR, port: p404.port, enabled: true, fetch: http404.fn, show: (v) => views404.push(v), onNotice: (n) => gotNotices.push(n) });
  await flush();
  assert.deepEqual(gotNotices, [opened]);
  assert.deepEqual(views404.at(-1), { status: 'error', detail: 'Her server does not accept push tokens yet.' });
  p404.emit({ type: 'error', detail: 'no valid aps-environment entitlement' });
  assert.deepEqual(views404.at(-1), { status: 'error', detail: 'no valid aps-environment entitlement' });
  c404.close();

  const p403 = fakePort({ token: TOK1 });
  const views403: PushView[] = [];
  const c403 = makePush({ door: DOOR, port: p403.port, enabled: true, fetch: fakeFetch(async () => ({ ok: false, status: 403 })).fn, show: (v) => views403.push(v) });
  await flush();
  assert.deepEqual(views403.at(-1), { status: 'error', detail: 'Her door refused the push token.' });
  c403.close();
});

test('against the real door stub (with needs): POST registers token and turning OFF sends DELETE', async (t) => {
  const stub = makeStub({ clientId: DOOR.clientId, clientSecret: DOOR.clientSecret, needs: true });
  await new Promise<void>((r) => stub.server.listen(0, '127.0.0.1', r));
  t.after(() => stub.close());
  const address = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`;
  const counts = async () => ((await (await fetch(`${address}/counts`)).json()) as { needs: NeedCounts }).needs;

  const p = fakePort({ token: TOK1 });
  const views: PushView[] = [];
  const ctrl = makePush({ door: { ...DOOR, address }, port: p.port, show: (v) => views.push(v) });
  assert.deepEqual((await counts()).pushTokens, [], 'OFF registers nothing');

  await ctrl.setEnabled(true);
  assert.equal(views.at(-1)?.status, 'on');
  assert.deepEqual((await counts()).pushTokens, [TOK1]);

  await ctrl.setEnabled(false);
  assert.equal(views.at(-1)?.status, 'off');
  assert.deepEqual((await counts()).pushTokens, []);
  ctrl.close();
});

// before: any answer from 200 to 299 was a yes. Behind her gate a wrong key gets a login page with status 200: the app took it for her word, rang no more, and never asked again
const page: Reply = { ok: true, status: 200, json: async () => JSON.parse('<!doctype html><title>Sign in</title>') };
test('only her own word is a yes: a login page with status 200 registers nothing, and the same token goes out again', async () => {
  let gate = true, kept: PushStoreState | null = null;
  const store: PushStore = { read: async () => kept, write: async (v) => { kept = structuredClone(v); } };
  const p = fakePort({ token: TOK1 }), http = fakeFetch(async () => (gate ? page : { ok: true, status: 200 })), views: PushView[] = [];
  const ctrl = makePush({ door: DOOR, port: p.port, store, fetch: http.fn, show: (v) => views.push(v) });
  await ctrl.setEnabled(true);
  await flush();
  assert.equal(views.at(-1)?.status, 'error');
  assert.ok(!views.some((v) => v.status === 'on'));
  assert.deepEqual(kept, { active: null, pendingDeletes: [] }, 'nothing is kept as registered');
  gate = false;
  p.emit({ type: 'token', token: TOK1 });
  await flush();
  assert.deepEqual([http.calls.length, views.at(-1)?.status], [2, 'on']);
  ctrl.close();
});
test('and for taking it back: a login page leaves the DELETE waiting, until she has said so herself', async () => {
  let gate = false, kept: PushStoreState | null = null;
  const waits: { ms: number; f: () => void }[] = [], clock: Clock = (ms, f) => { const w = { ms, f }; waits.push(w); return () => { waits.splice(waits.indexOf(w), 1); }; };
  const store: PushStore = { read: async () => kept, write: async (v) => { kept = structuredClone(v); } };
  const p = fakePort({ token: TOK1 }), http = fakeFetch(async () => (gate ? page : { ok: true, status: 200 }));
  const ctrl = makePush({ door: DOOR, port: p.port, store, clock, fetch: http.fn, show: () => {} });
  await ctrl.setEnabled(true);
  gate = true;
  await ctrl.setEnabled(false);
  assert.deepEqual([(kept as PushStoreState | null)?.pendingDeletes.map((x) => x.token), waits.map((w) => w.ms)], [[TOK1], [FIRST_WAIT_MS]]);
  gate = false;
  waits.splice(0).forEach((w) => w.f());
  await flush(); await flush();
  assert.deepEqual([http.calls.map((c) => c.method), (kept as PushStoreState | null)?.pendingDeletes], [['POST', 'DELETE', 'DELETE'], []]);
  ctrl.close();
});

test('modules/push config resolves PhonePushModule and PhonePushSubscriber through Expo autolinking', async () => {
  const require = createRequire(import.meta.url);
  const { discoverExpoModuleConfigAsync } = require('expo-modules-autolinking/build/ExpoModuleConfig.js');
  const { resolveModuleAsync } = require('expo-modules-autolinking/build/platforms/apple/apple.js');
  const modDir = path.resolve('modules/push');
  const config = await discoverExpoModuleConfigAsync(modDir);
  assert.ok(config, 'modules/push/expo-module.config.json discovered');
  const resolved = await resolveModuleAsync('push', { path: modDir, version: '', config, isLocal: true }, {});
  assert.ok(resolved, 'modules/push resolved for iOS');
  assert.deepEqual(resolved.swiftModuleNames, ['PhonePush']);
  assert.deepEqual(resolved.modules, [{ name: null, class: 'PhonePushModule' }]);
  assert.deepEqual(resolved.appDelegateSubscribers, ['PhonePushSubscriber']);
});

test('MAJOR push unregister: works across address change, offline retry, and app restart before POST', async () => {
  const DOOR_B: Door = { address: 'https://door-b.example', clientId: 'made-up-b.access', clientSecret: 'made-up-b-secret' };
  let persisted: PushStoreState | null = null;
  const fakeStore: PushStore = {
    async read() { return persisted ? JSON.parse(JSON.stringify(persisted)) : null; },
    async write(v) { persisted = JSON.parse(JSON.stringify(v)); },
  };

  // 1. Changing address while toggling Push OFF disables APNs AND sends DELETE to OLD doorA
  const p1 = fakePort({ token: TOK1 });
  const http1 = fakeFetch();
  const c1 = makePush({
    door: DOOR,
    port: p1.port,
    enabled: true,
    store: fakeStore,
    fetch: http1.fn,
    show: () => {},
  });
  await flush();
  assert.equal(http1.calls.length, 1);

  await c1.update(DOOR_B, false);
  assert.equal(p1.calls.includes('disable'), true, 'APNs disabled when toggling OFF with new address');
  assert.equal(http1.calls.length, 2);
  assert.deepEqual(
    [http1.calls[1].method, http1.calls[1].url, http1.calls[1].headers['CF-Access-Client-Id'], http1.calls[1].body],
    ['DELETE', 'https://door.example/companion/push', DOOR.clientId, JSON.stringify({ platform: 'ios', token: TOK1 })],
    'DELETE sent to old door with old credentials',
  );
  c1.close();

  // 2. Toggle OFF while offline -> persists pending delete -> completes after restart when back online
  persisted = null;
  const p2 = fakePort({ token: TOK1 });
  let offline = false;
  const http2 = fakeFetch(async () => {
    if (offline) throw new Error('offline');
    return { ok: true, status: 200 };
  });
  const c2 = makePush({
    door: DOOR,
    port: p2.port,
    enabled: true,
    store: fakeStore,
    fetch: http2.fn,
    show: () => {},
  });
  await flush();
  assert.equal(http2.calls.length, 1);

  offline = true;
  await c2.setEnabled(false);
  assert.equal(p2.calls.includes('disable'), true);
  c2.close(); // app killed while offline!

  // Restart with push OFF and network back online -> drains persisted DELETE without calling enable() or POST
  const p3 = fakePort();
  const http3 = fakeFetch();
  const c3 = makePush({
    door: DOOR_B,
    port: p3.port,
    enabled: false,
    store: fakeStore,
    fetch: http3.fn,
    show: () => {},
  });
  await flush();
  await flush();
  assert.deepEqual(p3.calls, [], 'restart with push OFF never calls enable()');
  assert.equal(http3.calls.length, 1, 'persisted DELETE sent on restart');
  assert.deepEqual(
    [http3.calls[0].method, http3.calls[0].url, http3.calls[0].headers['CF-Access-Client-Id'], http3.calls[0].body],
    ['DELETE', 'https://door.example/companion/push', DOOR.clientId, JSON.stringify({ platform: 'ios', token: TOK1 })],
  );
  c3.close();

  // 3. Restart while Push ON, then turn Push OFF BEFORE POST succeeds on new launch -> still DELETEs persisted registration
  persisted = null;
  const p4 = fakePort({ token: TOK2 });
  const http4 = fakeFetch();
  const c4 = makePush({
    door: DOOR,
    port: p4.port,
    enabled: true,
    store: fakeStore,
    fetch: http4.fn,
    show: () => {},
  });
  await flush();
  c4.close();

  // Launch 2: APNs hasn't delivered token yet (no POST yet), user immediately toggles OFF
  const p5 = fakePort({ token: null });
  const http5 = fakeFetch();
  const c5 = makePush({
    door: DOOR,
    port: p5.port,
    enabled: true,
    store: fakeStore,
    fetch: http5.fn,
    show: () => {},
  });
  await c5.setEnabled(false);
  assert.equal(p5.calls.includes('disable'), true);
  assert.equal(http5.calls.length, 1);
  assert.deepEqual([http5.calls[0].method, http5.calls[0].body], ['DELETE', JSON.stringify({ platform: 'ios', token: TOK2 })]);
  c5.close();
});
