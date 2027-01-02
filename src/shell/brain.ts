// Who thinks for her, and how hard: GET and POST /companion/brain, by the same road and with the same two headers as his way back (thread.ts). Her server names
// `brain` where it has this address; before that nobody asks. Pure: no screen, and no words of hers (glass/behind/thinks.ts has them).
// - Only her own JSON counts, and only whole: behind her gate a wrong key gets a login page with status 200. Anything else changes nothing.
// - What stands here is what home said last, never what he touched. His choice is on its way until home has answered it, and one is on its way at a time.
// - No answer is no "no": his choice may have arrived, and its answer got lost. So home is asked again how it stands, and what it says counts.
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';
import { addressOk } from './shell.ts';
import type { Door } from './shell.ts';

export const ANSWER_MS = 8000;       // so long one question waits for its answer
type Who = { brain: string; effort: string };
export type Named = { id: string; name: string };
export type Brain = Named & { can: boolean; why?: string; until?: number };   // can: false: not now, and why, in a word or two; until: ms since 1970
// now: who thinks in her next answer. usual: who does when he has chosen nothing. pick: his choice, of one of the two or of both; stays: until he changes it, else it ends by itself
export type Thinks = { now: Who; usual: Who; pick: (Partial<Who> & { stays: boolean }) | null; brains: readonly Brain[]; efforts: readonly Named[] };
export type Change = { brain: string } | { effort: string } | { usual: true };
// sent: his choice is on its way. asleep, no, away: it did not go through: the one he wants sleeps; home answered, and it was no yes; nothing came back
export type Is = '' | 'sent' | No;
type No = 'asleep' | 'no' | 'away';
export type Stand = { thinks: Thinks | null; is: Is };                        // one thing until something changes, so that nothing is drawn anew for nothing
export type BrainFetch = (url: string, init: { method: 'GET' | 'POST'; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const obj = (v: unknown) => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const word = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && !/[[\]]/.test(v);      // a bracket would make a handle of her sentence
const who = (v: unknown): Who | null => { const o = obj(v); return o && word(o.brain) && word(o.effort) ? { brain: o.brain, effort: o.effort } : null; };

// what it does not know it leaves out; null: this is not her answer, or not all of it
export function parseThinks(v: unknown): Thinks | null {
  const j = obj(v), now = who(j?.now), usual = who(j?.usual), brains: Brain[] = [], efforts: Named[] = [];
  if (!j || !now || !usual || !Array.isArray(j.brains) || !Array.isArray(j.efforts)) return null;
  for (const x of j.brains) {
    const b = obj(x), until = typeof b?.until === 'string' ? Date.parse(b.until) : NaN;
    if (!b || !word(b.id) || !word(b.name) || typeof b.can !== 'boolean') return null;
    brains.push({ id: b.id, name: b.name, can: b.can, ...(word(b.why) ? { why: b.why } : {}), ...(Number.isFinite(until) ? { until } : {}) });
  }
  for (const x of j.efforts) { const e = obj(x); if (!e || !word(e.id) || !word(e.name)) return null; efforts.push({ id: e.id, name: e.name }); }
  if (!brains.some((b) => b.id === now.brain) || !efforts.some((e) => e.id === now.effort)) return null;      // she could not say who it is
  const pick = obj(j.pick);
  if (!pick && j.pick !== null && j.pick !== undefined) return null;
  return { now, usual, pick: pick && { ...(word(pick.brain) ? { brain: pick.brain } : {}), ...(word(pick.effort) ? { effort: pick.effort } : {}), stays: pick.until === null || pick.until === undefined }, brains, efforts };
}

const brainUrl = (address: string): string => `${address.replace(/\/$/, '')}/companion/brain`;
// one question to home: with a change his choice, without one how it stands
async function ask(door: Door, send: BrainFetch, clock: Clock, change?: Change): Promise<Thinks | No> {
  if (!addressOk(door.address)) return 'away';
  const key = { 'CF-Access-Client-Id': door.clientId, 'CF-Access-Client-Secret': door.clientSecret };
  let stop: (() => void) | undefined;
  try {
    const comes = send(brainUrl(door.address), change ? { method: 'POST', headers: { ...key, 'content-type': 'application/json' }, body: JSON.stringify(change) } : { method: 'GET', headers: key });
    const got = await Promise.race([comes.then(async (r) => ({ r, j: await r.json().catch(() => null) })), new Promise<null>((ok) => { stop = clock(ANSWER_MS, () => ok(null)); })]);
    if (!got) return 'away';
    return (got.r.ok && parseThinks(got.j)) || (got.r.status === 409 && obj(got.j)?.error === 'asleep' ? 'asleep' : 'no');
  } catch { return 'away'; } finally { stop?.(); }
}
const came = (t: Thinks, c: Change) => ('usual' in c ? !t.pick : 'brain' in c ? t.now.brain === c.brain || t.pick?.brain === c.brain : t.now.effort === c.effort || t.pick?.effort === c.effort);

export function makeBrain(o: { door: () => Door | null; onChange: () => void; fetch?: BrainFetch; clock?: Clock }) {
  const send: BrainFetch = o.fetch ?? ((url, init) => fetch(url, init)), clock = o.clock ?? realClock;
  let now: Stand = { thinks: null, is: '' }, wanted: Change | null = null, newest = 0;
  const stand = (is: Is, thinks = now.thinks) => { now = { thinks, is }; o.onChange(); };
  // null: a newer question has gone out since, and its answer is the one that counts
  const asks = async (change?: Change) => { const n = ++newest, door = o.door(), got = door ? await ask(door, send, clock, change) : 'away'; return n === newest ? got : null; };
  const stands = async () => { const got = await asks(); if (got && typeof got !== 'string') stand(now.is === 'away' && wanted && came(got, wanted) ? '' : now.is, got); };
  return {
    now: () => now,
    async look() { if (now.is !== 'sent') await stands(); },                            // how it stands; while his choice is on its way, the answer to it says all of this too
    read() { if (now.is && now.is !== 'sent') stand(''); },                            // he has closed her names, and has read there what did not go through
    async choose(change: Change) {
      if (!now.thinks || now.is === 'sent') return;
      wanted = change; stand('sent');
      const got = await asks(change);
      if (got === null) return;
      if (typeof got !== 'string') return stand('', got);
      stand(got);
      await stands();
    },
    forget() { newest++; now = { thinks: null, is: '' }; wanted = null; },             // another door is another home, and it has said nothing yet
  };
}
