// When the machine of the push notices goes on (rings.ts), on the real machine with a made-up phone and a made-up home. Above all: when nothing may ask him.
//   node --test src/push/rings.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Now } from '../glass/her.ts';
import type { Door } from '../shell/shell.ts';
import { mayRing } from './phone.ts';
import type { PushEvent, PushPort } from './port.ts';
import type { PushFetch, PushStoreState } from './push.ts';
import { rings } from './rings.ts';

const DOOR: Door = { address: 'https://door.example', clientId: 'made-up-id.access', clientSecret: 'made-up-secret' }, TOKEN = 'a1b2c3d4'.repeat(8), flush = () => new Promise((r) => setImmediate(r));
function rig(o: { says?: 'yes' | 'no'; kept?: PushStoreState; away?: () => boolean } = {}) {
  let now: Pick<Now, 'can' | 'open' | 'home'> = { can: [], open: false, home: 'open' }, door: Door | null = null, kept = o.kept ?? null, on: ((e: PushEvent) => void) | null = null, token: string | null = null;
  const eyes = new Set<(n: Now) => void>(), did: string[] = [], sent: string[] = [];
  const port: PushPort = {
    enable: async () => { did.push('asks'); return o.says === 'no' ? { ok: false, why: 'denied', detail: 'made-up' } : { ok: true }; },
    disable: () => { did.push('off'); }, currentToken: () => token, takeOpened: () => null, listen: (f) => { did.push('listens'); on = f; return () => { on = null; }; },
  };
  const fetch: PushFetch = async (url, init) => { sent.push(`${init.method} ${url} ${init.headers['CF-Access-Client-Id']}`); if (o.away?.()) throw new TypeError('made-up: no road'); return { ok: true, status: 200, json: async () => ({ ok: true }) }; };
  const stop = rings({ now: () => now as Now, watch: (f) => { eyes.add(f); return () => { eyes.delete(f); }; }, theDoor: () => door }, { port, fetch, store: { read: async () => { did.push('reads'); return kept; }, write: async (s) => { kept = structuredClone(s); } } });
  return { did, sent, stop, eyes, kept: () => kept, token: () => { token = TOKEN; on?.({ type: 'token', token }); }, is: async (n: Partial<typeof now>, d: Door | null = door ?? DOOR) => { now = { ...now, ...n }; door = d; eyes.forEach((f) => f(now as Now)); await flush(); } };
}

test('as long as her server does not name it, or no door is kept, nothing runs: nothing asks him, nothing is read, and nothing that an older build registered is taken back', async () => {
  const r = rig({ kept: { active: { ...DOOR, token: TOKEN }, pendingDeletes: [] } });
  await r.is({}); await r.is({ can: ['talk', 'history', 'toss'] }); await r.is({ open: true }); await r.is({ can: ['push'], open: false }, null);
  assert.deepEqual([r.did, r.sent], [[], []]);
  r.stop();
  assert.equal(r.eyes.size, 0);
});

test('her server names it: the iPhone asks him once in the life of the app, and her server learns of this phone', async () => {
  const r = rig();
  await r.is({ can: ['talk', 'push'] });
  assert.deepEqual(r.did, ['reads', 'listens', 'asks']);
  r.token(); await flush(); await flush();
  assert.deepEqual([r.sent, r.kept()?.active?.token], [[`POST ${DOOR.address}/companion/push ${DOOR.clientId}`], TOKEN]);
  await r.is({ can: [] }); await r.is({ can: ['talk', 'push'] }); await r.is({ open: true }); await r.is({ open: false });
  assert.deepEqual([r.did.filter((x) => x === 'asks').length, r.sent.length, r.did.includes('off')], [1, 1, false], 'her line goes and comes back: nothing begins anew, and nothing is taken back');
  r.stop();
});

test('not into an open talk: the question waits until it is over', async () => {
  const r = rig();
  await r.is({ can: ['push'], open: true });
  assert.deepEqual(r.did, []);
  await r.is({ open: false });
  assert.deepEqual(r.did, ['reads', 'listens', 'asks']);
  r.stop();
});

test('he says no: nothing goes to her server, and nothing asks him again', async () => {
  const r = rig({ says: 'no' });
  await r.is({ can: ['push'] }); await r.is({ can: [] }); await r.is({ can: ['push'] }); await r.is({ open: true }); await r.is({ open: false });
  assert.deepEqual([r.did.filter((x) => x === 'asks').length, r.sent], [1, []]);
  r.stop();
});

test('her server was not reached: with her line back this phone is given to it once more, and then no more', async () => {
  let away = true;
  const r = rig({ away: () => away });
  await r.is({ can: ['push'] }); r.token(); await flush(); await flush();
  await r.is({ open: true }); await r.is({ open: false });
  assert.equal(r.sent.length, 1, 'not again and again while her line stands');
  await r.is({ home: 'closed' }); away = false; await r.is({ home: 'open' }); await flush();
  assert.deepEqual([r.sent.length, r.kept()?.active?.token], [2, TOKEN]);
  await r.is({ home: 'closed' }); await r.is({ home: 'open' }); await flush();
  assert.deepEqual([r.sent.length, r.did.filter((x) => x === 'asks').length], [2, 1]);
  r.stop();
});

test('another door: the old home forgets this phone and the new one learns of it, once the new one names it', async () => {
  const r = rig(), next: Door = { ...DOOR, address: 'https://other.example', clientId: 'another-id.access' };
  await r.is({ can: ['push'] }); r.token(); await flush(); await flush();
  await r.is({ can: [] }, next);
  assert.equal(r.sent.length, 1, 'a home that does not name it is asked nothing');
  await r.is({ can: ['push'] }); await flush(); await flush();
  assert.deepEqual([r.sent.slice(1).sort(), r.did.filter((x) => x === 'asks').length], [[`DELETE ${DOOR.address}/companion/push ${DOOR.clientId}`, `POST ${next.address}/companion/push ${next.clientId}`], 1]);
  r.stop();
});

test('a build without the right does not ring: no native part, an older one, a no of it, or one that throws', () => {
  for (const native of [null, undefined, {}, { mayRing: () => false }, { mayRing: () => { throw new Error('made-up'); } }]) assert.equal(mayRing(native), false);
  assert.equal(mayRing({ mayRing: () => true }), true);
});

test('the app joins them: the phone’s own part and the phone’s own safe, with the glass out of it', () => {
  const app = fs.readFileSync('App.tsx', 'utf8');
  assert.match(app, /\nrings\(her, \{ port: makePhonePush\(PhonePush\), store: pushKeychain\(SecureStore\) \}\);\n/);
  assert.match(fs.readFileSync('modules/push/ios/PhonePushModule.swift', 'utf8'), /Function\("mayRing"\) \{ \(\) -> Bool in[\s\S]{0,200}"mobileprovision"[\s\S]{0,200}"aps-environment"/);
});
