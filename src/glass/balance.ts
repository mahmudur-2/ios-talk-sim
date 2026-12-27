// Lines that end evenly, for an iPhone and a browser alike (React Native has no word for it): as few lines as the greatest width allows,
// and no line that ends in one stray word. Pure, so a test can run it. widths: of each word; tied: a word that stays with the one before it, where a
// line can hold them; back: the words of each line, by number.
export function balanced(widths: readonly number[], space: number, max: number, tied: readonly boolean[] = []): number[][] {
  const all: number[][] = [], long = (words: readonly number[]) => words.reduce((sum, i) => sum + widths[i], space * (words.length - 1));
  widths.forEach((_, i) => { if (tied[i] && long([...all.at(-1)!, i]) <= max) all.at(-1)!.push(i); else all.push([i]); });
  const set = (wide: number) => {
    const lines: number[][] = [];
    let at = Infinity;
    for (const words of all) { const w = long(words); if (at + space + w > wide) { lines.push([...words]); at = w; } else { lines.at(-1)!.push(...words); at += space + w; } }
    return lines;
  };
  const best = set(max);
  if (best.length < 2) return best;
  let low = Math.max(...all.map(long)), high = max;
  while (high - low > 0.5) { const mid = (low + high) / 2; if (set(mid).length > best.length) low = mid; else high = mid; }
  return set(high);
}
