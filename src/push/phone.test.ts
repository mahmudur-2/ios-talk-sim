// The native push adapter (phone.ts) against a fake native side: enable, disable, token trim,
// error normalization, cold-launch opened notice once, and listener cleanup. Made-up data only.
//   node --test src/push/phone.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import type { PushEnableResult, PushEvent, PushNotice } from './port.ts';
import { makePhonePush } from './phone.ts';
import type { Native, NativeEvents } from './phone.ts';

const TOKEN = 'ab12cd34'.repeat(8);

function fakeNative(o: { enable?: PushEnableResult | Error; token?: string | null; opened?: PushNotice | null } = {}) {
  const calls: string[] = [];
  const on: { [K in keyof NativeEvents]?: NativeEvents[K] } = {};
  let opened = o.opened ?? null;
  let token = o.token ?? null;
  const native: Native = {
    async enable() {
      calls.push('enable');
      if (o.enable instanceof Error) throw o.enable;
      return o.enable ?? { ok: true };
    },
    disable() { calls.push('disable'); token = null; },
    currentToken: () => token,
    takeOpened: () => { const cur = opened; opened = null; return cur; },
    addListener(name, listener) { on[name] = listener; return { remove() { delete on[name]; } }; },
  };
  const port = makePhonePush(native);
  return {
    port, calls,
    setToken: (t: string | null) => { token = t; },
    emitToken: (t: string) => { token = t; on.token?.({ token: t }); },
    emitError: (detail: string) => on.error?.({ detail }),
    emitNotice: (n: PushNotice) => { if (n.tapped) opened = n; on.notice?.(n); },
  };
}

test('enable returns native result and catches native throws without crashing', async () => {
  const ok = fakeNative({ enable: { ok: true } });
  assert.deepEqual(await ok.port.enable(), { ok: true });
  const denied = fakeNative({ enable: { ok: false, why: 'denied', detail: 'refused' } });
  assert.deepEqual(await denied.port.enable(), { ok: false, why: 'denied', detail: 'refused' });
  const thrown = fakeNative({ enable: new Error('made-up native failure') });
  assert.deepEqual(await thrown.port.enable(), { ok: false, why: 'error', detail: 'made-up native failure' });
});

test('token trims whitespace, ignores empty tokens, and currentToken/disable mirror native state', () => {
  const f = fakeNative();
  const events: PushEvent[] = [];
  f.port.listen((e) => events.push(e));
  f.emitToken('   ');
  assert.deepEqual(events, [], 'blank token ignored');
  f.emitToken(`  ${TOKEN}  `);
  assert.deepEqual(events, [{ type: 'token', token: TOKEN }]);
  assert.equal(f.port.currentToken(), TOKEN);
  f.port.disable();
  assert.equal(f.calls.at(-1), 'disable');
  assert.equal(f.port.currentToken(), null);
});

test('cold-launch notice is taken once, and a live tapped notice clears the stored mark so it never fires twice', () => {
  const notice: PushNotice = { id: 'n1', title: 'Reminder', body: 'Check the kiln', tapped: true };
  const cold = fakeNative({ opened: notice });
  assert.deepEqual(cold.port.takeOpened(), notice);
  assert.equal(cold.port.takeOpened(), null, 'cold-launch notice delivered once');

  const live = fakeNative();
  const events: PushEvent[] = [];
  const off = live.port.listen((e) => events.push(e));
  live.emitNotice(notice);
  assert.deepEqual(events, [{ type: 'notice', notice }]);
  assert.equal(live.port.takeOpened(), null, 'live delivery cleared cold-launch mark');

  off();
  live.emitError('');
  assert.equal(events.length, 1, 'removed listener receives nothing');
});

test('empty native error detail falls back to plain message', () => {
  const f = fakeNative();
  const events: PushEvent[] = [];
  f.port.listen((e) => events.push(e));
  f.emitError('');
  assert.deepEqual(events, [{ type: 'error', detail: 'APNs registration failed.' }]);
});
