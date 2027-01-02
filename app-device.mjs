// app-device.mjs: the way of a build to his iPhone (unit B8). The cloud Mac builds the app unsigned; this PC signs
// it with his key (zsign) and serves it for a few minutes through a short-lived Cloudflare quick tunnel under a
// random address; on the iPhone he scans the code, opens it in Safari and taps Install. The key never leaves this PC.
// usage:
//   node app-device.mjs request                  make the key and the certificate request (once; a key is never overwritten)
//   node app-device.mjs keep <run-id>            keep the unsigned build of a green cloud run, under its commit id
//                                                (refused unless ios-sim was green for the same commit)
//   ... keep <run-id> --next                     the same, for the second app. With one set up, a build comes to the daily app only after it stood there
//   node app-device.mjs send [<commit> | back]   sign a kept build (the newest, the one named, or the one before the
//                                                last one sent) with the current key and profile, and serve it
//   ... send [<commit> | back] --next            the same build as a second app that stands beside his daily one
// Everything private comes from .local/device.json (git-ignored), never from this file:
//   { "key": "<the private key, in her keys folder>", "profile": "<the .mobileprovision from Apple>",
//     "name": "<the app's real name>", "bundleId": "<the real bundle id>",
//     "zsign": "<zsign.exe>", "zsignSha256": "<its hash, from the log of the zsign-windows run>",
//     "builds": "<the folder of kept builds, outside every repository>" }
// "cardProfile", where there is one: Apple's profile for her card on the lock screen, the second signed part of the app (its id is the app's own with ".card" behind it). Without it the app is
// signed and sent without that part: everything else is the same, and no card comes.
// "sounds", where there is one: a folder with her own voice for a reminder on the locked phone (her-1.wav and so on, modules/push). Her voice never goes into the public cloud: its files are laid into the
// app here, in the moment it is signed. Without them the iPhone rings with its own sound.
// "hears", where there is one: a folder with what the phone needs to hear her name by itself (hark-a-... and hark-b-..., modules/sound/ios/Hark.swift). Her name stands in it, and the second of the two
// models says no licence of its own: so they too are laid in only here. Without them the app does not offer it.
// The second app has its own .local/device-next.json with its own "name", "bundleId" and "profile"; all else is the first one's. The lists of
// what is kept and what was sent (kept.txt, sent.txt; kept-next.txt, sent-next.txt, beside the builds) are each app's own: no build of the second
// app can be sent as the daily one, whatever is forgotten or mistyped, and "back" goes back in that app alone.
// Never used: zsign's -C (it asks Apple's OCSP server) and -i (it installs over a cable).
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const minutes = 10; // how long a build is served

const fail = (why) => {
  throw new Error(why);
};
const exec = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { cwd: dir, ...opts });
  if (r.status !== 0) fail(`${path.basename(cmd)} failed (${r.error?.message ?? (String(r.stderr ?? '').trim() || `exit ${r.status}`)})`);
  return r.stdout;
};

// next: the second app. To an iPhone two apps with one id are one app: the new one would take the place of the one he uses every day
export function config(keys, next = false, at = path.join(dir, '.local')) {
  const read = (name) => {
    const file = path.join(at, name);
    if (!fs.existsSync(file)) fail(`no .local/${name}; its fields are in the head of this file`);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  };
  const first = read('device.json'), own = next ? read('device-next.json') : first, cfg = { ...first, ...own };
  for (const k of keys) if (!cfg[k]) fail(`set "${k}" in .local/device.json`);
  if (next) {
    if (!first.bundleId) fail('set "bundleId" in .local/device.json: the second app must not have it');
    for (const k of ['name', 'bundleId', 'profile']) if (!own[k]) fail(`set "${k}" in .local/device-next.json: the second app has its own`);
    const same = (k) => own[k].trim().toLowerCase() === first[k]?.trim().toLowerCase();
    if (same('bundleId')) fail('the second app has the bundle id of the first and would take its place on the iPhone');
    if (same('name')) fail('the second app has the name of the first: two icons that nobody can tell apart');
  }
  const list = (name) => path.join(cfg.builds ?? '', name), its = next ? '-next' : '';
  return { ...cfg, kept: list(`kept${its}.txt`), sent: list(`sent${its}.txt`), stood: !next && fs.existsSync(path.join(at, 'device-next.json')) ? list('sent-next.txt') : '' };   // stood: where a build must have stood before the daily app takes it
}

// A ledger file: one line per event, "<time> <commit> [<run id>]".
const ledger = (file) =>
  fs.existsSync(file)
    ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => l.split(' ')[1])
    : [];

// Which kept build to send: the newest; the one whose commit starts with `which`; or, for "back", the one kept
// just before the last one sent.
export function pick(kept, sent, which) {
  if (!kept.length) fail('no build is kept yet: node app-device.mjs keep <run-id>');
  if (!which) return kept.at(-1);
  if (which === 'back') {
    const last = sent.at(-1);
    if (!last) fail('nothing was sent yet');
    const i = kept.lastIndexOf(last);
    if (i < 1) fail(`no kept build before ${last.slice(0, 7)}`);
    return kept[i - 1];
  }
  const hits = kept.filter((c) => c.startsWith(which));
  if (hits.length !== 1) fail(`${hits.length} kept builds match ${which}`);
  return hits[0];
}

// What the app claims when signed: the entitlements of the profile, with the keychain group narrowed from
// "<team>.*" to the app's own "<team>.<id>", as Xcode signs (TN3125: wildcards don't belong in the signature).
// The profile is a signed envelope (CMS) around a plain XML plist; only that plist is read.
export function entitlements(profile, id) {
  const buf = fs.readFileSync(profile);
  const a = buf.indexOf('<?xml');
  const b = buf.indexOf('</plist>');
  if (a < 0 || b < a) fail('the profile holds no plist');
  const xml = buf.subarray(a, b + 8).toString('utf8');
  const team = xml.match(/<key>TeamIdentifier<\/key>\s*<array>\s*<string>([^<]+)<\/string>/)?.[1];
  const ends = xml.match(/<key>ExpirationDate<\/key>\s*<date>([^<]+)<\/date>/)?.[1];
  const ent = xml.match(/<key>Entitlements<\/key>\s*(<dict>[\s\S]*?<\/dict>)/)?.[1];
  if (!team || !ends || !ent) fail('the profile lacks its team, its end date or its entitlements');
  if (ent.indexOf('<dict>', 1) > 0) fail('the profile has a dict inside its entitlements; this script does not read that');
  const app = ent.match(/<key>application-identifier<\/key>\s*<string>([^<]+)<\/string>/)?.[1];
  if (app !== `${team}.${id}`) fail('the profile is not for the bundle id in the settings of this app');
  if (Date.parse(ends) < Date.now()) fail(`the profile ended on ${ends}; Apple makes a new one (Edit, Generate)`);
  const own = ent.replaceAll(`<string>${team}.*</string>`, `<string>${team}.${id}</string>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
${own}
</plist>
`;
}

function request() {
  const { key } = config(['key']);
  if (fs.existsSync(key)) fail('a key is there already; it is never overwritten');
  const csr = path.join(path.dirname(key), `${path.basename(key, path.extname(key))}.csr`);
  exec('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-noenc', '-keyout', key, '-out', csr, '-subj', '/CN=app signing'], {
    stdio: 'inherit',
  });
  console.log(`device: the key is made and stays on this PC; the request for Apple: ${csr}`);
}

// A build is kept only when the app's own checks were green for the very same commit: the newest ios-sim run of it (types, app tests,
// player test, flows). The run that makes the build holds none of them.
export function keep(run, gh = /** @type {(args: string[]) => any} */ ((args) => exec('gh', args, { encoding: 'utf8' })), { builds, kept = path.join(builds, 'kept.txt'), stood = '' } = config(['builds'])) {
  if (!/^\d+$/.test(run ?? '')) fail('usage: node app-device.mjs keep <run-id>');
  const { headSha, conclusion } = JSON.parse(gh(['run', 'view', run, '--json', 'headSha,conclusion']));
  if (conclusion !== 'success') fail(`run ${run} is ${conclusion || 'not finished'}; only the build of a green run is kept`);
  const [sim] = JSON.parse(gh(['run', 'list', '--workflow', 'ios-sim.yml', '--commit', headSha, '--limit', '1', '--json', 'conclusion']));
  if (sim?.conclusion !== 'success') fail(sim ? `ios-sim of ${headSha.slice(0, 7)} is ${sim.conclusion || 'not finished'}; the build is not kept` : `no ios-sim run of ${headSha.slice(0, 7)}; the build is not kept`);
  if (ledger(kept).includes(headSha)) return console.log(`device: ${headSha.slice(0, 7)} is kept already`);
  if (stood && !ledger(stood).includes(headSha)) fail(`${headSha.slice(0, 7)} has not stood beside the daily app yet: keep it with --next, send it with --next, and keep it for the daily app when he says so`);
  const to = path.join(builds, headSha), there = () => fs.existsSync(path.join(to, 'unsigned.ipa'));
  if (!there()) gh(['run', 'download', run, '-n', 'unsigned-ipa', '-D', to]);
  if (!there()) fail(`run ${run} gave no unsigned.ipa`);
  fs.appendFileSync(kept, `${new Date().toISOString()} ${headSha} ${run}\n`);
  console.log(`device: kept ${headSha.slice(0, 7)} (run ${run})`);
}

// What zsign is told. Its own release gives the one file of entitlements to every part it signs, and a part that claims the id of the app is refused by the iPhone: only the zsign that our workflow
// builds with "two" in its version gives each part its own.
export function signs({ key, profile, cardProfile = '', ent, bundleId, name, ipa, unsigned, zsign }, says = () => String(exec(zsign, ['-v'], { encoding: 'utf8' }))) {
  if (cardProfile) { entitlements(cardProfile, `${bundleId}.card`); if (!/two/.test(says())) fail('this zsign cannot sign two parts: take the one of the newest zsign-windows run'); }
  return ['-k', key, '-m', profile, ...(cardProfile ? ['-m', cardProfile] : ['-E']), '-e', ent, '-b', bundleId, '-n', name, '-o', ipa, unsigned];
}

// The unsigned build with a few more files beside what lies in the app: each is put behind the last one, as it is, and the list at the end of the archive is written anew. Nothing of the build is touched
export function lays(ipa, files) {
  const end = ipa.lastIndexOf(Buffer.from('504b0506', 'hex')), at = ipa.readUInt32LE(end + 16), list = ipa.subarray(at, at + ipa.readUInt32LE(end + 12)), app = list.toString('latin1').match(/Payload\/[^/]+\.app\//)?.[0];
  if (end < 0 || at === 0xffffffff || !app) fail('the build is no archive of an app that this script can read');
  const body = [ipa.subarray(0, at)], lines = [list]; let off = at;
  for (const [name, b] of Object.entries(files)) {
    const n = Buffer.from(app + name), head = Buffer.alloc(30), line = Buffer.alloc(46), what = Buffer.alloc(26);
    if (list.includes(n)) fail(`${name} lies in the build already`);
    what.writeUInt16LE(20, 0); what.writeUInt16LE(0x21, 8); what.writeUInt32LE(zlib.crc32(b), 10); what.writeUInt32LE(b.length, 14); what.writeUInt32LE(b.length, 18); what.writeUInt16LE(n.length, 22);      // stored as it is, the day is the first one that an archive knows
    head.writeUInt32LE(0x04034b50, 0); what.copy(head, 4);
    line.writeUInt32LE(0x02014b50, 0); line.writeUInt16LE(0x031e, 4); what.copy(line, 6); line.writeUInt32LE((0o100644 << 16) >>> 0, 38); line.writeUInt32LE(off, 42);
    body.push(head, n, b); lines.push(line, n); off += 30 + n.length + b.length;
  }
  const all = Buffer.concat(lines), tail = Buffer.from(ipa.subarray(end)), count = tail.readUInt16LE(10) + Object.keys(files).length;
  tail.writeUInt16LE(count, 8); tail.writeUInt16LE(count, 10); tail.writeUInt32LE(all.length, 12); tail.writeUInt32LE(off, 16);
  return Buffer.concat([...body, all, tail]);
}

const laid = (folder, like) => (folder && fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => like.test(f)) : []).map((f) => [f, fs.readFileSync(path.join(folder, f))]);

async function send(which, next) {
  const cfg = config(['key', 'profile', 'name', 'bundleId', 'zsign', 'zsignSha256', 'builds'], next);
  const commit = pick(ledger(cfg.kept), ledger(cfg.sent), which);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(cfg.zsign)).digest('hex');
  if (hash !== cfg.zsignSha256.toLowerCase()) fail('zsign.exe differs from the hash of its cloud build; it is not run');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'app-device-'));
  try {
    const ent = path.join(tmp, 'ent.plist');
    const ipa = path.join(tmp, 'signed.ipa');
    fs.writeFileSync(ent, entitlements(cfg.profile, cfg.bundleId));
    let unsigned = path.join(cfg.builds, commit, 'unsigned.ipa');
    const hers = laid(cfg.sounds, /^her-[\w-]+\.wav$/), hears = laid(cfg.hears, /^hark-[ab]-[\w-]+\.(txt|json|onnx)$/);
    if (hers.length || hears.length) {
      const fuller = path.join(tmp, 'unsigned.ipa');
      fs.writeFileSync(fuller, lays(fs.readFileSync(unsigned), Object.fromEntries([...hers, ...hears])));
      unsigned = fuller;
      console.log(`device: her own voice is in it, ${hers.length} sounds${hears.length ? `; and what hears her name, ${hears.length} files` : ''}`);
    }
    exec(cfg.zsign, signs({ ...cfg, ent, ipa, unsigned }), { stdio: 'inherit' });
    const { version } = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8')).expo;
    console.log(`device: ${commit.slice(0, 7)} signed`);
    await serve({ ipa, id: cfg.bundleId, name: cfg.name, version, onSent: () => fs.appendFileSync(cfg.sent, `${new Date().toISOString()} ${commit}\n`) });
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// The code for the iPhone's Camera, drawn in the terminal: dark on white, with the quiet zone of 4 modules.
function qr(m) {
  const n = Math.sqrt(m.length);
  const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && m[r * n + c] === 1;
  const rows = [];
  for (let r = -4; r < n + 4; r += 2) {
    let line = '';
    for (let c = -4; c < n + 4; c++) line += ' ▀▄█'[Number(dark(r, c)) + 2 * Number(dark(r + 1, c))];
    rows.push(`\x1b[30;107m${line}\x1b[0m`);
  }
  return rows.join('\n');
}

// Serves the page, the manifest and the signed build on 127.0.0.1 behind a quick tunnel, only under a random lock
// made for each serve (every other path is a bare 404), until the time is up, the tunnel ends or Ctrl+C.
// The phone's requests are printed. onSent runs after each full download of the build.
// tunnel: starts the tunnel to the local address (the test gives a stand-in that prints a made-up address).
const quickTunnel = (url) => spawn('cloudflared', ['tunnel', '--url', url], { stdio: ['ignore', 'pipe', 'pipe'] });
export async function serve({ ipa, id, name, version, onSent, tunnel: start = quickTunnel }) {
  const { toQR } = await import('toqr'); // the tiny QR encoder that Expo's command line already brings
  let base = '';
  const lock = `/${crypto.randomBytes(16).toString('base64url')}`; // 128 random bits, in memory only
  const manifest = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>items</key><array><dict>
<key>assets</key><array><dict><key>kind</key><string>software-package</string><key>url</key><string>${base}${lock}/app.ipa</string></dict></array>
<key>metadata</key><dict><key>bundle-identifier</key><string>${esc(id)}</string><key>bundle-version</key><string>${esc(version)}</string><key>kind</key><string>software</string><key>title</key><string>${esc(name)}</string></dict>
</dict></array></dict></plist>
`;
  const page = () => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Install</title>
<p style="font:28px sans-serif;margin:3em 1em"><a href="itms-services://?action=download-manifest&amp;url=${encodeURIComponent(`${base}${lock}/manifest.plist`)}">Install</a></p>
`;
  const server = http.createServer((req, res) => {
    console.log(`device: ${req.method} ${req.url}`);
    const get = req.method === 'GET' || req.method === 'HEAD';
    const store = { 'cache-control': 'no-store' };
    if (get && req.url === `${lock}/`) res.writeHead(200, { ...store, 'content-type': 'text/html; charset=utf-8' }).end(page());
    else if (get && req.url === `${lock}/manifest.plist`) res.writeHead(200, { ...store, 'content-type': 'text/xml' }).end(manifest());
    else if (get && req.url === `${lock}/app.ipa`) {
      res.writeHead(200, { ...store, 'content-type': 'application/octet-stream', 'content-length': fs.statSync(ipa).size });
      if (req.method === 'HEAD') return res.end();
      res.on('finish', onSent);
      fs.createReadStream(ipa).pipe(res);
    } else res.writeHead(404).end();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const tunnel = start(`http://127.0.0.1:${server.address().port}`);
  console.log(`device: tunnel starting (cloudflared, pid ${tunnel.pid})`);
  let log = '';
  await new Promise((resolve) => {
    let over = false;
    const stop = (why) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      process.off('SIGINT', onInt);
      tunnel.kill(); // only the process this script started, by its pid
      server.closeAllConnections();
      server.close();
      console.log(`device: stopped: ${why}`);
      resolve();
    };
    const onInt = () => stop('Ctrl+C');
    const timer = setTimeout(() => stop(`${minutes} minutes are up`), minutes * 60_000);
    process.on('SIGINT', onInt);
    tunnel.on('error', (e) => stop(`cloudflared did not start: ${e.message}`));
    tunnel.on('exit', (code) => stop(`the tunnel ended (exit ${code})${base ? '' : `; its last words:\n${log.slice(-2000)}`}`));
    const read = (chunk) => {
      if (base) return; // still read, so that cloudflared never blocks on a full pipe
      log += chunk;
      base = log.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/)?.[0] ?? '';
      if (base) {
        console.log(`\n${qr(toQR(`${base}${lock}/`))}\n`);
        console.log(`device: on the iPhone: scan the code with the Camera, open it in Safari, tap Install. The page: ${base}${lock}/`);
        console.log(`device: served for ${minutes} minutes; Ctrl+C stops it sooner`);
      }
    };
    tunnel.stdout.on('data', read);
    tunnel.stderr.on('data', read);
  });
}

if (import.meta.main) {                              // node's own word for it: a path compared as text is not itself behind a link, and the tool would do nothing and end well
  const [cmd, ...more] = process.argv.slice(2), next = more.includes('--next'), [arg, odd] = more.filter((x) => x !== '--next');
  try {
    if (odd !== undefined) fail(`"${odd}" is no word of this tool`);
    if (cmd === 'request') request();
    else if (cmd === 'keep') keep(arg, undefined, config(['builds'], next));
    else if (cmd === 'send') await send(arg, next);
    else fail('usage: node app-device.mjs request | keep <run-id> [--next] | send [<commit> | back] [--next]');
  } catch (e) {
    console.error(`device: ${e.message}`);
    process.exitCode = 1;
  }
}
