// Her reminders ring on his phone by themselves, also while it is locked, without a network, without our PCs and without a key of Apple: when her server says which ones are ahead, the phone sets a
// notice of its own for each, takes those away that are no longer ahead, and answers which ones it rings, so that she sends no second one for them (push/rings.ts is for those the phone never heard of).
// Nearly every reminder is born in a talk, and then he hangs up and locks the phone: so it is set at once, also in the middle of a talk. Only what comes due while they talk she says herself: its
// notice is taken away a minute before. The talk ends sooner, or her line is gone in that minute: it is set again; its hour has passed, and she did not get to say it: it rings at once (a word she did
// say is no longer on her list). The iPhone asks him once whether this app may give notices, and its question would lie over the talk: that one waits for the moment the talk ends. Which ones it has
// shown he need not hear from her again, so the answer names them too, for a day, and comes once more when one has rung while the app is open; and by which device of his.
import type { NeedToHer, Ring } from '../talk/needs.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

export type NativeLater = { later(id: string, title: string, body: string, at: number): Promise<boolean>; never(ids: string[]): void; own(): Promise<{ device: string; may: boolean; waiting: string[]; shown: string[] }> };      // may: he has let this app give notices, so no question comes
export type Later = { has: (all: readonly Ring[]) => void; none: () => void; talks: (open: boolean, hears: boolean) => void };       // hears: her line stands, so that she can say one herself
const SAYS_MS = 60_000, LONG_MS = 12 * 3_600_000, SOON_MS = 3_000;           // so long before its minute her own word takes over; no talk lasts longer than that; one that she did not get to say: a list without it may still be on its way

export function makeLater(native: NativeLater, send: (j: NeedToHer) => void, clock: Clock = realClock, now: () => number = Date.now): Later {
  let all: readonly Ring[] | null = null, next = false, talk = false, hers = false, began = Infinity, works = false, offs: (() => void)[] = [], rang = () => {};
  const late = new Set<string>();                                            // what rang after its hour, by id and hour: once, also where he lets nothing of it show
  // her word takes over from the notices whose minute comes while they talk
  const says = () => { offs.forEach((off) => off()); offs = !hers ? [] : (all ?? []).filter((r) => r.at > now() && r.at - now() < LONG_MS).map((r) => clock(Math.max(0, r.at - SAYS_MS - now()), () => native.never([r.id]))); };
  async function goes() {
    if (works) return;
    works = true;
    while (next && all) {
      const list = all, rings: string[] = [], has: { device?: string; shown?: string[] } = {}; let soon = Infinity;
      next = false;
      try {
        const own = await native.own(), gone = own.waiting.filter((id) => !list.some((r) => r.id === id));
        Object.assign(has, { device: own.device, shown: own.shown.filter((id) => !list.some((r) => r.id === id && r.at > now())) });      // one that has rung and has a new hour is ahead of him again
        if (gone.length) native.never(gone);
        for (const r of list) {
          const ahead = r.at - now();
          if (ahead <= 0 && (own.waiting.includes(r.id) || own.shown.includes(r.id))) { rings.push(r.id); continue; }      // it has rung, or does so in this moment
          if (hers && ahead <= SAYS_MS || talk && !own.may) continue;
          const once = `${r.id} ${r.at}`, at = ahead > 0 || r.at < began || late.has(once) ? r.at : now() + SOON_MS;
          if (at !== r.at) late.add(once);
          if (await native.later(r.id, r.title, r.body, at)) { rings.push(r.id); if (at > now()) soon = Math.min(soon, at); }
        }
      } catch { /* the phone did not take them: she rings him the other way */ }
      if (next) continue;
      send({ type: 'reminders', ...has, rings });
      rang(); rang = soon - now() < LONG_MS ? clock(soon - now() + 2_000, again) : () => {};
    }
    works = false;
  }
  const again = () => { next = all !== null; void goes(); };
  return {
    has: (list) => { all = list; says(); again(); },
    // her server does not ring this way, or not any more: what was set is taken away, for nobody would move it or call it off
    none: () => { all = null; says(); rang(); void native.own().then((own) => { if (own.waiting.length && !all) native.never(own.waiting); }, () => {}); },
    talks: (open, hears) => {
      const was = hers, over = talk && !open;
      talk = open; hers = open && hears;
      if (hers && !was) began = now();
      says(); if (over || was && !hers) again();
    },
  };
}
