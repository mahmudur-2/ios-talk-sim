// The way of a build to his iPhone (app-device.mjs): which kept build is sent, what the signed app claims, and what the
// served page gives the phone. Made-up data only; the tunnel is a stand-in that prints a made-up address and plays the phone.
//   node --test src/app-device.test.ts
/// <reference types="node" />
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { entitlements, pick, serve } from '../app-device.mjs';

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

test('entitlements: the profile\'s own, with the keychain group narrowed to the app\'s id; a wrong, ended or odd profile is refused', () => {
  const e = entitlements(profile(), ID);
  assert.match(e, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<!DOCTYPE plist [^\n]+>\n<plist version="1.0">\n<dict>/);
  assert.ok(e.includes(`<key>keychain-access-groups</key><array><string>${TEAM}.${ID}</string></array>`), 'narrowed');
  assert.ok(!e.includes(`${TEAM}.*`), 'no wildcard left');
  assert.ok(e.includes(`<key>application-identifier</key><string>${TEAM}.${ID}</string>`) && e.includes('<key>get-task-allow</key><true/>'), 'the rest kept');
  assert.ok(e.endsWith('</dict>\n</plist>\n'));
  assert.throws(() => entitlements(profile(), 'com.example.other'), /not for the bundle id/);
  assert.throws(() => entitlements(profile({ ends: '2001-01-01T00:00:00Z' }), ID), /the profile ended on 2001-01-01/);
  assert.throws(() => entitlements(profile({ team: '' }), ID), /lacks its team/);
  assert.throws(() => entitlements(profile({ ent: `<dict><key>x</key><dict></dict></dict>` }), ID), /a dict inside its entitlements/);
  const bare = path.join(tmp, 'bare.mobileprovision');
  fs.writeFileSync(bare, 'no plist here');
  assert.throws(() => entitlements(bare, ID), /holds no plist/);
});

// the stand-in tunnel: prints a made-up quick-tunnel address, then asks what the phone asks, writes the answers and ends
const PHONE = `
const [url, out] = process.argv.slice(1);
console.error('starting ... https://made-up-words-here.trycloudflare.com ...');
(async () => {
  const got = [];
  for (const [method, p] of [['GET', '/'], ['GET', '/manifest.plist'], ['HEAD', '/app.ipa'], ['GET', '/app.ipa'], ['GET', '/nope'], ['POST', '/']]) {
    const r = await fetch(url + p, { method });
    got.push({ method, p, status: r.status, type: r.headers.get('content-type'), length: r.headers.get('content-length'), body: await r.text() });
  }
  require('fs').writeFileSync(out, JSON.stringify(got));
})();
`;

test('serve: the page, the manifest and the build for the phone, behind the tunnel\'s address; onSent once per full download; it ends with the tunnel', async () => {
  const ipa = path.join(tmp, 'signed.ipa'), out = path.join(tmp, 'phone.json');
  fs.writeFileSync(ipa, 'made-up build bytes');
  let sent = 0;
  await serve({ ipa, id: ID, name: 'Made & <Up>', version: '1.0.0', onSent: () => { sent++; },
    tunnel: (url: string) => spawn(process.execPath, ['-e', PHONE, url, out], { stdio: ['ignore', 'pipe', 'pipe'] }) });
  const [page, manifest, head, get, nope, post] = JSON.parse(fs.readFileSync(out, 'utf8'));
  const base = 'https://made-up-words-here.trycloudflare.com';
  assert.deepEqual([page.status, page.type], [200, 'text/html; charset=utf-8']);
  assert.ok(page.body.includes(`href="itms-services://?action=download-manifest&amp;url=${encodeURIComponent(`${base}/manifest.plist`)}"`), 'the install link');
  assert.deepEqual([manifest.status, manifest.type], [200, 'text/xml']);
  for (const part of [`<string>${base}/app.ipa</string>`, `<string>${ID}</string>`, '<string>1.0.0</string>', '<string>Made &amp; &lt;Up&gt;</string>'])
    assert.ok(manifest.body.includes(part), part);
  assert.deepEqual([head.status, head.length, head.body], [200, '19', ''], 'HEAD: the length, no body');
  assert.deepEqual([get.status, get.type, get.body], [200, 'application/octet-stream', 'made-up build bytes']);
  assert.deepEqual([nope.status, post.status], [404, 404]);
  assert.equal(sent, 1, 'onSent once, for the one full download');
});
