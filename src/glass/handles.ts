// A sentence with handles, taken apart: "[Say all of it]. I won't cut in." A word is a row of parts, and a part with a number belongs to
// the handle of that number. free: these are her own words or his, no sentence of the app: a bracket in them is a bracket. A hard space keeps two
// words together. Pure, so a test can run it.
export type Part = { t: string; h: number | null };
export function atoms(text: string, free = false): Part[][] {
  const out: Part[][] = [], words = text.split(/[ \t\r\n]+/).filter(Boolean);
  if (free) return words.map((t) => [{ t, h: null }]);
  let h: number | null = null, n = 0;
  for (const word of words) {
    const parts: Part[] = [];
    for (const bit of word.split(/([[\]])/)) { if (bit === '[') h = n++; else if (bit === ']') h = null; else if (bit) parts.push({ t: bit, h }); }
    if (parts.length) out.push(parts);
  }
  return out;
}
// the words of a short handle stay together: which word may not begin a line, because it belongs to the one before it
const SHORT = 4;
export function tied(words: readonly Part[][]): boolean[] {
  const count = (h: number) => words.filter((w) => w.some((p) => p.h === h)).length;
  return words.map((w, i) => { const h = w[0].h; return i > 0 && h !== null && words[i - 1].at(-1)!.h === h && count(h) <= SHORT; });
}
export const plain = (text: string) => text.replace(/[[\]]/g, '');                       // as it is read aloud
export const handlesOf = (text: string) => [...text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
