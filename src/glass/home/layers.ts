// What she holds, in its three layers. The order inside each is hers. Pure, so a test can run it.
import type { Held, Reminder, Thing } from '../../contract/things.ts';

export type Night = { name: string; things: readonly Thing[] };
export type Layers = { due: readonly Reminder[]; needs: readonly Thing[]; ahead: readonly Reminder[]; motion: readonly Thing[]; resting: readonly Thing[]; done: readonly Night[]; nothing: boolean };
export function layersOf({ things, reminders = [], rests }: Held): Layers {
  const stand = (...s: Thing['stands'][]) => things.filter((x) => s.includes(x.stands)), done: { name: string; things: Thing[] }[] = [];
  // done, with neither a night nor a result: a page that lies in a place, and nothing she did
  for (const x of stand('done', 'failed')) { if (x.stands === 'done' && !x.night && !x.result) continue; const last = done.at(-1), name = x.night ?? ''; if (last && last.name === name) last.things.push(x); else done.push({ name, things: [x] }); }
  const due = reminders.filter((r) => r.due), ahead = reminders.filter((r) => !r.due), needs = stand('yes', 'ready'), motion = [...stand('now'), ...stand('waiting')];
  return { due, needs, ahead, motion, resting: rests ? stand('resting') : [], done, nothing: !due.length && !ahead.length && !needs.length && !motion.length && !rests };
}
