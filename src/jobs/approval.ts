// His yes to a thing that may not happen without it: her `ask` on the line (talk/needs.ts), a card on the glass (glass/Ask.tsx), and her `record` of what became of it.
// - One card at a time, the newest: a new ask takes the place of the one before it. She asks anew for what still waits, so nothing is lost with the old one.
// - His yes carries the action and the target letter for letter as she sent them; her side takes no other. It goes out once. No record of it after SENT_MS: he may slide
//   again (a yes that came through all the same is answered with `used`). That is longer than a line without its wire is kept (talk/steady.ts): before, a yes could wait
//   there for the new wire while he said "Not now", and went out all the same.
// - It goes by itself: HELD_MS after her record that it is done, also when he said his yes aloud; SAID_MS after one that says why not, or after its time was over: so he
//   never lets go at the end of a slide and finds the card gone without a word.
// - His no takes it away at once, and her side learns it where the line is open.
// - He answers the card that he reads (to). A new one that came in the moment in which he let go, and that the glass had not drawn yet, gets neither his yes nor his no.
import type { NeedFromHer, NeedToHer, Why } from '../talk/needs.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

// asks: it waits for him; away: so it does, and his last yes did not get out; sent: his yes is on its way; held: it is done; else: it is not, and why
export type Ask = { id: string; action: string; target: string; stands: 'asks' | 'away' | 'sent' | 'held' | Why };
export const SENT_MS = 25_000, HELD_MS = 1_600, SAID_MS = 7_000;

export function makeApproval(o: { send: (j: NeedToHer) => boolean; onChange: () => void; clock?: Clock; now?: () => number }) {
  const clock = o.clock ?? realClock, now = o.now ?? Date.now;
  let ask: Ask | null = null, until = 0, wait: (() => void) | undefined;
  const goes = () => { ask = null; wait?.(); wait = undefined; o.onChange(); };
  // ms: after them, next
  const stand = (stands: Ask['stands'], ms: number, next: () => void = goes) => {
    if (!ask) return;
    ask = { ...ask, stands };
    wait?.(); wait = clock(ms, () => { wait = undefined; next(); });
    o.onChange();
  };
  const waits = (stands: 'asks' | 'away') => stand(stands, Math.max(0, until - now()), () => stand('late', SAID_MS));
  const reads = (to: Ask) => to.id === ask?.id && to.action === ask.action && to.target === ask.target;
  return {
    now: () => ask,
    receive(e: NeedFromHer) {
      if (e.type === 'ask') {
        if (e.until <= now() || (e.id === ask?.id && ask.stands === 'sent')) return;
        ask = { id: e.id, action: e.action, target: e.target, stands: 'asks' }; until = e.until;
        waits('asks');
      } else if (e.type === 'record' && e.id === ask?.id) stand(e.held ? 'held' : e.why ?? 'unknown', e.held ? HELD_MS : SAID_MS);
    },
    yes(to: Ask) {
      if (!ask || !reads(to) || (ask.stands !== 'asks' && ask.stands !== 'away')) return;
      if (now() > until) return stand('late', SAID_MS);
      if (o.send({ type: 'yes', id: ask.id, action: ask.action, target: ask.target, how: 'slide' })) stand('sent', SENT_MS, () => waits('asks')); else waits('away');
    },
    no(to: Ask) { if (!ask || !reads(to)) return; if (ask.stands === 'asks' || ask.stands === 'away') o.send({ type: 'no', id: ask.id }); goes(); },
    close() { ask = null; wait?.(); wait = undefined; },
  };
}
export type Approval = ReturnType<typeof makeApproval>;
