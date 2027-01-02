// What of a line is another one now: the words that both have at its start, those between, and the words that both have at its end. Pure, so a test can run it.
export type Parts = readonly [same: string, other: string, same: string];
const few = 0.6;                                                            // where more than this of a line is new there is nothing to point at
export function changedIn(before: string, after: string): readonly [Parts, Parts] {
  const a = before.split(/(\s+)/), b = after.split(/(\s+)/), least = Math.min(a.length, b.length);
  let from = 0, to = 0;
  while (from < least && a[from] === b[from]) from++;
  while (to < least - from && a[a.length - 1 - to] === b[b.length - 1 - to]) to++;
  const cut = (w: readonly string[]): Parts => [w.slice(0, from).join(''), w.slice(from, w.length - to).join(''), w.slice(w.length - to).join('')];
  return [cut(a), cut(b)];
}
// line by line, where there are as many of them; else there is only the one and the other
export function changedLines(before: readonly string[], after: readonly string[]): readonly [readonly Parts[], readonly Parts[]] {
  if (before.length !== after.length) return [before, after].map((lines) => lines.map((s): Parts => [s, '', ''])) as unknown as readonly [Parts[], Parts[]];
  const all = before.map((s, i) => changedIn(s, after[i])), words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const plain = (s: Parts, whole: string): Parts => (words(s[1]) > 1 && words(s[1]) > few * words(whole) ? [whole, '', ''] : s);
  return [all.map(([p], i) => plain(p, before[i])), all.map(([, p], i) => plain(p, after[i]))];
}
