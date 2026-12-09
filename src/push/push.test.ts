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
import { makePush } from './push.ts';
import type { PushFetch, PushView } from './push.ts';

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
function fakeFetch(reply: (c: HttpCall) => Promise<{ ok: boolean; status: number }> = async () => ({ ok: true, status: 200 })) {
  const calls: HttpCall[] = [];
  const fn: PushFetch = async (url, init) => {
    const c: HttpCall = { url, method: init.method, headers: init.headers, body: init.body };
    calls.push(c);
    return reply(c);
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
