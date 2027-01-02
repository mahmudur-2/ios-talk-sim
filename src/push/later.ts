// Her reminders ring on his phone by themselves, also while it is locked, without a network, without our PCs and without a key of Apple: when her server says which ones are ahead, the phone sets a
// notice of its own for each, takes those away that are no longer ahead, and answers which ones it rings, so that she sends no second one for them (push/rings.ts is for those the phone never heard of).
// In a talk she says it herself at its minute, so its notice is taken away a minute before; after the talk all that are still ahead are set again. The iPhone asks him once whether this app may give
// notices, and not into a talk: its question would lie over it.
import type { NeedToHer, Ring } from '../talk/needs.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

export type NativeLater = { later(id: string, title: string, body: string, at: number): Promise<boolean>; never(ids: string[]): void; waiting(): Promise<string[]> };
export type Later = { has: (all: readonly Ring[]) => void; talks: (open: boolean) => void };
const SAYS_MS = 60_000, LONG_MS = 12 * 3_600_000;                            // so long before its minute her own word takes over; no talk lasts longer than that

export function makeLater(native: NativeLater, send: (j: NeedToHer) => void, clock: Clock = realClock, now: () => number = Date.now): Later {
  let all: readonly Ring[] | null = null, next = false, talk = false, works = false, offs: (() => void)[] = [];
  // her word takes over from the notices whose minute comes while they talk
  const says = () => { offs.forEach((off) => off()); offs = !talk ? [] : (all ?? []).filter((r) => r.at - now() < LONG_MS).map((r) => clock(Math.max(0, r.at - SAYS_MS - now()), () => native.never([r.id]))); };
  async function goes() {
    if (works) return;
    works = true;
    while (next && !talk && all) {
      const list = all, rings: string[] = [];
      next = false;
      try {
        const gone = (await native.waiting()).filter((id) => !list.some((r) => r.id === id));
        if (gone.length) native.never(gone);
        for (const r of list) if (await native.later(r.id, r.title, r.body, r.at)) rings.push(r.id);
      } catch { /* the phone did not take them: she rings him the other way */ }
      if (!next) send({ type: 'reminders', rings });
    }
    works = false;
  }
  return { has: (list) => { all = list; next = true; says(); void goes(); }, talks: (open) => { talk = open; says(); if (!open) { next = all !== null; void goes(); } } };
}
