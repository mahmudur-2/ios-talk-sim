// Her reminders ring on his phone by themselves, also while it is locked, without a network, without our PCs and without a key of Apple: when her server says which ones are ahead, the phone sets a
// notice of its own for each, takes those away that are no longer ahead, and answers which ones it rings, so that she sends no second one for them (push/rings.ts is for those the phone never heard of).
// Nearly every reminder is born in a talk, and then he hangs up and locks the phone: so it is set at once, also in the middle of a talk. Only what comes due while they talk she says herself: its
// notice is taken away a minute before. The talk ends sooner, or her line is gone in that minute: it is set again; its hour has passed, and she did not get to say it: it rings at once (a word she did
// say is no longer on her list). The iPhone asks him once whether this app may give notices, and its question would lie over the talk: that one waits for the moment the talk ends. Which ones it has
// shown he need not hear from her again, so the answer names them too, for a day, and comes once more when one has rung while the app is open; and by which device of his.
// It rings with her own voice: LINES short sentences of hers, one after the other in the order of their hours, so that he never hears the same one twice in a row (turn: the last one that rang).
// One that he asked to be loud ("wake me", "alarm") is an alarm of the iPhone's own, through silent mode and Focus. He may fall asleep with the line open, so two things are not as with a notice: the
// iPhone's question comes at once, for in this second he has the phone in his hand; and it rings at its minute also while they talk, and she leaves it to the phone (what the answer names in `loud`).
// Where he lets this app set none it is a notice like the others and not named there: then she must not say "I'll wake you". As long as he has not answered the question, it is not named at all.
// What he lets this phone do stands in every answer (may), also in one to an empty list: so she knows it before he asks her whether it will ring.
// On a locked phone her side sends no list of his, only the one that somebody has just set there (adds): it rings like the others, and those stay as they are. The answer names all that ring
// here, also the ones this app has not heard of since its start: what it leaves out counts there as no longer set.
import type { Asked, NeedToHer, Ring } from '../talk/needs.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';

export type NativeLater = {
  later(id: string, title: string, body: string, at: number, turn: number): Promise<boolean>; never(ids: string[]): void;
  alarm?(id: string, says: string, at: number): Promise<boolean>;                                                        // false: he lets this app set none
  own(): Promise<{ device: string; may: boolean; asks?: boolean; waiting: string[]; loud?: string[]; shown: string[]; turn?: number; alarms?: Asked }>;      // may: he has let this app give notices, so no question comes; asks: iOS has not asked him yet; alarms: the same for alarms; loud: those of the waiting ones that ring as an alarm
};
export const LINES = 4;                                                       // her sentences for a locked phone: her-1.wav and so on, laid into the app where it is signed
export type Later = { has: (all: readonly Ring[], adds?: boolean) => void; none: () => void; talks: (open: boolean, hears: boolean) => void };       // hears: her line stands, so that she can say one herself
const SAYS_MS = 60_000, LONG_MS = 12 * 3_600_000, SOON_MS = 3_000;           // so long before its minute her own word takes over; no talk lasts longer than that; one that she did not get to say: a list without it may still be on its way

export function makeLater(native: NativeLater, send: (j: NeedToHer) => void, clock: Clock = realClock, now: () => number = Date.now): Later {
  let all: readonly Ring[] | null = null, whole = false, next = false, talk = false, hers = false, began = Infinity, works = false, offs: (() => void)[] = [], rang = () => {};
  const late = new Set<string>();                                            // what rang after its hour, by id and hour: once, also where he lets nothing of it show
  let alarms: readonly string[] = [], asks = false;                          // those that ring as an alarm; the iPhone's question about alarms stands on his screen
  // her word takes over from the notices whose minute comes while they talk, never from an alarm
  const says = () => { offs.forEach((off) => off()); offs = !hers ? [] : (all ?? []).filter((r) => r.at > now() && r.at - now() < LONG_MS).map((r) => clock(Math.max(0, r.at - SAYS_MS - now()), () => { if (!alarms.includes(r.id)) native.never([r.id]); })); };
  const ask = (r: Ring) => { if (asks) return; asks = true; void native.alarm!(r.id, r.body, r.at).catch(() => false).then(() => { asks = false; again(); }); };
  async function goes() {
    if (works) return;
    works = true;
    while (next && all) {
      const list = all, rung = new Set<string>(), loud: string[] = [], rest: string[] = [], sets: { r: Ring; at: number; alarm: boolean }[] = [], has: { device?: string; shown?: string[]; may?: { rings: Asked; loud: Asked } } = {}; let soon = Infinity;
      next = false;
      try {
        const own = await native.own(), others = own.waiting.filter((id) => !list.some((r) => r.id === id)), gone = whole ? others : [];      // whole: the list names all of them
        if (!whole) { rest.push(...others); loud.push(...others.filter((id) => own.loud?.includes(id))); }
        Object.assign(has, { device: own.device, shown: own.shown.filter((id) => !list.some((r) => r.id === id && r.at > now())) });      // one that has rung and has a new hour is ahead of him again
        if (gone.length) native.never(gone);
        for (const r of list) {
          const ahead = r.at - now();
          if (ahead <= 0 && (own.waiting.includes(r.id) || own.shown.includes(r.id))) { rung.add(r.id); continue; }      // it has rung, or does so in this moment
          const alarm = r.loud === true && ahead > 0 && native.alarm !== undefined && (own.alarms === 'yes' || own.alarms === 'ask');
          if (!alarm && (hers && ahead <= SAYS_MS || talk && !own.may)) continue;
          const once = `${r.id} ${r.at}`, at = ahead > 0 || r.at < began || late.has(once) ? r.at : now() + SOON_MS;
          if (at !== r.at) late.add(once);
          sets.push({ r, at, alarm });
        }
        let turn = own.turn ?? -1;
        for (const { r, at, alarm } of sets.sort((a, b) => a.at - b.at)) {
          const notice = () => native.later(r.id, r.title, r.body, at, turn = (turn + 1) % LINES);
          if (alarm && own.alarms === 'ask') { if (own.may) await notice(); ask(r); continue; }      // he has not answered yet: a notice stands there meanwhile, where he lets this app give any
          if (alarm && await native.alarm!(r.id, r.body, at)) loud.push(r.id);
          else if (!own.may && talk || !await notice()) continue;
          rung.add(r.id); if (at > now()) soon = Math.min(soon, at);
        }
        const his = own.may ? own : await native.own();                        // he may have answered just now
        has.may = { rings: his.may ? 'yes' : his.asks ? 'ask' : 'no', loud: his.alarms ?? 'no' };
      } catch { /* the phone did not take them: she rings him the other way */ }
      alarms = loud;
      if (next) continue;
      send({ type: 'reminders', ...has, rings: [...list.filter((r) => rung.has(r.id)).map((r) => r.id), ...rest], ...(loud.length && { loud }) });
      rang(); rang = soon - now() < LONG_MS ? clock(soon - now() + 2_000, again) : () => {};
    }
    works = false;
  }
  const again = () => { next = all !== null; void goes(); };
  return {
    has: (list, adds = false) => { all = adds ? [...(all ?? []).filter((r) => !list.some((x) => x.id === r.id)), ...list] : list; whole ||= !adds; says(); again(); },
    // her server does not ring this way, or not any more: what was set is taken away, for nobody would move it or call it off
    none: () => { all = null; whole = false; says(); rang(); void native.own().then((own) => { if (own.waiting.length && !all) native.never(own.waiting); }, () => {}); },
    talks: (open, hears) => {
      const was = hers, over = talk && !open;
      talk = open; hers = open && hears;
      if (hers && !was) began = now();
      says(); if (over || was && !hers) again();
    },
  };
}
