// app-push.mjs: the only way to push this repo. Refuses unless the outside scrub
// check passes and no banned shape is in the tree or in any commit to be pushed.
// usage: SCRUB_CHECK=<path to scrub-check.mjs> node app-push.mjs [--dry]
// Each attempt is appended to app-push.log (git-ignored). --dry never pushes.
// Every commit to be pushed has the one neutral author and committer, and its dates are in UTC.
// The remote is named "public": every push there is public. Its push address is switched off in git's
// config, so a plain `git push` goes nowhere. This script switches it on for its own push and off again.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const dry = process.argv.includes('--dry');
const allowedMail = 'app-spike@users.noreply.github.com';
const identity = `app-spike <${allowedMail}>`; // the one author and committer of every commit
const remote = 'public';
const off = 'off-except-inside-app-push';

// Shapes of secrets and of a path of a PC. Names and other private words are not listed in this public
// file: the outside scrub check holds that list. Each pattern (and its printed source) is written so that
// this file does not match itself.
const banned = [
  /sk-an[t]-/,
  /\b[0-9a-f]{32}\.acces[s]\b/i, // a Cloudflare service token id (the header names are public; their values are not)
  /\b[0-9a-f]{64}\b/i, // a Cloudflare service token secret, or any other 64-hex key
  /EXPO_TOKE[N]=/,
  /-----BEGIN [A-Z ]+-----/,
  /gh[pousr]_[A-Za-z0-9]{30,}/, // a GitHub token
  /github_pa[t]_[A-Za-z0-9_]{20,}/, // a GitHub fine-grained token
  /eyJ[A-Za-z0-9_-]{8,}\.eyJ/, // a signed web token (JWT)
  /C:[\\/]+Users/i,
];
const mail = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

const git = (...args) => {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`);
  return r.stdout;
};

const lineHits = (text, where) => {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const re of banned) if (re.test(line)) hits.push(`${where(i)}: ${re}`);
    if ((line.match(mail) || []).some((m) => m !== allowedMail)) hits.push(`${where(i)}: mail address`);
  });
  return hits;
};

// The push address is off before anything else, also when an earlier run of this script was killed.
git('remote', 'set-url', '--push', remote, off);

const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
  .split('\0').filter((f) => f && fs.existsSync(path.join(dir, f)));
// Every commit not yet on a remote: its author, its committer, its message and its whole diff.
const log = git('log', '-p', '--format=fuller', 'HEAD', '--not', '--remotes');

// 1. The outside scrub check on every file that git would see, and on the text of every commit to be pushed.
const scrub = process.env.SCRUB_CHECK;
let scrubExit = 'not run: SCRUB_CHECK is not set';
if (scrub) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'app-push-'));
  const logFile = path.join(tmp, 'commits-to-push.txt');
  fs.writeFileSync(logFile, log);
  const r = spawnSync(process.execPath, [scrub, ...files.map((f) => path.join(dir, f)), logFile], { encoding: 'utf8' });
  fs.rmSync(tmp, { recursive: true, force: true });
  scrubExit = r.status;
  console.log(`scrub-check: exit ${r.status}`);
  console.log(r.stdout.split('\n').filter((l) => l && !l.startsWith('clean')).join('\n'));
}

// 2. Own scan: the whole tree, then every commit not yet on a remote.
const treeHits = files.flatMap((f) => lineHits(fs.readFileSync(path.join(dir, f), 'utf8'), (i) => `tree ${f}:${i + 1}`));
const commitHits = [];
let commit = '';
let commits = 0;
for (const line of log.split('\n')) {
  if (line.startsWith('commit ')) { commit = line.slice(7, 19); commits++; }
  // The header lines of a commit start at column 0 (its message is indented, its diff lines start with a sign or a space).
  const who = /^(Author|Commit): +(.*)$/.exec(line);
  if (who && who[2] !== identity) commitHits.push(`commit ${commit}: ${who[1].toLowerCase()} is not the neutral identity`);
  const when = /^(AuthorDate|CommitDate): +(.*)$/.exec(line);
  if (when && !when[2].endsWith(' +0000')) commitHits.push(`commit ${commit}: ${when[1]} is not in UTC`);
  commitHits.push(...lineHits(line, () => `commit ${commit}`));
}

const hits = [...treeHits, ...commitHits];
const pass = scrubExit === 0 && hits.length === 0;
console.log(`tree: ${files.length} files, ${treeHits.length} hits`);
console.log(`commits to push: ${commits}, ${commitHits.length} hits`);
for (const h of hits) console.log(`HIT ${h}`);

let result = pass ? (dry ? 'dry: pass, not pushed' : 'push') : 'refused';
if (pass && !dry) {
  git('remote', 'set-url', '--push', remote, git('remote', 'get-url', remote).trim());
  let r;
  try { r = spawnSync('git', ['-C', dir, 'push', remote, 'HEAD'], { encoding: 'utf8' }); }
  finally { git('remote', 'set-url', '--push', remote, off); }
  result = r.status === 0 ? 'pushed' : `push failed: ${r.stderr.trim()}`;
}
console.log(result);

fs.appendFileSync(path.join(dir, 'app-push.log'), JSON.stringify({
  time: new Date().toISOString(), dry, head: git('rev-parse', 'HEAD').trim(),
  scrubExit, files: files.length, commits, hits, result,
}) + '\n');
process.exit(pass && !result.startsWith('push failed') ? 0 : 1);
