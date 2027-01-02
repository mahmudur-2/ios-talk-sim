// A sentence with handles, taken apart: "[Say all of it]. I won't cut in." A word is a row of parts, and a part with a number belongs to
// the handle of that number. free: these are her own words or his, no sentence of the app: a bracket in them is a bracket. A hard space keeps two
// words together. Pure, so a test can run it.
// literal: the same for words of hers that come to stand in a sentence with handles (a file is called [id].tsx): an unseen mark before a bracket says that it is only one
const MARK = '\u2060', HOOKS = /((?<!\u2060)[[\]])/;
export const literal = (text: string) => text.replace(/[[\]]/g, `${MARK}$&`);
export type Part = { t: string; h: number | null };
export function atoms(text: string, free = false): Part[][] {
  const out: Part[][] = [], words = text.split(/[ \t\r\n]+/).filter(Boolean);
  if (free) return words.map((t) => [{ t, h: null }]);
  let h: number | null = null, n = 0;
  for (const word of words) {
    const parts: Part[] = [];
    for (const bit of word.split(HOOKS)) { if (bit === '[') h = n++; else if (bit === ']') h = null; else if (bit) parts.push({ t: bit, h }); }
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
export const plain = (text: string) => text.replace(/(?<!\u2060)[[\]]/g, '').replaceAll(MARK, '');   // as it is read aloud
export const handlesOf = (text: string) => [...text.matchAll(/(?<!\u2060)\[((?:[^\]]|(?<=\u2060)\])+)\]/g)].map((m) => plain(m[1]));
