// What her hands made, changed or found out at home, and his touch on it. Her line brings it where she names `holds`: {"type":"holds","things":[...]}, right behind her hello and at each change,
// always the whole list, the newest first. This is the real one of the two sides the screens can have (contract/things.ts, Side). Pure: no screen.
// - A broken thing is left out and never the whole list; a kind that is not read here is shown plainly. Her words are words: a bracket in them is no handle.
// - His touch goes out once, under a number of its own, and the thing is marked until she has answered (touch: 'sent'). Her next list is the truth; but while a job of hers runs a new list comes every
//   few seconds, so only one in which this very thing stands otherwise is the answer. None for ANSWER_MS: then it stands as she says, or home was not reached.
// - A line that broke took a touch with it, perhaps. Where the first list on the new line shows the thing as he touched it, the same touch goes out again under the same number, but not before AGAIN_MS: her
//   side knows a number only on the line it came by, and may still be at work on the first. Where it stands otherwise that is the answer, or no longer what he saw when he said yes: nothing goes out. What he
//   throws away is thrown away however it stands.
// - Home says one thing at a time: what waits for his yes, then what is finished and new to him. The words are hers, the two answers the app's.
// - A file of a thing comes from her door with the two headers, once, and stays in memory: her door says no-store, so a picture drawn twice would else be fetched twice, also in the moment it grows.
// On the phone's disk lies nothing of all this but the ids that Home has told him of (told).
import type { Act, Answer, Ask, Back, Bodies, Five, Held, Receipt, Row, Says, Shown, Side, Sight, Stands, Thing } from '../contract/things.ts';
import { NOTHING } from '../contract/things.ts';
import { literal } from '../glass/handles.ts';
import { bytesToBase64 } from '../jobs/base64.ts';
import { HOLDS } from '../look/words.ts';
import type { NeedFromHer, NeedToHer } from '../talk/needs.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';
import { addressOk } from './shell.ts';
import type { Door } from './shell.ts';

export const MOST = 30, ANSWER_MS = 10_000, AGAIN_MS = 4_000, FIRST_MS = 1_500, FILE_MS = 15_000, LATER_MS = 4 * 60 * 60_000;       // ANSWER_MS: her door gives her 8 s. LATER_MS: so long Home is quiet about what he put off

// ---- her list, read
const obj = (v: unknown) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? literal(v) : undefined);
const texts = (v: unknown) => (Array.isArray(v) ? v.flatMap((x) => text(x) ?? []) : []);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const five = (v: unknown): Five | undefined => ([1, 2, 3, 4, 5] as const).find((n) => n === v);
const one = <T extends string>(v: unknown, of: readonly T[]) => of.find((x) => x === v);
const maybe = <K extends string, V>(k: K, v: V | undefined) => (v === undefined ? {} : { [k]: v }) as { [P in K]?: V };
const STANDS: readonly Stands[] = ['now', 'waiting', 'ready', 'yes', 'resting', 'done', 'failed'], BACK: readonly Back[] = ['touch', 'slide'];
const LIT: readonly Stands[] = ['now', 'waiting', 'ready', 'yes'], WAITS: readonly Stands[] = ['yes', 'ready'], OVER: readonly Stands[] = ['done', 'failed'];
const ID = /^[\w-]{1,40}$/, FILE = /^\w[\w.-]{0,79}$/;

// a file is called look.jpg in every thing: in here its name also says whose it is
export const fileOf = (id: string, file: string) => `${id}/${file}`;
const named = (id: string, v: unknown) => (typeof v === 'string' && FILE.test(v) ? fileOf(id, v) : undefined);
const sight = (id: string, v: unknown): Sight | null => { const o = obj(v), picture = named(id, o?.picture), high = o?.high; return picture && num(high) && high > 0 ? { picture, high } : null; };
const shown = (id: string, v: unknown): Shown | null => { const words = texts(obj(v)?.words); return words.length ? { words } : sight(id, v); };
const rows = (v: unknown): Row[] | undefined => { const all = Array.isArray(v) ? v.flatMap((x) => { const r = obj(x), says = text(r?.says); return r && says && num(r.n) ? [{ says, n: r.n, ...(num(r.lost) ? { lost: r.lost } : {}) }] : []; }) : []; return all.length ? all : undefined; };

// the kinds that come over her line, each with what its view needs. null: that is not there, and the thing is shown plainly, as one of any other kind is
const READ: { [K in 'answer' | 'change' | 'made']: (id: string, b: Record<string, unknown>) => Bodies[K] | null } = {
  answer: (_, b) => { const says = text(b.text); return says ? { text: says, ...maybe('rows', rows(b.rows)), ...(b.copies === true ? { copies: true as const } : {}) } : null; },
  change: (id, b) => { const before = shown(id, b.before), after = shown(id, b.after); return before && after ? { before, after, ...maybe('text', text(b.text)), ...maybe('rows', rows(b.rows)) } : null; },
  made: (id, b) => { const s = sight(id, b.sight); return s && { sight: s, ...maybe('says', text(b.says)) }; },
};

const askOf = (v: unknown): Ask | undefined => { const o = obj(v), by = one(o?.by, ['yes', 'slide', 'glance', 'sheet'] as const), words = text(o?.words); return by && words ? { by, words, ...maybe('says', text(o?.says)) } : undefined; };
const answersOf = (v: unknown): Answer[] | undefined => { const all = Array.isArray(v) ? v.flatMap((x) => { const a = obj(x), words = text(a?.words); return a && words && typeof a.id === 'string' && ID.test(a.id) ? [{ id: a.id, words, ...(typeof a.opens === 'string' ? { opens: a.opens } : {}) }] : []; }) : []; return all.length ? all : undefined; };
function receiptOf(v: unknown): Receipt | undefined {
  const o = obj(v), lies = text(o?.lies), who = text(o?.who);
  if (!o || !lies || !who) return undefined;
  const steps = Array.isArray(o.steps) ? o.steps.flatMap((s) => { const [when, what] = texts(s); return when && what ? [[when, what] as const] : []; }) : [];
  return { did: texts(o.did), touched: texts(o.touched), lies, proof: texts(o.proof), who, steps, ...maybe('back', one(o.back, BACK)), ...(o.keep === true ? { keep: true as const } : {}) };
}

// her side names a thing with the first words of what he said, cut after a whole word. Where his words go on, the name says so
const goesOn = (title: string, his: string) => (his.toLowerCase().startsWith(`${title.toLowerCase()} `) && !/[.!?…]$/.test(title) ? `${title} …` : title);

// null: without these it is no thing
function thingOf(v: unknown): Thing | null {
  const x = obj(v), id = typeof x?.id === 'string' && ID.test(x.id) ? x.id : '', title = text(x?.title), line = text(x?.line), stands = one(x?.stands, STANDS);
  if (!x || !id || !title || !line || !stands) return null;
  const came = obj(x.came), asks = askOf(x.asks), b = obj(x.body) ?? {}, kind = one(x.kind, ['answer', 'change', 'made'] as const), body = kind && READ[kind](id, b), proof = obj(x.proof), says = text(proof?.says), result = obj(x.result), became = text(result?.says), opens = obj(x.open), what = one(opens?.what, ['page', 'file'] as const), file = named(id, opens?.file);
  return {
    id, stands: asks && stands === 'ready' ? 'yes' : stands, title: goesOn(title, text(came?.words) ?? ''), line,            // her side says that it is ready; on the glass what waits for his yes has a word of its own, and with it her signal
    lives: one(x.lives, ['think', 'see', 'make', 'teach'] as const) ?? null, tint: five(x.tint) ?? 1, ...maybe('string', five(x.string)), ...maybe('project', text(x.project)),
    came: { how: one(came?.how, ['said', 'wrote', 'shared', 'showed'] as const) ?? 'said', when: text(came?.when) ?? '', words: text(came?.words) ?? '' },
    ...maybe('at', num(x.at) ? x.at : undefined), ...maybe('picture', named(id, x.picture)), ...maybe('open', file && what && { file, what }), ...maybe('called', text(x.called)), ...maybe('shelf', text(x.shelf)), ...(x.older === true ? { older: true as const } : {}),
    ...maybe('proof', says && { says, more: texts(proof?.more) }), ...maybe('steps', texts(x.steps).length ? texts(x.steps) : undefined), ...maybe('asks', asks), ...maybe('answers', answersOf(x.answers)),
    ...maybe('result', became && { says: became, ...maybe('undo', one(result?.undo, BACK)) }), ...maybe('wonders', text(x.wonders)), ...maybe('receipt', receiptOf(x.receipt)), ...maybe('night', text(x.night)),
    ...(body ? { kind, body } : { kind: 'plain', body: { text: text(b.text) ?? '' } }),
  } as Thing;
}
export function thingsOf(list: readonly unknown[]): Thing[] {
  const all = new Map<string, Thing>();
  for (const v of list) { const x = thingOf(v); if (x && !all.has(x.id) && all.size < MOST) all.set(x.id, x); }
  return [...all.values()];
}

// ---- the side
export type FileFetch = (url: string, init: { method: 'GET'; headers: Record<string, string> }) => Promise<{ ok: boolean; url?: string; text(): Promise<string>; arrayBuffer(): Promise<ArrayBuffer> }>;
type Sent = { a: Act & { n: number }; was: string; out: boolean; heard: boolean; off?: () => void };           // was: how the thing stood then; out: it has gone out on a line; heard: a list has come since
const TO_HER: readonly string[] = ['yes', 'undo', 'back', 'gone'];
// what of a thing his touch can change, and whether it still offers what he touched
const how = (x: Thing | undefined) => JSON.stringify([x?.stands, x?.asks, x?.answers, x?.result]);
const offers = (x: Thing, does: string) => (does === 'yes' ? !!x.asks : does === 'undo' ? !!x.result?.undo : !!x.answers?.some((a) => a.id === does));
const PLACES: readonly Five[] = [2, 4, 3, 5, 1];                           // where in her light a thing without a string gets its point; the first string is also the one of her news

export type HeldSide = Side & Required<Pick<Side, 'file'>> & { receive: (e: NeedFromHer) => void; forget: () => void };
export function makeHeld(o: { door: () => Door | null; send: (j: NeedToHer) => boolean; told?: { read: () => string; write: (ids: string) => void }; fetch?: FileFetch; clock?: Clock; now?: () => number }): HeldSide {
  const clock = o.clock ?? realClock, time = o.now ?? Date.now, get: FileFetch = o.fetch ?? ((url, init) => fetch(url, init)), seen = new Set<(h: Held) => void>();
  const from = time();                                                     // her side remembers each number, and the screens count from 1 at each start of the app
  let list: readonly Thing[] = [], held: Held = NOTHING, holds = false, first = false;           // first: the next list is how it stood before anything of his could come over this line
  const sent = new Map<string, Sent>(), marks = new Map<string, { touch: 'not' | 'away'; says?: string }>(), strings = new Map<string, Five>(), later = new Map<string, number>(), files = new Map<string, string | Promise<string | null>>();

  // what Home has told him of, by id; '': this phone has never told him anything, so what was finished before is no news, but the newest of it
  let told = (o.told?.read() ?? '').split(' ').filter(Boolean);
  const tell = (...ids: string[]) => { const more = ids.filter((id) => !told.includes(id)); if (!more.length) return; told = [...told, ...more].slice(-2 * MOST); o.told?.write(told.join(' ')); };
  const news = (x: Thing) => OVER.includes(x.stands) && !!x.result;
  const saysOf = (things: readonly Thing[]): Says | null => {
    const waits = things.find((x) => WAITS.includes(x.stands) && x.touch !== 'sent' && !((later.get(x.id) ?? 0) > time())), x = waits ?? things.find((t) => news(t) && !told.includes(t.id));
    return x ? { text: x.line, ...(waits ? { more: HOLDS.waits } : {}), answers: [{ id: 'show', words: HOLDS.show, opens: x.id }, { id: 'later', words: HOLDS.later }] } : null;
  };

  // a point in her light for what is in motion or waits for him, where she gave it none: each keeps its place for as long as it is there
  const strung = (x: Thing): Thing => { const string = x.string ?? strings.get(x.id); return string && !x.string ? { ...x, string } : x; };
  const points = () => {
    const lit = list.filter((x) => LIT.includes(x.stands)), own = new Set(lit.flatMap((x) => x.string ?? []));
    for (const [id, s] of strings) if (own.has(s) || !lit.some((x) => x.id === id && !x.string)) strings.delete(id);
    for (const x of lit) if (!x.string && !strings.has(x.id)) { const free = PLACES.find((s) => !own.has(s) && ![...strings.values()].includes(s)); if (free) strings.set(x.id, free); }
  };
  const touched = (x: Thing): Thing => {
    const mark = marks.get(x.id), touch = sent.has(x.id) ? 'sent' : mark && mark.says === x.result?.says ? mark.touch : x.asks && x.result ? 'not' : undefined;
    return touch ? { ...x, touch } : x;
  };
  const changed = () => {
    const things = list.filter((x) => sent.get(x.id)?.a.does !== 'gone').map(strung).map(touched);
    held = holds ? { says: saysOf(things), things } : NOTHING;
    seen.forEach((f) => f(held));
  };

  const over = (id: string) => { sent.get(id)?.off?.(); sent.delete(id); };
  function goes(s: Sent) {
    const { on, does, n } = s.a;
    s.off?.();
    s.heard = false;
    if (first) { s.off = clock(FIRST_MS, () => { first = false; goes(s); }); return; }   // her hello is here and her list is not yet: it goes out behind that one, at once; where none comes it has waited long enough
    if (o.send({ type: 'act', n, on, does })) s.out = true;                // the line is closed: it goes out behind the first list of the next one
    s.off = clock(ANSWER_MS, () => {
      if (does === 'gone' && !s.heard) return goes(s);                     // he has thrown it away, and it stays away until she says otherwise
      over(on);
      if (!s.heard) marks.set(on, { touch: 'away', says: list.find((x) => x.id === on)?.result?.says });
      changed();
    });
  }
  function came(things: readonly Thing[]) {
    if (!o.told?.read() && !told.length) tell('-', ...things.filter(news).slice(1).map((x) => x.id));
    list = things;
    for (const s of [...sent.values()]) {
      const x = things.find((t) => t.id === s.a.on);
      if (x && (s.a.does === 'gone' || how(x) === s.was)) { s.heard = true; continue; }
      over(s.a.on);
      if (x?.result && offers(x, s.a.does)) marks.set(x.id, { touch: 'not', says: x.result.says });       // it offers what he touched as before, and says something else: that is why
    }
    const again = first;
    first = false;
    if (again) for (const s of sent.values()) if (s.out) { s.off?.(); s.off = clock(AGAIN_MS, () => goes(s)); } else goes(s);
    for (const name of files.keys()) if (!things.some((x) => name.startsWith(`${x.id}/`))) files.delete(name);
    points(); changed();
  }
  const forget = () => { for (const id of [...sent.keys()]) over(id); [marks, strings, later, files].forEach((m) => m.clear()); list = []; holds = first = false; held = NOTHING; };

  // a picture as an address that holds it, a page as its text; null: it did not come
  async function load(name: string): Promise<string | null> {
    const door = o.door();
    let stop: (() => void) | undefined;
    if (!door || !addressOk(door.address)) return null;
    try {
      const url = `${door.address.replace(/\/$/, '')}/companion/thing/${name}`, all = async () => {
        const r = await get(url, { method: 'GET', headers: { 'CF-Access-Client-Id': door.clientId, 'CF-Access-Client-Secret': door.clientSecret } });
        if (!r.ok || (r.url && !r.url.endsWith(`/companion/thing/${name}`))) return null;      // a wrong key is led away to a login page, with status 200
        if (name.endsWith('.html')) return (await r.text()) || null;
        const bytes = new Uint8Array(await r.arrayBuffer());
        return bytes[0] === 0xff && bytes[1] === 0xd8 ? `data:image/jpeg;base64,${bytesToBase64(bytes)}` : null;
      };
      return await Promise.race([all(), new Promise<null>((ok) => { stop = clock(FILE_MS, () => ok(null)); })]);
    } catch { return null; } finally { stop?.(); }
  }

  return {
    now: () => held,
    watch: (f) => { seen.add(f); return () => { seen.delete(f); }; },
    act({ on, does, n }) {
      const x = on === 'home' ? held.things.find((t) => t.id === held.says?.answers?.[0].opens) : list.find((t) => t.id === on);
      if (!x) return;
      if (on === 'home' ? does === 'later' : does === 'seen') {
        if (!LIT.includes(x.stands) || on !== 'home') { if (x.stands !== 'now' && x.stands !== 'waiting') tell(x.id); } else later.set(x.id, time() + LATER_MS);
        return changed();
      }
      if (on === 'home' || !TO_HER.includes(does)) return;
      over(on); marks.delete(on); tell(on);
      const s: Sent = { a: { on, does, n: from + n }, was: how(x), out: false, heard: false };
      sent.set(on, s); goes(s); changed();
    },
    file(name) {
      const m = /^([\w-]+)\/([^/]+)$/.exec(name);
      if (!m || !ID.test(m[1]) || !FILE.test(m[2])) return name;           // what he gives her lies on the phone, and its name is its own address
      const there = files.get(name);
      if (there) return there;
      const comes: Promise<string | null> = load(name).then((is) => { if (files.get(name) === comes) { if (is) files.set(name, is); else files.delete(name); } return is; });
      files.set(name, comes);
      return comes;
    },
    receive(e) {
      if (e.type === 'hello') { const is = e.abilities.includes('holds'); if (!is && holds) { forget(); changed(); } holds = first = is; }
      else if (e.type === 'holds' && holds) came(thingsOf(e.things));
    },
    forget: () => { const was = held; forget(); if (was !== held) changed(); },       // another door is another home
  };
}
