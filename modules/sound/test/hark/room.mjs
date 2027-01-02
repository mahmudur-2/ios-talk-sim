// A voice in a room, heard by a phone: node room.mjs <folder of 16 kHz sounds> <out folder> <metres> <noise, dB under the voice> [a long sound: the talk of a TV in another corner]
// The room is 5 x 4 x 2.6 m with soft walls (image sources; its echo dies in about 0.4 s, as in a furnished bedroom). What the phone gets has the level that a phone's microphone gives at that distance.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const [from, to, metres, under, tv] = process.argv.slice(2), R = 16000, C = 343, ROOM = [5, 4, 2.6], PHONE = [1.2, 1.1, 0.8], soft = 0.78;
const read = (f) => { const b = readFileSync(f); let at = 12; while (b.toString('latin1', at, at + 4) !== 'data') at += 8 + b.readUInt32LE(at + 4); const n = Math.min(b.readUInt32LE(at + 4), b.length - at - 8) >> 1; return Float32Array.from({ length: n }, (_, i) => b.readInt16LE(at + 8 + 2 * i) / 32768); };
const save = (f, x) => { const b = Buffer.alloc(44 + 2 * x.length); b.write('RIFF', 0); b.writeUInt32LE(36 + 2 * x.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(2 * R, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(2 * x.length, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + 2 * i)); writeFileSync(f, b); };
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
function echo(src) {
  const h = new Float32Array(Math.round(0.4 * R)), N = 9;
  for (let x = -N; x <= N; x++) for (let y = -N; y <= N; y++) for (let z = -N; z <= N; z++) for (let u = 0; u < 8; u++) {
    const p = [u & 1, (u >> 1) & 1, (u >> 2) & 1], n = [x, y, z], at = n.map((k, i) => (1 - 2 * p[i]) * src[i] + 2 * k * ROOM[i] - PHONE[i]), d = Math.hypot(...at), t = (d / C) * R;
    if (t >= h.length - 2) continue;
    const hits = n.reduce((s, k, i) => s + Math.abs(k - p[i]) + Math.abs(k), 0), g = soft ** hits / (4 * Math.PI * Math.max(0.1, d)), i = Math.floor(t), f = t - i;
    h[i] += g * (1 - f); h[i + 1] += g * f;
  }
  return h;
}
const through = (x, h) => { const y = new Float32Array(x.length + h.length); for (let i = 0; i < h.length; i++) { const g = h[i]; if (Math.abs(g) > 1e-4) for (let j = 0; j < x.length; j++) y[i + j] += g * x[j]; } return y; };
const loud = (x) => { let m = 0; const n = 1600; for (let i = 0; i + n <= x.length; i += n) { let s = 0; for (let j = i; j < i + n; j++) s += x[j] * x[j]; m = Math.max(m, s / n); } return Math.sqrt(m); };
mkdirSync(to, { recursive: true });
const files = readdirSync(from).filter((f) => f.endsWith('.wav')).sort(), m = Number(metres), noise = tv ? read(tv) : null, hTv = tv ? echo([4.6, 3.4, 1.0]) : null;
files.forEach((f, n) => {
  const turn = (n * 2.399963) % (Math.PI / 2), at = [Math.min(4.8, PHONE[0] + m * Math.cos(turn)), Math.min(3.8, PHONE[1] + m * Math.sin(turn) * 0.9), 1.5], near = Math.hypot(at[0] - PHONE[0], at[1] - PHONE[1], at[2] - PHONE[2]), y = through(read(`${from}/${f}`), echo(at));
  const want = 0.06 / Math.max(0.35, near), k = want / loud(y), pad = Math.round(0.6 * R), out = new Float32Array(y.length + 2 * pad); for (let i = 0; i < y.length; i++) out[pad + i] = y[i] * k;
  const level = want * 10 ** (-Number(under) / 20), part = noise ? through(noise.subarray(Math.floor(rnd() * (noise.length - out.length - 1))).subarray(0, out.length), hTv).subarray(0, out.length) : Float32Array.from({ length: out.length }, () => rnd() - 0.5), q = level / (loud(part) || 1);
  for (let i = 0; i < out.length; i++) out[i] += part[i] * q;
  save(`${to}/${f}`, out);
});
console.log('room:', to.split('/').pop(), files.length, 'sounds,', metres, 'm, noise', under, 'dB under');
