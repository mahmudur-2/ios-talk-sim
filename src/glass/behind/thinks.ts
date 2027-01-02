// Her name with what stands under it: who thinks for her now, as a sentence whose two words he can change, and one quiet line while that is his own choice.
// The names draw it (Names.tsx), home says it (shell/brain.ts). Pure, so a test can run it.
import type { Act, Mind } from '../../contract/things.ts';
import { TALKED, THINKS } from '../../look/words.ts';
import type { Brain, Change, Stand, Thinks } from '../../shell/brain.ts';
import { eastern } from '../../time/eastern.ts';
import { saying } from '../places/sentence.ts';

export const BRAIN = 'brain';                            // what her side names when he can choose; and the id of that sentence, so a touch on it is for home's address and no act of his day
const DAY = 24 * 3_600_000;
// until when: the hour within a day, then the name of the day, and its date once that name could be two days
const until = (at: number, now: number) => { const e = eastern(at); return at - now < DAY ? e.time : at - now < 6 * DAY ? TALKED.week[e.weekday as keyof typeof TALKED.week] : e.date; };
const why = (b: Brain, now: number) => [b.why, b.until && b.until > now ? `${THINKS.until} ${until(b.until, now)}` : ''].filter(Boolean).join(' ');

// she stands first among the names, also where her side sends no others
export function herMinds(all: readonly Mind[] = [], { thinks: t, is }: Stand, now = Date.now()): Mind[] {
  const [her = { id: 'herself', stands: 'in' } as Mind, ...others] = all;
  if (!t) return [her, ...others];
  const called = (list: readonly { id: string; name: string }[], id: string) => list.find((x) => x.id === id)!.name, p = t.pick;
  const differs = !!p && ((p.brain ?? t.usual.brain) !== t.usual.brain || (p.effort ?? t.usual.effort) !== t.usual.effort), chosen = t.brains.find((b) => b.id === p?.brain && b.id !== t.now.brain);
  // his choice may be one that cannot think now, and then another does: the line says that, and not "for today". In one piece, so that only the way back begins a second line
  const first = is && is !== 'sent' ? THINKS.not[is] : !differs ? '' : chosen ? `${[chosen.name, why(chosen, now)].filter(Boolean).join(' · ')}.`.replaceAll(' ', '\u00a0') : p?.stays ? THINKS.stays : THINKS.today;
  return [{
    ...her, caption: [first, differs ? `[${THINKS.back}]` : ''].filter(Boolean).join(' ') || undefined,
    as: {
      id: BRAIN, says: saying(saying(THINKS.says, 0, called(t.brains, t.now.brain)), 1, called(t.efforts, t.now.effort)), choices: [t.brains.map((b) => b.name), t.efforts.map((e) => e.name)],
      off: t.brains.filter((b) => !b.can).map((b) => [b.name, why(b, now)] as const), waits: is === 'sent',
    },
  }, ...others];
}

// his touch, in the words of home's address. The line under the sentence has one handle, and the sentence two
export function changeOf(t: Thinks, { does, with: words }: Act): Change | null {
  if (does === 'touch') return { usual: true };
  const brain = t.brains.find((b) => b.name === words), effort = t.efforts.find((e) => e.name === words);
  return brain ? { brain: brain.id } : effort ? { effort: effort.id } : null;
}
