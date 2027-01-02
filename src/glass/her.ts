// What the screens know of her: one object. A start file makes it, the app's with her real line and the phone's own sound, the mockup's with
// a pretend one. No screen asks which. Everything it says comes from the talk (shell/talk.ts) and from what she holds (contract/things.ts);
// it adds only the sentence for a note, and what the phone alone may keep: her door, his unsent words, and that she still owes an answer.
import type { Act, Held, Side } from '../contract/things.ts';
import { page } from '../look/measures.ts';
import { closedTo, PLACES } from '../look/places.ts';
import type { PlaceId } from '../look/places.ts';
import type { ThemeId } from '../look/themes.ts';
import { ABOUT, GIVES, HOME, NOTES, SEE } from '../look/words.ts';
import { makeApproval } from '../jobs/approval.ts';
import type { Ask } from '../jobs/approval.ts';
import { makeGive } from '../jobs/give.ts';
import type { Give, Went } from '../jobs/give.ts';
import { makeCard } from '../outside/card.ts';
import type { NativeCard } from '../outside/card.ts';
import { makeLater } from '../push/later.ts';
import type { NativeLater } from '../push/later.ts';
import type { Outside } from '../outside/port.ts';
import type { Hark, HarkIs } from '../sound/hark.ts';
import type { Given, NotGiven } from '../phone/port.ts';
import { makeTalkGate } from '../shell/boot.ts';
import { makeBrain } from '../shell/brain.ts';
import type { BrainFetch, Stand } from '../shell/brain.ts';
import { makeHeld } from '../shell/held.ts';
import type { FileFetch } from '../shell/held.ts';
import { addressOk, tidyDoor } from '../shell/shell.ts';
import type { Door } from '../shell/shell.ts';
import * as core from '../shell/talk.ts';
import { FIRST_THREAD, waitsToTell } from '../shell/thread.ts';
import type { ThreadItem, ThreadView, WayBackState } from '../shell/thread.ts';
import type { Sound } from '../sound/port.ts';
import type { HerState } from '../talk/lines.ts';
import type { Ring } from '../talk/needs.ts';
import type { Connect } from '../talk/talk-line.ts';
import { BRAIN, changeOf, herMinds } from './behind/thinks.ts';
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
  given: readonly Given[];                               // what he gives her with them: it stands in his line until she has it
  giving: boolean;                                       // ... and it is on its way
  gave: readonly Given[];                                // what she got with the line of his that stands on the glass
  sees: { it: Given; stands: 'goes' | 'has' | 'not'; at: number } | null;   // the one thing he shows her in See: on its way, with her, or not there (the note says why), since `at`. In the memory only, until the next one
  fresh: boolean;                                        // his first three days with her
  holds: Held;
  hark: HarkIs | null;                                   // the phone hears her name by itself; null: this phone, or her server, knows nothing of it
  reminds: readonly Ring[];                              // what she reminds him of, the next one first, as her side said it last; one whose hour has come may still stand in it
  wayBack: '' | 'sending' | 'sent' | 'none' | 'refused' | 'away';
};
// her name out of the one under the app's icon: its first word. A build that stands beside his daily app has a second word there, which tells the two
// apart on his home screen and is no part of her name
export const herName = (icon?: string | null): string => icon?.trim().split(/\s+/)[0] || 'Her';
// the phone has no way to her: he has not given it yet, or the phone does not give it back
export const lost = (n: Pick<Now, 'door'>) => n.door === 'none' || n.door === 'unread';
// the places that look shut in the bar. At each start she says anew what she can, and until then none does: pale signs that turn bright a second later looked like locks to him (Jan 2). Without a way to her all of them are
export const shutIn = (n: Pick<Now, 'door' | 'can'>): PlaceId[] => (n.can.length || lost(n) ? closedTo(n.can) : []);
// there is a way, and home has not answered on it since the app began: what she can is not known then, so nothing says that she can't. Her word for it, a moment long and then the true one; null: none is needed
export const silent = (n: Pick<Now, 'door' | 'home' | 'can' | 'away'>): string | null => (n.home === 'open' || n.can.length || lost(n) ? null : n.away ? HOME.away : HOME.slow);
export type Hear = { his: (level: number) => void; hers: (v: HerVoice) => void };
export type Her = {
  name: string;
  now: () => Now;
  watch: (f: (n: Now) => void) => () => void;
  hear: (h: Hear) => () => void;
  // his touch on her light: the turn that runs is over. She thinks or speaks: she stops and listens; she listens: he is done, and she answers. (The talk
  // ends by `end`, after his quiet, or by his word.) by: what he touched to begin it, where it was not her light ('long': she answers only when he is
  // done; 'explain', 'test', 'guess'; 'see': she has what he shows her there; the id of an ability)
  touch: (by?: string) => void;
  end: () => void;
  named: (on: boolean) => void;                                          // whether the phone may hear her name by itself (sound/hark.ts)
  ear?: (open: boolean) => void;
  draft: (text: string) => void;
  writes: (on: boolean) => void;                         // his writing line is open, or gone: in a talk the pen shuts her ear, and with the line gone it is as it was before
  write: (text: string) => boolean;                      // false: it did not go out; the note says why, and his words stay. What he gives her goes first, and then true says only that it is on its way
  give: (it: Given | NotGiven) => void;                  // he has picked something: it stands with his words. Or his phone could not give it, and her note says why
  takeOut: (id: string) => void;                         // he takes it out again, also while it is on its way
  see: (it: Given | NotGiven | null) => void;            // See: he shows her something, and it goes up at once. The same one again: another try. null: he looks for the next one, and her word about the last one is over
  // a picture or a page of a thing, by the name that stands in it: the picture as an address that holds it, the page as its text. At once where it is here already; null: it did not come. Without this a name is for the start file to draw
  file?: (name: string) => string | Promise<string | null>;
  show?: (given: Given, to?: string) => Promise<string | null>;   // he shows her a picture without a word, and she makes it a thing: its id, or null when it did not reach her. to: the guide that waits for his next picture
  // his voice note, while he writes: it begins when he holds the sign, and goes to her or away when he lets go. The sign stands where she names `note` and
  // this is here (his level meanwhile: hear)
  note?: { begin: () => void; end: (send: boolean) => void };
  saw: () => void;                                       // `late` stands before him, whole and at rest: his next word may end it now
  older: () => void;
  act: (a: Act) => void;
  answers: (yes: boolean, to: Ask) => void;              // his answer to the card that he reads (`ask`): his slide, or his "Not now"
  keepDoor: (d: Partial<Door>) => Promise<'kept' | 'address' | 'key' | 'phone'>;
  theDoor: () => Door | null;
  wayBack: () => void;
  thinks: (open: boolean) => void;                       // he opens her names: home is asked anew who thinks for her. They are gone: he has read what did not go through
  front: (on: boolean) => void;                          // the app came to the front or left it
  close: () => void;                                     // this one is over: her line is closed and nothing waits any more
};
// what the phone keeps for her: her door (the Keychain), his unsent words, that she owes him an answer, and that this door has opened before (then its
// address is right, and a door that stays shut means home is away), the day he first had her, and which of her things Home has told him of (shell/held.ts)
export type Keeps = { door: { read: () => Promise<Door | null>; save: (d: Door) => Promise<unknown> }; words?: { read: () => string; write: (s: string) => void }; owes?: { read: () => boolean; write: (on: boolean) => void }; opened?: { read: () => boolean; write: (on: boolean) => void }; since?: { read: () => number; write: (at: number) => void }; told?: { read: () => string; write: (ids: string) => void } };

const FRESH_MS = 3 * 24 * 60 * 60_000, NONE: readonly Given[] = [];
const KEYS = Object.keys(NOTES) as (keyof typeof NOTES)[];
export const noteOf = (words: string) => { const k = KEYS.find((n) => core[n] === words); return k ? NOTES[k] : words; };
export const wayBackOf = (w: WayBackState): Now['wayBack'] => w.status === 'idle' ? '' : w.status === 'sending' ? 'sending' : w.status === 'ok' ? 'sent' : /going back already/.test(w.detail) ? 'none' : /refused/.test(w.detail) ? 'refused' : 'away';

// two pictures of her that show the same. can, earlier and unsure are made anew each time; everything else is the same thing for as long as nothing has changed
const like = (a: unknown, b: unknown): boolean => Object.is(a, b) || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => Object.is(v, (b as Record<string, unknown>)[k])));
export const same = (a: Now, b: Now): boolean => (Object.keys(b) as (keyof Now)[]).every((k) => (k === 'can' || k === 'earlier' || k === 'unsure' ? like(a[k], b[k]) : Object.is(a[k], b[k])));

// opens: what this build can open; what her side names is cut down to it (look/places.ts OPENS). Not given: all of it, as in the mockup
// side: a pretend one, as in the mockup. Not given: the real one, over her line (shell/held.ts)
export function makeHer(o: { name: string; opens?: readonly string[]; keeps: Keeps; connect: Connect; sound: Sound; outside: Outside; side?: Side; hark?: Hark; mute?: boolean; front?: boolean; fetch?: BrainFetch; files?: FileFetch; give?: Give; ringer?: NativeLater; card?: { native: NativeCard; look: () => ThemeId }; awayMs?: number; takesAnyway?: boolean }): Her {
  let since = o.keeps.since?.read() ?? 0;                                  // when he first had her on this phone (0: this build does not keep it)
  if (o.keeps.since && !since) { since = Date.now(); o.keeps.since.write(since); }
  const seen = new Set<(n: Now) => void>(), ears = new Set<Hear>(), gate = makeTalkGate();
  let view = core.FIRST_VIEW, thread: ThreadView = FIRST_THREAD, talk: core.Talk | null = null, front = o.front ?? true, acts = 0, last: Now | null = null;
  let door: Door | null = null, doorIs: Now['door'] = 'reading', draft = o.keeps.words?.read() ?? '', owes = o.keeps.owes?.read() ?? false, opened = o.keeps.opened?.read() ?? false, late = '', stood = false, away = false, waits: ReturnType<typeof setTimeout> | null = null;
  // One clock, once: from the start she has a breath to name what she can, of what this build can open. Not without a way home
  let may: readonly string[] = o.opens ?? ['talk', ...PLACES.flatMap((p) => p.ability ?? [])];
  const breath = setTimeout(() => { may = []; tell(); }, page.unsureMs);
  // what stands in his line for her, and its way up to her; hers: what she has of it, until his line follows; gave: what she got with the line of his that stands on the glass, and goes with it;
  // ofIt: her word about it, until he says something else
  // sees, road: what he shows her in See, and its own way up to her
  let given = NONE, hers = NONE, sees: Now['sees'] = null, road: AbortController | null = null, way: AbortController | null = null, gave: { his: string; given: readonly Given[] } | null = null, ofIt: { his: string; says: string } | null = null;
  const wordOfIt = () => { if (ofIt && ofIt.his !== view.his) ofIt = view.his ? null : { ...ofIt, his: '' }; return ofIt?.says === SEE.has && view.note ? '' : ofIt?.says; }, went = () => { if (gave?.his !== view.his) gave = null; return gave?.given ?? NONE; };
  const gone = () => away && view.line === 'closed', note = () => wordOfIt() || (view.note === core.N17 && opened ? '' : noteOf(view.note)) || (gone() && talk?.isVoiceOpen() && !o.takesAnyway ? HOME.away : '');   // what he says into an open talk then goes nowhere
  // who thinks for her is home's word at an address of its own (shell/brain.ts), shown where she names it: a sentence under her name
  const brain = makeBrain({ door: () => door, fetch: o.fetch, onChange: () => tell() }), can = () => (thread.abilities ?? []).filter((a) => o.opens?.includes(a) ?? true);
  const held = o.side ? null : makeHeld({ door: () => door, send: (j) => talk?.sendNeed(j) ?? false, told: o.keeps.told, fetch: o.files }), side: Side = o.side ?? held!;
  let laid: { of: Held; by: Stand; is: Held } | null = null;               // the same thing for as long as neither has changed (same)
  const holds = (): Held => { const of = side.now(), by = brain.now(); if (!can().includes(BRAIN)) return of; if (laid?.of !== of || laid.by !== by) laid = { of, by, is: { ...of, minds: herMinds(of.minds, by) } }; return laid.is; };
  const now = (): Now => last ??= {
    door: doorIs, home: view.line, away: gone(), keeps: o.takesAnyway ?? false, can: can(), unsure: thread.abilities || lost({ door: doorIs }) ? [] : may, open: talk?.isVoiceOpen() ?? false, ear: !o.mute ? 'none' : talk?.isMuted() ? 'shut' : 'open', thinksOn: talk?.thinksOn() ?? false, reminds,
    news: owes && waitsToTell(thread.items), late, state: view.state, his: view.his, her: view.her, note: note(), ask: yes.now(),
    earlier: { lines: thread.items, more: thread.more, loading: thread.loadingHistory }, draft, given, giving: way !== null, gave: went(), sees, fresh: Date.now() - since < FRESH_MS, holds: holds(), hark: o.hark?.now() ?? null, wayBack: wayBackOf(thread.wayBack),
  };
  const yes = makeApproval({ send: (j) => talk?.sendNeed(j) ?? false, onChange: () => tell() });
  let reminds: readonly Ring[] = [];
  const lock = o.card ? makeCard(o.card.native, o.card.look) : null;                          // her card on the lock screen while they talk
  if (lock) ears.add(lock);
  // Her reminders that this phone rings by itself. Which ones it rings as an alarm is the phone's word and not hers: he may have said no to its question
  let alarms = '';
  const marked = (all: readonly Ring[]) => all.map(({ loud: _, ...r }) => (alarms.split(' ').includes(r.id) ? { ...r, loud: true as const } : r));
  const later = o.ringer ? makeLater(o.ringer, (j) => { talk?.sendNeed(j); const is = j.type === 'reminders' ? j.loud?.join(' ') ?? '' : alarms; if (is !== alarms) { alarms = is; reminds = marked(reminds); tell(); } }) : null;
  // Every piece of her sound and every step of her line comes through here, several a second while she speaks. The screens are told only when something they show has changed: else the whole glass
  // is drawn anew for nothing, and her light stutters in just that moment
  let told: Now | null = null, heard = false;
  const tell = () => {
    if (view.line === 'open' && !opened) { opened = true; o.keeps.opened?.write(true); }
    if (view.line === 'open' || !front || !talk) { if (waits) clearTimeout(waits); waits = null; away = false; }
    else if (!waits) waits = setTimeout(() => { away = true; tell(); }, o.awayMs ?? page.awayMs);
    if (talk?.thinksOn()) owe(true);
    last = null;
    const n = now();
    const hears = n.home === 'open' && !talk?.isLocked();                          // she can say by herself what comes due
    if (n.open !== told?.open || hears !== heard) later?.talks(n.open, heard = hears);
    lock?.is({ open: n.open, speaks: n.state === 'speaking', shut: n.ear === 'shut', front });
    if (told && same(told, n)) { last = told; return; }
    told = n;
    seen.forEach((f) => f(n));
  };
  const says = (text: string) => { draft = text; o.keeps.words?.write(text); };
  const owe = (on: boolean) => { if (on !== owes) { owes = on; o.keeps.owes?.write(on); } };
  const spoken = () => { if (late && !stood) return; late = ''; owe(talk?.thinksOn() ?? false); };
  const sound = coat(o.sound, { his: (l) => ears.forEach((e) => e.his(l)), hers: (v) => ears.forEach((e) => e.hers(v)) });
  const unSide = side.watch(tell);

  // What he gives her goes up before his line, one thing after the other: it stands in her next answer, so his line follows in the moment she has all of it. What did not get there stays in his line, and
  // his words with it
  const give = o.give ?? makeGive(), halts = () => { way?.abort(); way = null; }, sayOfIt = (says: string) => { ofIt = { his: view.his, says }; }, whyNot = (how: Exclude<Went, 'kept'>) => (how === 'key' ? NOTES.N18 : GIVES.not[how]);
  const sends = (text: string) => { if (!talk?.send(text)) return false; gave = { his: view.his, given: hers }; hers = NONE; return true; };
  async function hands(to: Door, text: string) {
    const mine = way = new AbortController();
    let how: Went = 'kept';
    ofIt = null; tell();
    while (how === 'kept' && given.length) {
      const it = given[0];
      how = await give(to, it, text, mine.signal);
      if (way !== mine) return;                                            // he has taken something out, or her door is another one
      if (how === 'kept') { const { load: _, ...small } = it; hers = [...hers, small]; given = given.filter((x) => x !== it); tell(); }
    }
    way = null;
    if (how !== 'kept') sayOfIt(whyNot(how));
    else if (!text.trim()) { hers = NONE; sayOfIt(GIVES.has); }
    else if (sends(text)) says(draft.startsWith(text) ? draft.slice(text.length).trimStart() : draft);   // what he has typed since is his next line
    tell();
  }
  // What he shows her in See goes up alone: nothing that waits in his line goes along, and nothing there can hold it up. One thing at a time: what she does not have yet makes room for the next one. The
  // picture stays for as long as it stands there; of a file his name for it is enough
  async function shows(it: Given) {
    road?.abort();
    const mine = road = new AbortController(), { load, ...small } = it;
    sees = { it, stands: 'goes', at: Date.now() }; ofIt = null; tell();
    const how = door ? await give(door, it, '', mine.signal) : 'away';
    if (road !== mine) return;                                             // he shows her the next one already, or her door is another one
    road = null;
    sees = { it: how === 'kept' && load?.kind === 'file' ? small : it, stands: how === 'kept' ? 'has' : 'not', at: Date.now() };
    sayOfIt(how === 'kept' ? SEE.has : whyNot(how)); tell();
  }

  function opens(d: Door) {
    talk?.close(); yes.close(); halts(); brain.forget(); held?.forget(); ofIt = null;
    road?.abort(); road = null; if (sees) sees = sees.stands === 'has' ? null : { ...sees, stands: 'not' };       // another home has not seen it
    door = d; doorIs = 'kept'; view = core.FIRST_VIEW; thread = FIRST_THREAD; talk = null;
    talk = core.makeTalk({
      door: d, connect: o.connect, sound, outside: o.outside, name: o.name, front, fetch: o.fetch,
      show: (v) => { view = v; tell(); },
      onHeard: spoken,                                                     // he has said a word to her: she has told him
      onThread: (t) => { const hello = t.abilities !== thread.abilities; thread = t; if (hello && t.abilities) { o.hark?.offered(can().includes('named')); o.outside.heeds?.(can().includes('named')); } tell(); if (hello && can().includes(BRAIN)) void brain.look(); if (hello && t.abilities && !t.abilities.includes('reminders')) { later?.none(); if (reminds.length) { reminds = []; tell(); } } },
      onNeed: (e) => { yes.receive(e); held?.receive(e); if (e.type === 'reminders') { later?.has(e.all, e.adds); reminds = marked(e.adds ? [...reminds.filter((r) => !e.all.some((x) => x.id === r.id)), ...e.all].sort((a, b) => a.at - b.at) : e.all); tell(); } if (e.type === 'late') { late = late && !stood ? `${late}\n${e.text}` : e.text; stood = false; owe(true); tell(); } },
      onRestoreText: (text) => { says(draft.trim() ? `${text}\n${draft}` : text); tell(); },          // before what he has begun to write since: neither is lost
    });
    gate.attach(talk);
    tell();
  }
  // no way to her: a press from outside is taken and forgotten, and so is each one until a talk listens. Kept, it would open her ear in the moment he gives her door
  const without = (is: 'none' | 'unread') => { doorIs = is; o.outside.listen(() => {}); o.outside.take(); tell(); };
  o.hark?.watch(() => tell());
  o.hark?.calls((by) => { ofIt = null; talk?.called(by); tell(); }, () => { talk?.unlocked(); tell(); });
  o.keeps.door.read().then((d) => { gate.doorResolved(!!d); if (d) opens(d); else without('none'); }, () => { gate.doorResolved(false); without('unread'); });

  return {
    name: o.name, now,
    watch: (f) => { seen.add(f); return () => { seen.delete(f); }; },
    hear: (h) => { ears.add(h); return () => { ears.delete(h); }; },
    touch: (by) => { if (by !== 'see') ofIt = null; gate.pressTalk(); tell(); },       // see: she has what he shows her, and begins to listen; "Ask me." stands until he does
    end: () => { if (ofIt?.says === SEE.has) ofIt = null; gate.pressEnd(); tell(); },
    named: (on) => { o.hark?.turn(on); tell(); },
    ...(o.mute ? { ear: (open: boolean) => { talk?.mute(!open); tell(); } } : {}),
    draft: (text) => { if (text !== draft) { says(text); tell(); } },
    writes: (on) => { talk?.writing(on); if (on && ofIt?.says === SEE.has) { ofIt = null; tell(); } },                // he asks in letters, and what he shows her stands free above the keyboard
    write: (text) => {
      if (way) return false;
      if (road) { sayOfIt(HOME.slow); tell(); return false; }              // what he shows her is on its way: a line about it would be there first
      if (given.length && door) { void hands(door, text); return true; }
      ofIt = null;
      const ok = sends(text); if (ok) says(''); tell(); return ok;
    },
    give: (it) => { if ('not' in it) sayOfIt(GIVES.not[it.not]); else { given = [...given, it]; ofIt = null; } tell(); },
    takeOut: (id) => { halts(); ofIt = null; given = given.filter((x) => x.id !== id); tell(); },
    see: (it) => { if (it && !('not' in it)) { void shows(it); return; } ofIt = null; if (it) sayOfIt(GIVES.not[it.not]); tell(); },
    ...(side.show ? { show: side.show } : {}), ...(side.file ? { file: side.file } : {}),
    saw: () => { if (!late || stood || !front) return; stood = true; owe(talk?.thinksOn() ?? false); tell(); },
    older: () => { talk?.loadEarlier(); },
    act: (a) => { if (a.on !== BRAIN) return side.act({ ...a, n: ++acts }); const { thinks } = brain.now(), to = thinks && changeOf(thinks, a); if (to) void brain.choose(to); },
    answers: (on, to) => { if (on) yes.yes(to); else yes.no(to); },
    keepDoor: async (typed) => {
      const d = tidyDoor({ ...typed, ...(door?.push ? { push: true } : {}) });
      if (!addressOk(d.address)) return 'address';
      if (!d.clientId || !d.clientSecret) return 'key';
      try { await o.keeps.door.save(d); } catch { return 'phone'; }
      if (d.address !== door?.address) { reminds = []; opened = false; o.keeps.opened?.write(false); }
      opens(d);
      return 'kept';
    },
    theDoor: () => door,
    wayBack: () => { void talk?.wayBack(); },
    thinks: (open) => { if (!open) brain.read(); else if (can().includes(BRAIN)) void brain.look(); },
    front: (on) => { front = on; talk?.front(on); tell(); },
    close: () => { seen.clear(); halts(); road?.abort(); road = null; yes.close(); brain.forget(); unSide(); held?.forget(); talk?.close(); talk = null; lock?.is({ open: false, speaks: false, shut: false, front }); if (waits) clearTimeout(waits); clearTimeout(breath); },
  };
}
export const DOOR_WORDS = { address: ABOUT.wrongAddress, key: ABOUT.missingKey, phone: ABOUT.notKept } as const;
