// app-renew.mjs: a newer program of the app's screens, made and signed on this PC, for the app that renews itself (modules/renew). It sends nothing anywhere: what it makes is a
// folder, and whoever releases her code reads it and lays it beside her data, the big files first and now.json last.
// usage:
//   node app-renew.mjs key                                 make the key of its own (once; a key is never overwritten). Its public half is printed and stands in modules/renew
//   node app-renew.mjs make "<what is new>" [--out <dir>]  from the commit this folder stands on: <dir>/<id>/now.json and each file under its sum
//                                                          (refused unless the folder is clean and ios-sim was green for the same commit)
//   node app-renew.mjs look <folder>                       does it bear the signature, and is every file the one on the paper? For whoever reads it
//   ... --tries                                            with the made-up key that only a simulator takes: the flows in the cloud sign with it, and nothing is refused
// The key lies beside the one that signs the builds (.local/device.json says where), is read only to sign, and is never printed or copied.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './app-device.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url)), fits = createRequire(import.meta.url)('./plugins/fits.js');
const fail = (why) => { throw new Error(why); };
const sumOf = (data) => crypto.createHash('sha256').update(data).digest('hex');
const publicOf = (key) => crypto.createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
const run = (cmd, args, o = {}) => {
  const r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28, ...o });
  if (r.status !== 0) fail(`${path.basename(cmd)} ${args[0]} failed: ${(r.error?.message ?? `${r.stdout ?? ''}\n${r.stderr ?? ''}`).trim().slice(-1500)}`);
  return r.stdout;
};

const keyFile = () => path.join(path.dirname(config(['key']).key), 'renew.pem');
// no secret: everybody can make it from these words, and only a simulator takes what it signs
export const TRIES = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), crypto.createHash('sha256').update('a key for tries, and no secret').digest()]), format: 'der', type: 'pkcs8' });
// the public halves that the app was built with
export function known(at = dir) {
  const s = fs.readFileSync(path.join(at, 'modules/renew/ios/PhoneRenewModule.swift'), 'utf8'), all = [...s.matchAll(/private static let SIGNED_BY = "([^"]+)"/g)].map((m) => m[1]);
  return { tries: all[0], his: all[1] };
}

// the paper and the files of a newer program, signed. files: [path in the program, its bytes]
export function pack({ id, made, fits: native, says, files, key }) {
  const paper = Buffer.from(JSON.stringify({ id, made, fits: native, says, files: files.map(([p, b]) => ({ path: p, size: b.length, sum: sumOf(b) })) }));
  return { now: Buffer.from(JSON.stringify({ paper: paper.toString('base64'), by: crypto.sign(null, paper, key).toString('base64') })), files: new Map(files.map(([, b]) => [sumOf(b), b])) };
}

// what the phone does with a folder that was made: it throws where the phone would not take it
export function look(folder, by) {
  const { paper, by: sign } = JSON.parse(fs.readFileSync(path.join(folder, 'now.json'), 'utf8')), text = Buffer.from(paper, 'base64');
  const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(by, 'base64')]), format: 'der', type: 'spki' });
  if (!crypto.verify(null, text, key, Buffer.from(sign, 'base64'))) fail('the paper does not bear the signature');
  const it = JSON.parse(text);
  for (const f of it.files) { const b = fs.readFileSync(path.join(folder, f.sum)); if (b.length !== f.size || sumOf(b) !== f.sum) fail(`${f.path} is not the file on the paper`); }
  return it;
}

// the program as the build in the cloud makes it: Expo's bundle without minifying, then Hermes' own compiler with -O (react-native/scripts/react-native-xcode.sh)
// tail: a last line of its own, for the flow that wants to see one fall (.maestro/renew.mjs)
export function program(commit, tmp, tail = '') {
  const js = path.join(tmp, 'main.js'), to = path.join(tmp, 'to'), hermes = { win32: 'win64-bin/hermesc.exe', darwin: 'osx-bin/hermesc', linux: 'linux64-bin/hermesc' }[process.platform];
  fs.mkdirSync(to);
  run(process.execPath, [path.join(dir, 'node_modules/expo/bin/cli'), 'export:embed', '--platform', 'ios', '--dev', 'false', '--reset-cache', '--minify', 'false', '--entry-file', 'index.js', '--bundle-output', js, '--assets-dest', to],
    { env: { ...process.env, EXPO_PUBLIC_BUILD: commit, EXPO_NO_TELEMETRY: '1', NODE_ENV: 'production', CI: '1' } });
  if (tail) fs.appendFileSync(js, tail);
  run(path.join(dir, 'node_modules/hermes-compiler/hermesc', hermes), ['-emit-binary', '-max-diagnostic-width=80', '-O', '-out', path.join(to, 'main.jsbundle'), js]);
  const under = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? under(path.join(d, e.name)) : [path.join(d, e.name)]));
  return under(to).map((f) => [path.relative(to, f).split(path.sep).join('/'), fs.readFileSync(f)]);
}

// a build in the cloud was green for this very commit: types, app tests, player test, flows
function green(commit) {
  const [sim] = JSON.parse(run('gh', ['run', 'list', '--workflow', 'ios-sim.yml', '--commit', commit, '--limit', '1', '--json', 'conclusion']));
  if (sim?.conclusion !== 'success') fail(sim ? `ios-sim of ${commit.slice(0, 7)} is ${sim.conclusion || 'not finished'}` : `no ios-sim run of ${commit.slice(0, 7)}`);
}

function make(says, out, tries) {
  if (!says || says.length > 200) fail('usage: node app-renew.mjs make "<what is new, in one sentence>"');
  const commit = run('git', ['rev-parse', 'HEAD']).trim(), { his } = known();
  if (!tries) {
    if (run('git', ['status', '--porcelain']).trim()) fail('this folder is not clean: what is signed must be the commit that was read');
    green(commit);
  }
  const key = tries ? TRIES : crypto.createPrivateKey(fs.readFileSync(keyFile()));
  if (!tries && publicOf(key) !== his) fail('the key on this PC is not the one that the app knows');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'app-renew-'));
  try {
    const made = Date.now(), id = `${commit.slice(0, 7)}-${made.toString(36)}`, it = pack({ id, made, fits: fits(dir), says, files: program(process.env.EXPO_PUBLIC_BUILD || commit.slice(0, 7), tmp), key }), to = path.join(out, id);
    fs.mkdirSync(to, { recursive: true });
    for (const [sum, b] of it.files) fs.writeFileSync(path.join(to, sum), b);
    fs.writeFileSync(path.join(to, 'now.json'), it.now);
    look(to, publicOf(key));
    console.log(`renew: ${id} for the native part ${fits(dir)}: ${to}`);
    for (const [sum, b] of it.files) console.log(`renew:   ${sum.slice(0, 16)}  ${b.length} bytes`);
    return to;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

if (import.meta.main) {
  const args = process.argv.slice(2), tries = args.includes('--tries'), at = args.indexOf('--out'), out = at < 0 ? path.join(os.tmpdir(), 'app-renew') : args[at + 1], [what, word] = args.filter((a, i) => a !== '--tries' && i !== at && (at < 0 || i !== at + 1));
  try {
    if (what === 'key') {
      const file = keyFile(), { privateKey } = crypto.generateKeyPairSync('ed25519');
      fs.writeFileSync(file, privateKey.export({ format: 'pem', type: 'pkcs8' }), { flag: 'wx', mode: 0o600 });
      console.log(`renew: the key is made and stays on this PC. Its public half, for modules/renew: ${publicOf(privateKey)}`);
    } else if (what === 'make') make(word, out, tries);
    else if (what === 'look' && word) { const it = look(word, known()[tries ? 'tries' : 'his']); console.log(`renew: good. ${it.id}, made ${new Date(it.made).toISOString()}, for the native part ${it.fits}${it.fits === fits(dir) ? ' (this folder has the same)' : ' (this folder has another one)'}: ${it.says}`); }
    else fail('usage: node app-renew.mjs key | make "<what is new>" [--out <dir>] | look <folder>');
  } catch (e) { console.error(`renew: ${e.message}`); process.exitCode = 1; }
}
