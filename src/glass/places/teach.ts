// What of Teach's sentences is true today, from what she names. Pure, so a test can ask it.
import { TEACH } from '../../look/words.ts';

const NAMED: readonly string[] = ['talk', 'history', 'toss', 'holds', 'reminders'];              // these she names herself; the others are tools that she has whenever she talks
export const teachOf = (can: readonly string[]) => ({
  can: can.includes('talk') ? TEACH.can[1].filter((l) => !NAMED.includes(l.by) || can.includes(l.by)) : [],
  ends: TEACH.ends[1].filter((l) => !can.includes(l.until)),
});
