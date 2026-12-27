// The earlier talk as his days, and in each day as stretches of talk with their hour. A new day begins at five in the morning, because he talks with
// her past midnight; a new stretch, where nobody has said anything for half an hour. Pure, so a test can run it.
import { earlier } from '../../look/measures.ts';
import { TALKED } from '../../look/words.ts';
import type { ThreadItem } from '../../shell/thread.ts';
import { eastern } from '../../time/eastern.ts';

const HOUR = 3_600_000;
const day = (at: number) => { const e = eastern(at - earlier.morning * HOUR); return `${e.date} ${e.year}`; };
const evening = (at: number) => { const [, h, m] = /^(\d+):\d+ (AM|PM)$/.exec(eastern(at).time)!; return m === 'PM' && Number(h) % 12 + 12 >= earlier.evening; };

// name: the first stretch of a day carries the day and its hour, a later one the hour alone. No line has a time of its own
export type Stretch = { name: string; lines: readonly ThreadItem[] };
export function stretchesOf(items: readonly ThreadItem[], now: number): Stretch[] {
  const all: ThreadItem[][] = [], same = (a: ThreadItem, b: ThreadItem) => day(a.at) === day(b.at);
  for (const x of items) { const last = all.at(-1); if (last && same(last[0], x) && x.at - last.at(-1)!.at < earlier.quietMs) last.push(x); else all.push([x]); }
  return all.map((lines, n) => { const [first] = lines, hour = eastern(first.at).time; return { name: n && same(all[n - 1][0], first) ? hour : `${nameOf(first.at, now)} · ${hour}`, lines }; });
}
// first: when that day's talk began. Yesterday's is `Last night` when it began in the evening, or past midnight
function nameOf(first: number, now: number): string {
  const back = [0, 1, 2, 3, 4, 5, 6].find((n) => day(now - 24 * n * HOUR) === day(first)), e = eastern(first - earlier.morning * HOUR);
  if (back === 0) return TALKED.days.today;
  if (back === 1) return evening(first) || eastern(first).date !== e.date ? TALKED.days.night : TALKED.days.yesterday;
  return back ? TALKED.week[e.weekday as keyof typeof TALKED.week] : e.date;
}
// the last words stay together, so that no line of a list ends in one or two stray ones
export function kept(text: string): string {
  const w = text.trim().split(' '), last = [w.pop()!];
  while (last.length < 3 && w.length > 2 && last.join(' ').length < 12) last.unshift(w.pop()!);
  return [...w, last.join('\u00a0')].join(' ');
}
