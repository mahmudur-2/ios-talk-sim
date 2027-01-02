// What the screens know of her: one object. A start file makes it, the app's with her real line and the phone's own sound, the mockup's with
// a pretend one. No screen asks which. Everything it says comes from the talk (shell/talk.ts) and from what she holds (contract/things.ts);
// it adds only the sentence for a note, and what the phone alone may keep: her door, his unsent words, and that she still owes an answer.
import { NOTHING } from '../contract/things.ts';
import type { Act, Held, Side } from '../contract/things.ts';
import { page } from '../look/measures.ts';
import { PLACES } from '../look/places.ts';
import { ABOUT, HOME, NOTES } from '../look/words.ts';
import { makeApproval } from '../jobs/approval.ts';
import type { Ask } from '../jobs/approval.ts';
import type { Outside } from '../outside/port.ts';
import type { Given } from '../phone/port.ts';
import { makeTalkGate } from '../shell/boot.ts';
import { addressOk, tidyDoor } from '../shell/shell.ts';
import type { Door } from '../shell/shell.ts';
import * as core from '../shell/talk.ts';
import { FIRST_THREAD, waitsToTell } from '../shell/thread.ts';
import type { ThreadItem, ThreadView, WayBackFetch, WayBackState } from '../shell/thread.ts';
import type { Sound } from '../sound/port.ts';
import type { HerState } from '../talk/lines.ts';
import type { Connect } from '../talk/talk-line.ts';
import { coat } from './loud.ts';
import type { HerVoice } from './loud.ts';

export type Now = {
  door: 'reading' | 'none' | 'kept' | 'unread';          // the way to her: being read, never given, there, not given back by the phone
  home: 'open' | 'closed';                               // whether her side answers
  away: boolean;                                         // it has not answered for a while
  keeps: boolean;                                        // what he says then is kept on this phone and taken home later (no build can do it yet)
  can: readonly string[];                                // what she named when the line opened, as far as this build can open it: nothing else is shown
  unsure: readonly string[];                             // what she may still name in a moment, of what this build can open: until then nothing says that she cannot do it yet
  open: boolean;                                         // a talk is open ...
  ear: 'open' | 'shut' | 'none';                         // ... and whether she may hear him (none: this build cannot shut it)
  thinksOn: boolean;                                     // she thinks on, and that answer comes later
  news: boolean;                                         // it came while he was away, and he has not heard it
  late: string;                                          // it came while the app was open. Here until he has seen it (saw) and then says a word
  state: HerState; his: string; her: readonly string[]; note: string;
  ask: Ask | null;                                       // a thing that she may not do without his yes: it waits for him
  earlier: { lines: readonly ThreadItem[]; more: boolean; loading: boolean };
  draft: string;                                         // his words that she does not have yet
  fresh: boolean;                                        // his first three days with her
  holds: Held;
  wayBack: '' | 'sending' | 'sent' | 'none' | 'refused' | 'away';
};
// her name out of the one under the app's icon: its first word. A build that stands beside his daily app has a second word there, which tells the two
// apart on his home screen and is no part of her name
export const herName = (icon?: string | null): string => icon?.trim().split(/\s+/)[0] || 'Her';
// the phone has no way to her: he has not given it yet, or the phone does not give it back
export const lost = (n: Pick<Now, 'door'>) => n.door === 'none' || n.door === 'unread';
export type Hear = { his: (level: number) => void; hers: (v: HerVoice) => void };
export type Her = {
  name: string;
  now: () => Now;
  watch: (f: (n: Now) => void) => () => void;
  hear: (h: Hear) => () => void;
  // his touch on her light: the turn that runs is over. She thinks or speaks: she stops and listens; she listens: he is done, and she answers. (The talk
  // ends by `end`, after his quiet, or by his word.) by: what he touched to begin it, where it was not her light ('long': she answers only when he is
  // done; 'explain', 'test', 'guess'; the id of an ability)
  touch: (by?: string) => void;
  end: () => void;
  ear?: (open: boolean) => void;
  draft: (text: string) => void;
  writes: (on: boolean) => void;                         // his writing line is open, or gone: in a talk the pen shuts her ear, and with the line gone it is as it was before
  write: (text: string, given?: readonly Given[]) => boolean;   // false: it did not go out; the note says why, and his words stay
  show?: (given: Given, to?: string) => Promise<string | null>;   // he shows her a picture without a word, and she makes it a thing: its id, or null when it did not reach her. to: the guide that waits for his next picture
  // his voice note, while he writes: it begins when he holds the sign, and goes to her or away when he lets go. The sign stands where she names `note` and
  // this is here (his level meanwhile: hear)
  note?: { begin: () => void; end: (send: boolean) => void };
  saw: () => void;                                       // `late` stands before him, whole and at rest: his next word may end it now
  older: () => void;
  act: (a: Act) => void;
  answers: (yes: boolean) => void;                       // his answer to `ask`: his slide, or his "Not now"
  keepDoor: (d: Partial<Door>) => Promise<'kept' | 'address' | 'key' | 'phone'>;
  theDoor: () => Door | null;
  wayBack: () => void;
  front: (on: boolean) => void;                          // the app came to the front or left it
  close: () => void;                                     // this one is over: her line is closed and nothing waits any more
};
// what the phone keeps for her: her door (the Keychain), his unsent words, that she owes him an answer, and that this door has opened before (then its
// address is right, and a door that stays shut means home is away), and the day he first had her
export type Keeps = { door: { read: () => Promise<Door | null>; save: (d: Door) => Promise<unknown> }; words?: { read: () => string; write: (s: string) => void }; owes?: { read: () => boolean; write: (on: boolean) => void }; opened?: { read: () => boolean; write: (on: boolean) => void }; since?: { read: () => number; write: (at: number) => void } };

const FRESH_MS = 3 * 24 * 60 * 60_000;
const KEYS = Object.keys(NOTES) as (keyof typeof NOTES)[];
export const noteOf = (words: string) => { const k = KEYS.find((n) => core[n] === words); return k ? NOTES[k] : words; };
export const wayBackOf = (w: WayBackState): Now['wayBack'] => w.status === 'idle' ? '' : w.status === 'sending' ? 'sending' : w.status === 'ok' ? 'sent' : /going back already/.test(w.detail) ? 'none' : /refused/.test(w.detail) ? 'refused' : 'away';

// two pictures of her that show the same. can, earlier and unsure are made anew each time; everything else is the same thing for as long as nothing has changed
const like = (a: unknown, b: unknown): boolean => Object.is(a, b) || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => Object.is(v, (b as Record<string, unknown>)[k])));
export const same = (a: Now, b: Now): boolean => (Object.keys(b) as (keyof Now)[]).every((k) => (k === 'can' || k === 'earlier' || k === 'unsure' ? like(a[k], b[k]) : Object.is(a[k], b[k])));

// opens: what this build can open; what her side names is cut down to it (look/places.ts OPENS). Not given: all of it, as in the mockup
export function makeHer(o: { name: string; opens?: readonly string[]; keeps: Keeps; connect: Connect; sound: Sound; outside: Outside; side?: Side; mute?: boolean; front?: boolean; fetch?: WayBackFetch; awayMs?: number; takesAnyway?: boolean }): Her {
  let since = o.keeps.since?.read() ?? 0;                                  // when he first had her on this phone (0: this build does not keep it)
  if (o.keeps.since && !since) { since = Date.now(); o.keeps.since.write(since); }
  const seen = new Set<(n: Now) => void>(), ears = new Set<Hear>(), gate = makeTalkGate();
  let view = core.FIRST_VIEW, thread: ThreadView = FIRST_THREAD, talk: core.Talk | null = null, front = o.front ?? true, acts = 0, last: Now | null = null;
  let door: Door | null = null, doorIs: Now['door'] = 'reading', draft = o.keeps.words?.read() ?? '', owes = o.keeps.owes?.read() ?? false, opened = o.keeps.opened?.read() ?? false, late = '', stood = false, away = false, waits: ReturnType<typeof setTimeout> | null = null;
  // One clock, once: from the start she has a breath to name what she can, of what this build can open. Not without a way home
  let may: readonly string[] = o.opens ?? ['talk', ...PLACES.flatMap((p) => p.ability ?? [])];
  const breath = setTimeout(() => { may = []; tell(); }, page.unsureMs);
  const gone = () => away && view.line === 'closed', note = () => (view.note === core.N17 && opened ? '' : noteOf(view.note)) || (gone() && talk?.isVoiceOpen() && !o.takesAnyway ? HOME.away : '');   // what he says into an open talk then goes nowhere
  const now = (): Now => last ??= {
    door: doorIs, home: view.line, away: gone(), keeps: o.takesAnyway ?? false, can: (thread.abilities ?? []).filter((a) => o.opens?.includes(a) ?? true), unsure: thread.abilities || lost({ door: doorIs }) ? [] : may, open: talk?.isVoiceOpen() ?? false, ear: !o.mute ? 'none' : talk?.isMuted() ? 'shut' : 'open', thinksOn: talk?.thinksOn() ?? false,
    news: owes && waitsToTell(thread.items), late, state: view.state, his: view.his, her: view.her, note: note(), ask: yes.now(),
    earlier: { lines: thread.items, more: thread.more, loading: thread.loadingHistory }, draft, fresh: Date.now() - since < FRESH_MS, holds: o.side?.now() ?? NOTHING, wayBack: wayBackOf(thread.wayBack),
  };
  const yes = makeApproval({ send: (j) => talk?.sendNeed(j) ?? false, onChange: () => tell() });
  // Every piece of her sound and every step of her line comes through here, several a second while she speaks. The screens are told only when something they show has changed: else the whole glass
  // is drawn anew for nothing, and her light stutters in just that moment
  let told: Now | null = null;
  const tell = () => {
    if (view.line === 'open' && !opened) { opened = true; o.keeps.opened?.write(true); }
    if (view.line === 'open' || !front || !talk) { if (waits) clearTimeout(waits); waits = null; away = false; }
    else if (!waits) waits = setTimeout(() => { away = true; tell(); }, o.awayMs ?? page.awayMs);
    if (talk?.thinksOn()) owe(true);
    last = null;
    const n = now();
    if (told && same(told, n)) { last = told; return; }
    told = n;
    seen.forEach((f) => f(n));
  };
  const says = (text: string) => { draft = text; o.keeps.words?.write(text); };
  const owe = (on: boolean) => { if (on !== owes) { owes = on; o.keeps.owes?.write(on); } };
  const spoken = () => { if (late && !stood) return; late = ''; owe(talk?.thinksOn() ?? false); };
  const sound = coat(o.sound, { his: (l) => ears.forEach((e) => e.his(l)), hers: (v) => ears.forEach((e) => e.hers(v)) });
  const unSide = o.side?.watch(tell);

  function opens(d: Door) {
    talk?.close(); yes.close();
    door = d; doorIs = 'kept'; view = core.FIRST_VIEW; thread = FIRST_THREAD; talk = null;
    talk = core.makeTalk({
      door: d, connect: o.connect, sound, outside: o.outside, front, fetch: o.fetch,
      show: (v) => { view = v; tell(); },
      onHeard: spoken,                                                     // he has said a word to her: she has told him
      onThread: (t) => { thread = t; tell(); },
      onNeed: (e) => { yes.receive(e); if (e.type === 'late') { late = late && !stood ? `${late}\n${e.text}` : e.text; stood = false; owe(true); tell(); } },
      onRestoreText: (text) => { says(draft.trim() ? `${text}\n${draft}` : text); tell(); },          // before what he has begun to write since: neither is lost
    });
    gate.attach(talk);
    tell();
  }
  // no way to her: a press from outside is taken and forgotten, and so is each one until a talk listens. Kept, it would open her ear in the moment he gives her door
  const without = (is: 'none' | 'unread') => { doorIs = is; o.outside.listen(() => {}); o.outside.take(); tell(); };
  o.keeps.door.read().then((d) => { gate.doorResolved(!!d); if (d) opens(d); else without('none'); }, () => { gate.doorResolved(false); without('unread'); });

  return {
    name: o.name, now,
    watch: (f) => { seen.add(f); return () => { seen.delete(f); }; },
    hear: (h) => { ears.add(h); return () => { ears.delete(h); }; },
    touch: () => { gate.pressTalk(); tell(); },
    end: () => { gate.pressEnd(); tell(); },
    ...(o.mute ? { ear: (open: boolean) => { talk?.mute(!open); tell(); } } : {}),
    draft: (text) => { if (text !== draft) { says(text); tell(); } },
    writes: (on) => { talk?.writing(on); },
    write: (text) => { const ok = talk?.send(text) ?? false; if (ok) says(''); tell(); return ok; },
    ...(o.side?.show ? { show: o.side.show } : {}),
    saw: () => { if (!late || stood || !front) return; stood = true; owe(talk?.thinksOn() ?? false); tell(); },
    older: () => { talk?.loadEarlier(); },
    act: (a) => o.side?.act({ ...a, n: ++acts }),
    answers: (on) => { if (on) yes.yes(); else yes.no(); },
    keepDoor: async (typed) => {
      const d = tidyDoor({ ...typed, ...(door?.push ? { push: true } : {}) });
      if (!addressOk(d.address)) return 'address';
      if (!d.clientId || !d.clientSecret) return 'key';
      try { await o.keeps.door.save(d); } catch { return 'phone'; }
      if (d.address !== door?.address) { opened = false; o.keeps.opened?.write(false); }
      opens(d);
      return 'kept';
    },
    theDoor: () => door,
    wayBack: () => { void talk?.wayBack(); },
    front: (on) => { front = on; talk?.front(on); tell(); },
    close: () => { seen.clear(); yes.close(); talk?.close(); talk = null; if (waits) clearTimeout(waits); clearTimeout(breath); unSide?.(); },
  };
}
export const DOOR_WORDS = { address: ABOUT.wrongAddress, key: ABOUT.missingKey, phone: ABOUT.notKept } as const;
