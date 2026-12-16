// Pure TypeScript base64 encoder/decoder (works identically on Hermes iOS and Node without Buffer/atob).
const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const CODES = Uint8Array.from(CHARS, (c) => c.charCodeAt(0));
const STEP = 8190;   // bytes a piece: a string grows by whole pieces, not by one letter (a long note is millions of letters)
const REV = new Int16Array(128).fill(-1);
for (let i = 0; i < CHARS.length; i++) REV[CHARS.charCodeAt(i)] = i;

export function bytesToBase64(bytes: Uint8Array): string {
  const n = bytes.length, out: string[] = [], piece = new Uint8Array((STEP / 3) * 4);
  for (let from = 0; from < n; from += STEP) {
    const end = Math.min(n, from + STEP);
    let at = 0;
    for (let i = from; i < end; i += 3) {
      const triple = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
      piece[at++] = CODES[triple >> 18];
      piece[at++] = CODES[(triple >> 12) & 63];
      piece[at++] = i + 1 < n ? CODES[(triple >> 6) & 63] : 61;   // 61: "="
      piece[at++] = i + 2 < n ? CODES[triple & 63] : 61;
    }
    out.push(String.fromCharCode.apply(null, piece.subarray(0, at) as unknown as number[]));
  }
  return out.join('');
}

export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  if (clean.length === 0) return new Uint8Array(0);
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const out = new Uint8Array((clean.length / 4) * 3 - pad);
  let at = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = REV[clean.charCodeAt(i)] ?? 0;
    const c1 = REV[clean.charCodeAt(i + 1)] ?? 0;
    const c2 = clean[i + 2] === '=' ? 0 : (REV[clean.charCodeAt(i + 2)] ?? 0);
    const c3 = clean[i + 3] === '=' ? 0 : (REV[clean.charCodeAt(i + 3)] ?? 0);
    const triple = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (at < out.length) out[at++] = (triple >> 16) & 255;
    if (at < out.length) out[at++] = (triple >> 8) & 255;
    if (at < out.length) out[at++] = triple & 255;
  }
  return out;
}
