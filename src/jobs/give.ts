// One thing that he gives her from his phone goes up to her: POST <her door>/companion/toss, under a key of its own, until her own word says that she has it. Under the same key it is the same thing to
// her, however often it comes, so a try whose answer was lost is made again here. (toss.ts is the queue for things that bring something back; for these nothing comes back, and nobody waits.)
// Only her own JSON is a yes: behind her gate a wrong key gets a login page with status 200.
import type { Given } from '../phone/port.ts';
import type { Door } from '../shell/shell.ts';
import { realClock } from '../talk/talk-line.ts';
import type { Clock } from '../talk/talk-line.ts';
import type { Toss } from '../talk/needs.ts';
import { tossUrl } from './toss.ts';
import type { TossFetch } from './toss.ts';

// kept: she has it. away: it did not get there; later: too many in one hour; full: her store is; big: over her door's 8 MiB; unread: she cannot open it; key: her gate refused this phone
export type Went = 'kept' | 'away' | 'later' | 'full' | 'big' | 'unread' | 'key';
export type Give = (door: Door, given: Given, words: string, stop: AbortSignal) => Promise<Went>;

const SAYS: Partial<Record<number, Went>> = { 400: 'unread', 401: 'key', 403: 'key', 413: 'big', 429: 'later', 507: 'full' };   // none of these gets better by asking again at once
export const AGAIN_MS: readonly number[] = [1000, 3000];                   // before the second try and before the third; after that he hears of it
export const triesMs = (letters: number) => 30_000 + letters / 40;         // one try: 40 letters a ms is a phone with one bar
const MOST = { words: 2000, name: 200, mime: 100 };                        // as many letters as her side takes of each

export function makeGive(o: { fetch?: TossFetch; clock?: Clock } = {}): Give {
  const send: TossFetch = o.fetch ?? ((url, init) => fetch(url, init)), clock = o.clock ?? realClock;

  async function once(door: Door, body: string, stop: AbortSignal): Promise<Went> {
    const c = new AbortController(), cut = () => c.abort();
    let late = () => {};
    stop.addEventListener('abort', cut);
    try {
      const over = new Promise<never>((_, no) => { const end = () => { cut(); no(new Error('over')); }; late = clock(triesMs(body.length), end); stop.addEventListener('abort', end, { once: true }); });
      const asked = send(tossUrl(door.address), { method: 'POST', headers: { 'CF-Access-Client-Id': door.clientId, 'CF-Access-Client-Secret': door.clientSecret, 'content-type': 'application/json' }, body, signal: c.signal });
      const r = await Promise.race([asked, over]), said = SAYS[r.status];
      if (said) return said;
      if (!r.ok) return 'away';
      const j = (await r.json().catch(() => undefined)) as { ok?: unknown; id?: unknown } | null | undefined;
      return j === undefined ? 'key' : j?.ok === true && typeof j.id === 'string' ? 'kept' : 'away';
    } catch { return 'away'; } finally { late(); stop.removeEventListener('abort', cut); }
  }

  return async (door, { id, load, private: own }, words, stop) => {
    if (!load) return 'unread';
    const said = words.trim().slice(0, MOST.words);                        // beside the thing too: her side reads there whether he calls it private
    const toss: Toss = { kind: load.kind, key: id, name: load.name.slice(0, MOST.name), mime: load.mime.slice(0, MOST.mime), ...(said && { words: said }), ...(own && { private: true }), body: load.body }, body = JSON.stringify(toss);
    for (let n = 0; ; n++) {
      const went = await once(door, body, stop);
      if (went !== 'away' || stop.aborted || n === AGAIN_MS.length) return went;
      await new Promise<void>((on) => { const off = clock(AGAIN_MS[n], on); stop.addEventListener('abort', () => { off(); on(); }, { once: true }); });
      if (stop.aborted) return 'away';
    }
  };
}
