// What stands in Make and in Think: from the things she holds, and from the list of what she reminds him of. The order inside each part is hers. Pure, so a test can run it.
import type { Thing, ThingOf } from '../../contract/things.ts';
import { work } from '../../look/measures.ts';
import { TALKED, WORK } from '../../look/words.ts';
import type { Ring } from '../../talk/needs.ts';
import { eastern } from '../../time/eastern.ts';

const HOUR = 3_600_000;
const stand = (things: readonly Thing[], ...s: Thing['stands'][]) => things.filter((x) => s.includes(x.stands));
const isMade = (x: Thing): x is ThingOf<'made'> => x.kind === 'made';

// Make. alive: what she is on right now, then what waits for its turn and what waits for him; pages: what has a picture of its own, also while it waits for him; rest: what else she did
export function madeOf(things: readonly Thing[]) {
  const mine = things.filter((x) => x.lives === 'make'), still = stand(mine, 'yes', 'ready', 'done', 'failed'), others = still.filter((x) => !isMade(x));
  return { alive: [...stand(mine, 'now'), ...stand(mine, 'waiting'), ...stand(others, 'yes', 'ready')], pages: still.filter(isMade), rest: stand(others, 'done', 'failed') };
}
// Think. ahead: a reminder whose hour has come is none of it any more, although her list still has it for a while; found: what did not work out is no finding
export function thoughtOf(things: readonly Thing[], reminds: readonly Ring[], now: number) {
  const mine = things.filter((x) => x.lives === 'think');
  return { on: [...stand(mine, 'now'), ...stand(mine, 'waiting')], ahead: reminds.filter((r) => r.at > now), found: stand(mine, 'yes', 'ready', 'done') };
}

// What he asked to see in a talk ("show me"): a drawing of hers, or a text to copy. It lies in Think, and it says when she began it. fresh: one that he has not had before him and that was begun since this talk began (since; 0: no talk
// is open), the newest first. New to the phone alone would not do: a line that comes back, or a long list from which something goes, brings old ones too. LATE_MS: two clocks, and the word before the press
const LATE_MS = 10_000;
export function drawnOf(things: readonly Thing[], knew: readonly string[], since: number) {
  const mine = things.filter((x) => x.lives === 'think' && x.stands === 'done' && x.at !== undefined), all = mine.map((x) => x.id);
  return { all, knows: [...new Set([...knew, ...all])], fresh: since ? mine.find((x) => !knew.includes(x.id) && x.at! >= since - LATE_MS)?.id : undefined };
}

// a change so small that its words say it: what stood there, and what stands there now
export function wordsOf(x: Thing): readonly [before: string, after: string] | null {
  if (x.kind !== 'change' || !('words' in x.body.before) || !('words' in x.body.after)) return null;
  const was = x.body.before.words, is = x.body.after.words;
  return was.length === 1 && is.length === 1 && was[0].length + is[0].length <= work.few ? [was[0], is[0]] : null;
}
const bare = (s: string) => s.trim().replace(/[ .!?…]+$/, '').toLowerCase(), back = (x: Thing) => !!x.answers?.some((a) => a.id === 'back');
export const same = (a: string, b: string) => bare(a) === bare(b);       // one sentence never stands twice, large and small
// under its name: her last step while she is on it; why it did not work, or that he took it back; the words that changed; else her sentence, where it says more than the name
export function underOf(x: Thing): string {
  const says = (x.stands === 'now' && x.steps?.[0]) || ((x.stands === 'failed' || back(x)) && x.result?.says) || wordsOf(x)?.join(' → ') || x.line;
  return same(says, x.title) ? '' : says;
}
export const whenOf = (x: Thing): string => (back(x) && x.result?.says) || x.shelf || x.came.when;

// an hour that is ahead, as people say it: '5:00 PM', 'Tomorrow, 9:00 AM', 'Sunday, 6:00 PM', and from a week on 'January 12, 6:00 PM'. The second look at each day is for the night before the clocks go forward: 24 hours after
// half past eleven the day after that has begun already
export function hourOf(at: number, now: number): string {
  const day = (t: number) => eastern(t).date, e = eastern(at), far = at - now > 7 * 24 * HOUR ? -1 : [0, 1, 2, 3, 4, 5, 6].findIndex((n) => [0, HOUR].some((h) => day(now + 24 * n * HOUR - h) === e.date));
  return far === 0 ? e.time : `${far === 1 ? WORK.tomorrow : far > 1 ? TALKED.week[e.weekday as keyof typeof TALKED.week] : e.date}, ${e.time}`;
}
