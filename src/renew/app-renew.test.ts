// A newer program of the app's screens, from the tool that makes and signs it (app-renew.mjs) to her server (here the stub). What the phone does with it is tried on a Mac (modules/renew/test) and on a simulator (F15).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { known, look, pack, TRIES } from '../../app-renew.mjs';
import { makeStub } from '../talk/door-stub.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), fits = createRequire(import.meta.url)('../../plugins/fits.js') as (root: string) => string;
const publicOf = (k: crypto.KeyObject) => crypto.createPublicKey(k).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
const lay = (folder: string, it: ReturnType<typeof pack>) => { fs.mkdirSync(folder, { recursive: true }); for (const [sum, b] of it.files) fs.writeFileSync(path.join(folder, sum), b); fs.writeFileSync(path.join(folder, 'now.json'), it.now); };
const made = (key: crypto.KeyObject) => pack({ id: 'abc1234-x', made: 5, fits: 'n', says: 'New.', files: [['main.jsbundle', Buffer.from('a program')]], key });

test('what is made bears the signature; another key, a changed file or a changed paper is refused', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'renew-test-')), other = crypto.generateKeyPairSync('ed25519').privateKey;
  try {
    const at = path.join(tmp, 'a'), it = made(TRIES), [sum] = [...it.files.keys()]; lay(at, it);
    assert.equal(look(at, publicOf(TRIES)).id, 'abc1234-x');
    assert.throws(() => look(at, publicOf(other)), /signature/);
    fs.writeFileSync(path.join(at, sum), 'b program'); assert.throws(() => look(at, publicOf(TRIES)), /not the file on the paper/);
    lay(at, it); const j = JSON.parse(it.now.toString()); j.paper = Buffer.from(Buffer.from(j.paper, 'base64').toString().replace('New.', 'Old.')).toString('base64');
    fs.writeFileSync(path.join(at, 'now.json'), JSON.stringify(j)); assert.throws(() => look(at, publicOf(TRIES)), /signature/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('the app knows two public halves: his, and one that everybody can sign with, which stands in the build for simulators alone', () => {
  const { tries, his } = known(), swift = fs.readFileSync(path.join(root, 'modules/renew/ios/PhoneRenewModule.swift'), 'utf8');
  assert.equal(tries, publicOf(TRIES)); assert.ok(his && his !== tries);
  assert.match(swift, /#if targetEnvironment\(simulator\)\s+private static let SIGNED_BY = "[^"]+"\s+#else\s+private static let SIGNED_BY = "[^"]+"\s+#endif/);
  assert.ok(swift.indexOf(tries) < swift.indexOf('#else') && swift.indexOf(his) > swift.indexOf('#else'));
});

test('the sum of the native part: the same for the same files whatever their line ends, another one when the app’s own Swift, a plugin, its config, a letter or its packages change', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'renew-fits-'));
  try {
    for (const d of ['modules', 'plugins', 'assets/letters']) fs.cpSync(path.join(root, d), path.join(tmp, d), { recursive: true });
    for (const f of ['app.json', 'package-lock.json']) fs.copyFileSync(path.join(root, f), path.join(tmp, f));
    const sum = fits(root); assert.match(sum, /^[0-9a-f]{16}$/); assert.equal(fits(tmp), sum);
    const turn = (f: string, by: (s: string) => string) => { const p = path.join(tmp, f), s = fs.readFileSync(p, 'utf8'); fs.writeFileSync(p, by(s)); const now = fits(tmp); fs.writeFileSync(p, s); return now; };
    assert.equal(turn('app.json', (s) => s.replace(/\r?\n/g, '\r\n')), sum);
    for (const f of ['app.json', 'package-lock.json', 'plugins/with-renew.js', 'modules/renew/ios/Versions.swift', 'modules/sound/expo-module.config.json', 'assets/letters/Geist-Regular.ttf']) assert.notEqual(turn(f, (s) => `${s} `), sum, f);
    assert.equal(turn('modules/renew/index.ts', (s) => `${s} `), sum, 'JavaScript renews itself');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('her server hands it out to this phone alone, and nothing else of the folder', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'renew-door-')), it = made(TRIES), [sum] = [...it.files.keys()]; lay(path.join(tmp, 'good'), it);
  const stub = makeStub({ clientId: 'one', clientSecret: 'two', app: tmp }); await new Promise<void>((ok) => stub.server.listen(0, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${(stub.server.address() as AddressInfo).port}`, keys = { 'CF-Access-Client-Id': 'one', 'CF-Access-Client-Secret': 'two' };
  const get = async (p: string, headers: Record<string, string> = keys) => { const r = await fetch(at + p, { headers }); return [r.status, Buffer.from(await r.arrayBuffer()).toString()] as const; };
  try {
    assert.equal((await get('/companion/app/now'))[0], 404);
    assert.equal((await get('/app?lays=good'))[0], 200); assert.equal((await get('/app?lays=other'))[0], 409);
    assert.deepEqual(await get('/companion/app/now'), [200, it.now.toString()]); assert.deepEqual(await get(`/companion/app/${sum}`), [200, 'a program']);
    assert.equal((await get('/companion/app/now', {}))[0], 403); assert.equal((await get('/companion/app/now.json'))[0], 404); assert.equal((await get(`/companion/app/${'0'.repeat(64)}`))[0], 404);
    assert.equal(JSON.parse((await get('/wait?programs=1'))[1]).programs, 1); assert.equal(JSON.parse((await get('/wait?looks=2'))[1]).looks, 2, 'asked twice by his keys');
  } finally { await stub.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
});
