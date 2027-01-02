// Four newer programs of the app's screens for F15, each in a folder of its own under the one given, signed with the made-up key that only a simulator takes (app-renew.mjs --tries):
// good: this very commit under another build's name; broken: it throws in its first line; blank: it runs, takes what React Native asks of a program and shows nothing (without that React Native
// itself throws, and the fifteen seconds would never be tried); late: this very commit, and it throws ten seconds after its start, with all of the app running.
//   node .maestro/renew.mjs <folder>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack, program, TRIES } from '../app-renew.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), to = path.resolve(process.argv[2]), fits = createRequire(import.meta.url)('../plugins/fits.js')(root);
const hermes = path.join(root, 'node_modules/hermes-compiler/hermesc', { win32: 'win64-bin/hermesc.exe', darwin: 'osx-bin/hermesc', linux: 'linux64-bin/hermesc' }[process.platform]);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tries-'));
execFileSync(process.execPath, [path.join(root, 'app-renew.mjs'), 'make', 'Pictures open.', '--tries', '--out', tmp], { stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_BUILD: 'renewed' } });
fs.mkdirSync(to, { recursive: true });
fs.cpSync(path.join(tmp, fs.readdirSync(tmp)[0]), path.join(to, 'good'), { recursive: true });
const small = (name, says) => {
  const js = path.join(tmp, `${name}.js`), out = path.join(tmp, `${name}.hbc`);
  fs.writeFileSync(js, says);
  execFileSync(hermes, ['-emit-binary', '-O', '-out', out, js]);
  return [['main.jsbundle', fs.readFileSync(out)]];
};
const all = [['broken', small('broken', 'throw new Error("a broken one");')], ['blank', small('blank', 'globalThis.RN$AppRegistry = { runApplication() {}, setSurfaceProps() {} }; globalThis.RN$stopSurface = () => {};')],
  ['late', program('late', fs.mkdtempSync(path.join(tmp, 'late-')), '\nsetTimeout(() => { throw new Error("one that falls later"); }, 10000);\n')]];
for (const [n, [name, files]] of all.entries()) {
  const it = pack({ id: name, made: Date.now() + (n + 1) * 60_000, fits, says: 'It does not stand.', files, key: TRIES });
  fs.mkdirSync(path.join(to, name), { recursive: true });
  for (const [sum, b] of it.files) fs.writeFileSync(path.join(to, name, sum), b);
  fs.writeFileSync(path.join(to, name, 'now.json'), it.now);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`renew: four programs for F15 in ${to}`);
