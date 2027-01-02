// What a red flow leaves behind, said in a few lines at once: the next flow starts the app anew. For a person who reads the log of the run; it judges nothing.
//   node .maestro/red.mjs <the tool's folder of that flow> <the name of the app's process>
// It reads only what the tool kept: the red step, every part with a name or a word that stood on the glass at that step, and what became of every finger the tool
// played. The tool says "completed" also for a finger that the simulator lost or took away (Maestro issue 3686), so a red step alone does not say whose it is.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const [folder, app] = process.argv.slice(2), all = fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
const like = (end) => all.filter((f) => f.replaceAll('\\', '/').includes(end)).sort(), json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

for (const f of like('/commands.json')) for (const { command, metadata: m } of json(f)) if (m?.status === 'FAILED') console.log(`the red step: ${JSON.stringify(command)}\n  from ${new Date(m.timestamp).toISOString().slice(11, 23)} on, for ${(m.duration / 1000).toFixed(1)} s`);

// what the stand-in of her server answered last: a step that compares its counts says only that they were not as they should be
const said = like('/maestro.log').flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.includes('JsConsole: stub /')));
if (said.length) console.log(`her side said last: ${said.at(-1).replace(/^.*JsConsole: stub /, '').slice(0, 3000)}`);

console.log('on the glass at that step:');
let parts = 0;
const walk = (n) => { const a = n?.attributes ?? {}, id = a['resource-id'], words = [...new Set([a.accessibilityText, a.value, a.text, a.hintText])].filter(Boolean).join(' | ').slice(0, 160);
  if (id || words) { parts++; console.log(`  ${id || '(no name)'}${a.selected === 'true' ? ' (chosen)' : ''}: ${words}  ${a.bounds ?? ''}`); }
  for (const c of n?.children ?? []) walk(c); };
for (const f of like('/screen-hierarchy/').slice(-1)) walk(json(f));
if (!parts) console.log('  nothing of it was kept');

// One finger in the simulator's log: the test service says what it plays ("Synthesizing event", then "Touch down at"); backboardd says what became of it
// ("contact 2 presence: touching", then "none"; or its touchscreen went away with the finger still on it), and counts it ("touchstats"); and the app's own
// window gets it ("Sending UIEvent type: 0"), the first word when it comes and the last when it leaves or is taken away: written when the app comes to it, so an
// app that was busy hears of both late and in one go. What the app's own sound says then (modules/sound: "open: road ...") shows whether a talk was tried
const AT = /^\d{4}-\d\d-\d\d ((\d\d):(\d\d):(\d\d\.\d{3}))/, s = (ms) => `${(ms / 1000).toFixed(2)} s`, fingers = [];
for (const f of like('/logs/device-simulator.log')) {
  let t = null, body = false, count = false;
  for await (const line of readline.createInterface({ input: fs.createReadStream(f, 'utf8'), crlfDelay: Infinity })) {
    const m = AT.exec(line), at = m && { says: m[1], ms: (+m[2] * 3600 + +m[3] * 60 + +m[4]) * 1000 };
    if (!at) {                                                             // it belongs to the line before
      const played = body && /^\s+Touch (down|up) at ([\d.]+, [\d.]+), offset=([\d.]+)s/.exec(line);
      if (played?.[1] === 'down') { t.where = played[2]; fingers.push(t); } else if (played) t.planned = +played[3] * 1000;
      if (count) { t.raw[t.raw.length - 1] += ` ${line.trim()}`; const to = /^\s+(\S+)\.\d+ contextID/.exec(line); if (to) t.to.push(to[1]); if (/^\]/.test(line)) count = false; }
      continue;
    }
    body = count = false;
    if (/testmanagerd\[.*Synthesizing event/.test(line)) { t = { at, down: null, up: null, taken: null, app: [], sound: [], to: [], raw: [] }; body = true; continue; }
    if (!t) continue;
    if (line.includes(` ${app}[`)) { if (/Sending UIEvent type: 0;.*to window:/.test(line)) t.app.push(at); else if (line.includes('[phone-sound:')) t.sound.push(`${at.says} ${line.replace(/^.*\[phone-sound:\w+\] /, '').slice(0, 120)}`); }
    if (!line.includes('BackBoard:TouchEvents]') || /scene host settings|setProperty|restore persistent|already have a main|Touch entered/.test(line)) continue;
    t.raw.push(line.slice(11));
    if (/presence: touching/.test(line)) t.down ??= at;
    else if (/presence: none/.test(line)) t.up ??= at;
    else if (/contacts: contacts: \[[^\]]|canceling paths/.test(line)) t.taken ??= at;
    count = line.includes('touchstats');
  }
}
console.log(`what became of the fingers that the tool played (${fingers.length}). A hold that did nothing is the app's own fault if the simulator had the finger down for 0.35 s or more and the app got it at all (a short time ON THE APP then: it was busy and heard of it late); a touch, if it was lifted and the app got it:`);
for (const [n, t] of fingers.entries()) {
  const end = !t.down ? 'it NEVER CAME DOWN' : t.up ? `it came down and was lifted after ${s(t.up.ms - t.down.ms)}` : t.taken ? `it came down and was TAKEN AWAY after ${s(t.taken.ms - t.down.ms)}` : 'it came down, and this log has no end of it';
  const on = t.app.length ? `ON THE APP from ${t.app[0].says} for ${s(t.app.at(-1).ms - t.app[0].ms)} (${t.app.length} words of it${t.down ? `, the first ${Math.round(t.app[0].ms - t.down.ms)} ms after it came down` : ''})` : 'NEVER ON THE APP';
  console.log(`  ${t.at.says} at ${t.where}, played for ${s(t.planned)}: ${on}; for the simulator ${end}, and it went to ${t.to.join(', ') || 'nobody'}${t.sound.length ? `; then the app's sound: ${t.sound.join(' / ')}` : ''}`);
  if (!t.up || !t.app.length || n === fingers.length - 1) for (const line of t.raw) console.log(`      ${line.slice(0, 420)}`);
}
