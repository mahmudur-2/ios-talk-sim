// The way of a build to his iPhone (app-device.mjs): which kept build is sent, what the signed app claims, and what the
// served page gives the phone. Made-up data only; the tunnel is a stand-in that prints a made-up address and plays the phone.
//   node --test src/app-device.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { config, entitlements, keep, lays, pick, serve, signs } from '../app-device.mjs';

const A = 'a'.repeat(40), B = 'b'.repeat(40), B2 = 'b1'.padEnd(40, '0'), C = 'c'.repeat(40);
const TEAM = 'MADEUP0000', ID = 'com.example.madeup';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'app-device-test-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

test('pick: the newest kept build; the one a commit prefix names; for back, the one kept before the last one sent', () => {
  assert.equal(pick([A, B, C], [], undefined), C, 'the newest');
  assert.equal(pick([A, B, C], [], 'aaa'), A, 'by prefix');
  assert.equal(pick([A, B, C], [A, C], 'back'), B, 'back');
  assert.equal(pick([A, B, C, B], [B], 'back'), C, 'back: from the last time it was kept');
  assert.throws(() => pick([], [], undefined), /no build is kept yet/);
  assert.throws(() => pick([A, B, B2], [], 'b'), /2 kept builds match b/);
  assert.throws(() => pick([A, B], [], 'd'), /0 kept builds match d/);
  assert.throws(() => pick([A, B], [], 'back'), /nothing was sent yet/);
  assert.throws(() => pick([A, B], [A], 'back'), /no kept build before aaaaaaa/);
});

test('a second app beside his daily one: its own name, id and profile, its own list of what was sent, all else the first one\'s; an id that is not its own is refused', () => {
  const at = fs.mkdtempSync(path.join(tmp, 'local-')), puts = (name: string, j: object) => fs.writeFileSync(path.join(at, name), JSON.stringify(j)), KEYS = ['key', 'profile', 'name', 'bundleId', 'builds'];
  const first = { key: 'k', profile: 'p', name: 'Mina', bundleId: ID, zsign: 'z', builds: 'made-up' }, own = { name: 'Mina Two', bundleId: `${ID}.two`, profile: 'p2' };
  assert.throws(() => config(KEYS, false, at), /no \.local\/device\.json/);
  puts('device.json', first);
  assert.deepEqual(config(KEYS, false, at), { ...first, kept: path.join('made-up', 'kept.txt'), sent: path.join('made-up', 'sent.txt'), stood: '' });
  assert.throws(() => config(KEYS, true, at), /no \.local\/device-next\.json/);
  puts('device-next.json', own);
  assert.deepEqual(config(KEYS, true, at), { ...first, ...own, kept: path.join('made-up', 'kept-next.txt'), sent: path.join('made-up', 'sent-next.txt'), stood: '' });
  assert.deepEqual(config(KEYS, false, at), { ...first, kept: path.join('made-up', 'kept.txt'), sent: path.join('made-up', 'sent.txt'), stood: path.join('made-up', 'sent-next.txt') }, 'from now on the daily app takes only what stood beside it');
  for (const k of ['name', 'bundleId', 'profile'] as const) {               // left out, the first one\'s would be taken, and with it his daily app\'s place
    puts('device-next.json', { ...own, [k]: undefined });
    assert.throws(() => config(KEYS, true, at), new RegExp(`set "${k}" in \\.local/device-next\\.json`));
  }
  puts('device-next.json', { ...own, bundleId: ID.toUpperCase() });
  assert.throws(() => config(KEYS, true, at), /would take its place/);
  puts('device-next.json', { ...own, name: ' mina ' });
  assert.throws(() => config(KEYS, true, at), /two icons that nobody can tell apart/);
  puts('device-next.json', own); puts('device.json', { ...first, bundleId: undefined });
  assert.throws(() => config(['builds'], true, at), /set "bundleId" in \.local\/device\.json: the second app must not have it/);
  puts('device.json', { ...first, key: '' });
  assert.throws(() => config(KEYS, false, at), /set "key" in \.local\/device\.json/);
});

// the tool itself, copied into a folder of its own with made-up settings. Its signing program is not there: whoever gets past the choice of the build ends at that
test('no build of the second app can be sent as the daily one, whatever is forgotten or mistyped: each app has its own list of what is kept', () => {
  const at = fs.mkdtempSync(path.join(tmp, 'tool-')), builds = path.join(at, 'builds'), puts = (name: string, j: object) => fs.writeFileSync(path.join(at, '.local', name), JSON.stringify(j));
  fs.mkdirSync(path.join(at, '.local')); fs.mkdirSync(builds);
  fs.copyFileSync(path.join(import.meta.dirname, '..', 'app-device.mjs'), path.join(at, 'app-device.mjs'));
  fs.writeFileSync(path.join(builds, 'kept.txt'), `t ${A} 1\nt ${B} 2\n`); fs.writeFileSync(path.join(builds, 'sent.txt'), `t ${B}\n`); fs.writeFileSync(path.join(builds, 'kept-next.txt'), `t ${C} 3\n`);
  const run = (...words: string[]) => { const r = spawnSync(process.execPath, [path.join(at, 'app-device.mjs'), ...words], { cwd: at, encoding: 'utf8' }); assert.equal(r.status, 1); return r.stderr; }, send = (...more: string[]) => run('send', ...more);
  puts('device.json', { key: 'k', profile: 'p', name: 'Mina', bundleId: ID, zsign: path.join(at, 'no-such-program'), zsignSha256: 'x', builds });
  assert.match(run('keep', '12', '--next'), /no \.local\/device-next\.json/, 'kept for a second app that is not set up');
  for (const next of [null, { name: 'Mina Two', bundleId: `${ID}.two`, profile: 'p2' }]) {          // also before the second app is set up
    if (next) puts('device-next.json', next);
    for (const more of [[], ['back'], ['bbb']]) assert.match(send(...more), /no-such-program/, 'the daily app: as before');
    assert.match(send('ccc'), /0 kept builds match ccc/, 'a forgotten --next');
    for (const odd of ['--nxt', '-next', '\u2014next']) assert.match(send('ccc', odd), /is no word of this tool/);
  }
  for (const more of [['--next'], ['ccc', '--next']]) assert.match(send(...more), /no-such-program/, 'meant for the second app');
  assert.match(send('bbb', '--next'), /0 kept builds match bbb/); assert.match(send('back', '--next'), /nothing was sent yet/);
});

test('through a linked folder (a Mac\'s temp folder is one) the tool does the same: it never does nothing and ends well', () => {
  const at = fs.mkdtempSync(path.join(tmp, 'linked-')), link = `${at}-link`;
  fs.copyFileSync(path.join(import.meta.dirname, '..', 'app-device.mjs'), path.join(at, 'app-device.mjs')); fs.symlinkSync(at, link, 'junction');
  const r = spawnSync(process.execPath, [path.join(link, 'app-device.mjs'), 'send'], { cwd: link, encoding: 'utf8' });
  assert.equal(r.status, 1); assert.match(r.stderr, /no \.local\/device\.json/);
});

// gh as keep asks it: the run's own answer, the ios-sim runs of a commit (newest first), and a download that writes the build
function gh(o: { conclusion?: string; sims?: string[]; other?: string[] } = {}) {
  const asked: string[] = [];
  const f = (args: string[]) => {
    asked.push(args.slice(0, 2).join(' '));
    if (args[1] === 'view') return JSON.stringify({ headSha: A, conclusion: o.conclusion ?? 'success' });
    if (args[1] === 'list') {
      const at = (k: string) => args[args.indexOf(k) + 1];
      assert.deepEqual([at('--workflow'), args.includes('--json')], ['ios-sim.yml', true]);
      return JSON.stringify((at('--commit') === A ? o.sims ?? ['success'] : o.other ?? []).map((conclusion) => ({ conclusion })));
    }
    const to = args[args.indexOf('-D') + 1];
    fs.mkdirSync(to, { recursive: true });
    fs.writeFileSync(path.join(to, 'unsigned.ipa'), 'made up');
    return '';
  };
  return { f, asked };
}

test('keep: only a green run whose commit also has a green newest ios-sim run (the app tests, the player test, the flows); else nothing is downloaded or kept', () => {
  const place = () => fs.mkdtempSync(path.join(tmp, 'builds-'));
  for (const [o, why] of [
    [{ sims: [] }, /no ios-sim run/], [{ sims: ['failure'] }, /ios-sim .*failure/], [{ sims: ['', 'success'] }, /ios-sim .*not finished/], [{ sims: ['failure', 'success'] }, /ios-sim .*failure/],
    [{ sims: [], other: ['success'] }, /no ios-sim run/], [{ conclusion: 'failure' }, /run 12 is failure/],
  ] as [Parameters<typeof gh>[0], RegExp][]) {
    const builds = place(), g = gh(o);
    assert.throws(() => keep('12', g.f, { builds }), why, JSON.stringify(o));
    assert.deepEqual([fs.readdirSync(builds), g.asked.includes('run download')], [[], false], JSON.stringify(o));
  }
  const builds = place();
  keep('12', gh({ sims: ['success', 'failure'] }).f, { builds });
  assert.match(fs.readFileSync(path.join(builds, 'kept.txt'), 'utf8'), new RegExp(` ${A} 12\n$`));
  assert.throws(() => keep('x', gh().f, { builds }), /usage/);
});

test('keep, with a second app: a build comes to the daily app only after it stood beside it, and then it is not fetched again', () => {
  const builds = fs.mkdtempSync(path.join(tmp, 'builds-')), list = (name: string) => path.join(builds, name), daily = { builds, stood: list('sent-next.txt') }, second = { builds, kept: list('kept-next.txt') }, all = (name: string) => (fs.existsSync(list(name)) ? fs.readFileSync(list(name), 'utf8').split('\n').length - 1 : 0);
  assert.throws(() => keep('12', gh().f, daily), /aaaaaaa has not stood beside the daily app yet: keep it with --next/);
  assert.deepEqual([all('kept.txt'), fs.readdirSync(builds)], [0, []]);
  keep('12', gh().f, second); keep('12', gh().f, second);
  assert.deepEqual([all('kept.txt'), all('kept-next.txt')], [0, 1]);
  fs.writeFileSync(list('sent-next.txt'), `t ${A}\n`);                      // he has it as the second app, and says yes
  const g = gh();
  keep('12', g.f, daily);
  assert.deepEqual([all('kept.txt'), all('kept-next.txt'), g.asked.includes('run download')], [1, 1, false]);
});

test('the first steps of ios-sim after npm ci are the types, the app tests and the player test: a red one stops the run before the long build', () => {
  const yml = fs.readFileSync(path.join(import.meta.dirname, '..', '.github', 'workflows', 'ios-sim.yml'), 'utf8').replaceAll('\r\n', '\n');
  const at = ['run: npm ci\n', 'run: npx tsc --noEmit\n', 'run: npm test\n', 'swiftc -O modules/sound/ios/Player.swift modules/sound/ios/SoundIn.swift modules/sound/test/main.swift', 'run: npx expo prebuild'].map((x) => { assert.equal(yml.split(x).length, 2, x); return yml.indexOf(x); });
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.ok(!/continue-on-error|if:/.test(yml.slice(at[0], at[4])), 'a red one would not stop the run');
});

test('the player test names no value twice: Swift refuses that', () => {
  const names = [...fs.readFileSync(path.join(import.meta.dirname, '..', 'modules', 'sound', 'test', 'main.swift'), 'utf8').matchAll(/^(?:let|var|func|(?:final )?class|struct) (\w+)/gm)].map((m) => m[1]);
  assert.ok(names.length > 20);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});

test('what zsign is told: without a profile for her card its part is left out; with one both parts are signed, and only by the zsign that gives each its own', () => {
  const o = { key: 'k', profile: 'p', ent: 'e', bundleId: ID, name: 'N', ipa: 'o', unsigned: 'u', zsign: 'z' }, card = profile({ app: `${TEAM}.${ID}.card` });
  assert.deepEqual(signs(o, () => assert.fail('not asked')), ['-k', 'k', '-m', 'p', '-E', '-e', 'e', '-b', ID, '-n', 'N', '-o', 'o', 'u']);
  assert.deepEqual(signs({ ...o, cardProfile: card }, () => 'version: 1.1.3-two').slice(2, 7), ['-m', 'p', '-m', card, '-e']);
  assert.throws(() => signs({ ...o, cardProfile: card }, () => 'version: 1.1.3'), /cannot sign two parts/); assert.throws(() => signs({ ...o, cardProfile: profile() }, () => '1.1.3-two'), /not for the bundle id/);
});

// a profile as Apple gives it: a plain plist inside a signed envelope (here made-up bytes around it)
function profile(o: { team?: string; app?: string; ends?: string; ent?: string } = {}) {
  const team = o.team === undefined ? `<key>TeamIdentifier</key><array><string>${TEAM}</string></array>` : o.team;
  const ent = o.ent ?? `<dict><key>application-identifier</key><string>${o.app ?? `${TEAM}.${ID}`}</string>` +
    `<key>keychain-access-groups</key><array><string>${TEAM}.*</string></array><key>get-task-allow</key><true/></dict>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>${team}` +
    `<key>ExpirationDate</key><date>${o.ends ?? '2999-01-01T00:00:00Z'}</date><key>Entitlements</key>${ent}</dict></plist>`;
  const file = path.join(tmp, `p${Math.random().toString(36).slice(2)}.mobileprovision`);
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0x30, 0x82, 0x01, 0x00]), Buffer.from(xml), Buffer.from([0xa0, 0x00])]));
  return file;
}

test('her own voice is laid into the app where it is signed: another tool reads the archive with all that was in it and with her files, byte for byte; the same name twice is refused', () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'app-lays-')), zip = process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'tar', run = (...a: string[]) => { const r = spawnSync(zip, a, { cwd: at }); assert.equal(r.status, 0, String(r.stderr)); return r.stdout; };
  try {
    fs.mkdirSync(path.join(at, 'Payload/Made Up.app'), { recursive: true }); fs.writeFileSync(path.join(at, 'Payload/Made Up.app/Made Up'), 'a made-up program '.repeat(500)); run('-a', '-cf', 'build.zip', 'Payload');
    const hers = { 'her-1.wav': Buffer.from(Array.from({ length: 3000 }, (_, i) => i % 251)), 'her-loud.wav': Buffer.from('two') }, full = lays(fs.readFileSync(path.join(at, 'build.zip')), hers);
    fs.writeFileSync(path.join(at, 'full.zip'), full);
    assert.equal(String(run('-xOf', 'full.zip', 'Payload/Made Up.app/Made Up')), 'a made-up program '.repeat(500));
    for (const [name, b] of Object.entries(hers)) assert.ok(run('-xOf', 'full.zip', `Payload/Made Up.app/${name}`).equals(b), name);
    assert.deepEqual(String(run('-tf', 'full.zip')).trim().split(/\r?\n/).filter((l) => !l.endsWith('/')).sort(), ['Payload/Made Up.app/Made Up', 'Payload/Made Up.app/her-1.wav', 'Payload/Made Up.app/her-loud.wav']);
    assert.throws(() => lays(full, { 'her-1.wav': Buffer.from('x') }), /already/); assert.throws(() => lays(Buffer.from('no archive at all, only words'), hers), /no archive/);
  } finally { fs.rmSync(at, { recursive: true, force: true }); }
});

test('entitlements: the profile\'s own, with the keychain group narrowed to the app\'s id; a wrong, ended or odd profile is refused', () => {
  const e = entitlements(profile(), ID);
  assert.match(e, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<!DOCTYPE plist [^\n]+>\n<plist version="1.0">\n<dict>/);
  assert.ok(e.includes(`<key>keychain-access-groups</key><array><string>${TEAM}.${ID}</string></array>`), 'narrowed');
  assert.ok(!e.includes(`${TEAM}.*`), 'no wildcard left');
  assert.ok(e.includes(`<key>application-identifier</key><string>${TEAM}.${ID}</string>`) && e.includes('<key>get-task-allow</key><true/>'), 'the rest kept');
  assert.ok(e.endsWith('</dict>\n</plist>\n'));
  const pushEnt = entitlements(profile({
    ent: `<dict><key>application-identifier</key><string>${TEAM}.${ID}</string><key>aps-environment</key><string>development</string><key>keychain-access-groups</key><array><string>${TEAM}.*</string></array></dict>`,
  }), ID);
  assert.ok(pushEnt.includes('<key>aps-environment</key><string>development</string>'), 'aps-environment kept from regenerated profile');
  assert.throws(() => entitlements(profile(), 'com.example.other'), /not for the bundle id/);
  assert.throws(() => entitlements(profile({ ends: '2001-01-01T00:00:00Z' }), ID), /the profile ended on 2001-01-01/);
  assert.throws(() => entitlements(profile({ team: '' }), ID), /lacks its team/);
  assert.throws(() => entitlements(profile({ ent: `<dict><key>x</key><dict></dict></dict>` }), ID), /a dict inside its entitlements/);
  const bare = path.join(tmp, 'bare.mobileprovision');
  fs.writeFileSync(bare, 'no plist here');
  assert.throws(() => entitlements(bare, ID), /holds no plist/);
});

// the stand-in tunnel: prints a made-up quick-tunnel address, waits for the lock in <out>.lock (as the phone takes it
// from the code on the screen), then asks what a stranger asks and what the phone asks, writes the answers and ends
const PHONE = `
const fs = require('fs');
const [url, out] = process.argv.slice(1);
console.error('starting ... https://made-up-words-here.trycloudflare.com ...');
const wait = () => (fs.existsSync(out + '.lock') ? ask(fs.readFileSync(out + '.lock', 'utf8')) : setTimeout(wait, 10));
const ask = async (lock) => {
  const got = [];
  for (const [method, p] of [['GET', '/'], ['GET', '/manifest.plist'], ['GET', '/app.ipa'],
    ['GET', lock + '/'], ['GET', lock + '/manifest.plist'], ['HEAD', lock + '/app.ipa'], ['GET', lock + '/app.ipa'], ['GET', lock + '/nope'], ['POST', lock + '/']]) {
    const r = await fetch(url + p, { method });
    got.push({ method, p, status: r.status, type: r.headers.get('content-type'), length: r.headers.get('content-length'), cache: r.headers.get('cache-control'), body: await r.text() });
  }
  fs.writeFileSync(out, JSON.stringify(got));
};
wait();
`;

test('serve: the page, the manifest and the build only under a new random lock per serve, not kept by a carrier; onSent once per full download; it ends with the tunnel', async (t) => {
  const ipa = path.join(tmp, 'signed.ipa');
  fs.writeFileSync(ipa, 'made-up build bytes');
  const base = 'https://made-up-words-here.trycloudflare.com';
  const locks: string[] = [];
  let sent = 0, out = '';
  // the screen of this PC: the lock in the printed page link goes to the stand-in phone
  t.mock.method(console, 'log', (line: unknown) => {
    const lock = String(line).match(/The page: https:\/\/made-up-words-here\.trycloudflare\.com(\S*)\/$/)?.[1];
    if (lock === undefined) return;
    locks.push(lock);
    fs.writeFileSync(`${out}.lock`, lock);
  });
  const once = async (file: string) => {
    out = file;
    await serve({ ipa, id: ID, name: 'Made & <Up>', version: '1.0.0', onSent: () => { sent++; },
      tunnel: (url: string) => spawn(process.execPath, ['-e', PHONE, url, out], { stdio: ['ignore', 'pipe', 'pipe'] }) });
    return JSON.parse(fs.readFileSync(out, 'utf8'));
  };
  const got = await once(path.join(tmp, 'phone1.json'));
  const again = await once(path.join(tmp, 'phone2.json'));
  const [bare, bareManifest, bareIpa, page, manifest, head, get, nope, post] = got;
  const [lock, lock2] = locks;
  assert.match(lock, /^\/[\w-]{22}$/, '128 random bits in the path');
  assert.notEqual(lock, lock2, 'two serves, two locks');
  assert.deepEqual([bare, bareManifest, bareIpa].map((r) => [r.status, r.cache, r.body]), Array(3).fill([404, null, '']), 'without the lock: bare 404s');
  assert.deepEqual([page.status, page.type], [200, 'text/html; charset=utf-8']);
  assert.ok(page.body.includes(`href="itms-services://?action=download-manifest&amp;url=${encodeURIComponent(`${base}${lock}/manifest.plist`)}"`), 'the install link');
  assert.deepEqual([manifest.status, manifest.type], [200, 'text/xml']);
  for (const part of [`<string>${base}${lock}/app.ipa</string>`, `<string>${ID}</string>`, '<string>1.0.0</string>', '<string>Made &amp; &lt;Up&gt;</string>'])
    assert.ok(manifest.body.includes(part), part);
  assert.deepEqual([head.status, head.length, head.body], [200, '19', ''], 'HEAD: the length, no body');
  assert.deepEqual([get.status, get.type, get.body], [200, 'application/octet-stream', 'made-up build bytes']);
  assert.deepEqual([page.cache, manifest.cache, head.cache, get.cache], Array(4).fill('no-store'), 'no carrier keeps a copy');
  assert.deepEqual([nope.status, post.status], [404, 404]);
  assert.deepEqual(again.map((r: { status: number }) => r.status), got.map((r: { status: number }) => r.status), 'the second serve, under its own lock');
  assert.equal(sent, 2, 'onSent once per full download');
});
