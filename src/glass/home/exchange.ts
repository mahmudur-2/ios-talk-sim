// The talk as Home and a place show it: his last line, her answer to it, and the answers before that. Pure, so a test can run it. `now` says only
// what stands at her side; an answer that is over leaves there the moment she listens again, and here it stays until his next line.
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { talked } from '../../look/measures.ts';
import type { Where } from '../../look/places.ts';
import { GIVES, NOTES, SEE } from '../../look/words.ts';
import type { Now } from '../her.ts';

export type Answer = { key: number; lines: readonly string[] };
// before: what stood there when this talk began, and is none of it; over: her answer has ended and she listens again
export type Exchange = { before: Now['her']; n: number; older: readonly Answer[]; hers: Answer | null; over: boolean; his: string };
export const begins = (her: Now['her']): Exchange => ({ before: her, n: 0, older: [], hers: null, over: false, his: '' });

// his next line sends her last answer up among the older ones (one more is kept than is seen, so that it can fade)
const up = (x: Exchange) => (x.hers ? [...x.older, x.hers].slice(-talked.older - 1) : x.older);
export function follows(x: Exchange, { his, her }: Pick<Now, 'his' | 'her'>): Exchange {
  if (her === x.before) return x;
  if (her.length && x.hers && !x.over) return { ...x, hers: { ...x.hers, lines: her }, his };
  if (her.length) return { ...x, older: up(x), hers: { key: x.n + 1, lines: her }, n: x.n + 1, over: false, his };
  if (his) return { ...x, older: up(x), hers: null, over: false, his };
  return { ...x, over: x.hers !== null, his: '' };
}
export const says = (x: Exchange | null) => !!x && (x.his !== '' || x.hers !== null || x.older.length > 0);
// a note with nothing said above it is Home's own once the talk is over (says.ts); a second copy of it would lie on her words
export const shown = (x: Exchange | null, home: boolean, open: boolean) => x !== null && (!home || open || says(x));

// something of a talk stands there: his line, her answer, or a note alone. A place clears its ground under it for so long (places/Page.tsx)
export const stands = (x: Exchange | null, note: string) => x !== null && (says(x) || note !== '');

// From one moment to the next. A talk that ends takes its words with it, and so does a step to another place, unless it ended with a note (then what was said stays above it until his next
// touch). What he wrote, and her answer, stay for a while after the keyboard is gone: he closed it to read. So long, and no longer, does a note keep them where she has something for him.
// In See her word about what he shows her stands there without a talk too, from the moment she says it
const OF_IT: readonly string[] = [SEE.has, ...Object.values(GIVES.not), NOTES.N18];
type Moment = Pick<Now, 'his' | 'her' | 'open' | 'state' | 'note'>;
export type Followed = { x: Exchange | null; on: boolean; wrote: boolean; now: Moment | null; at: Where; writing: boolean };
export const NOTHING: Followed = { x: null, on: false, wrote: false, now: null, at: 'home', writing: false };
export function next(was: Followed, now: Moment, at: Where, writing: boolean): Followed {
  if (was.now === now && was.at === at && was.writing === writing) return was;
  const on = now.open || writing || now.state !== 'idle', wrote = on ? !now.open : was.wrote;
  const ofIt = at === 'see' && was.at === at && now.note !== was.now?.note && OF_IT.includes(now.note);
  const x = on || was.on ? follows(was.x ?? begins(now.her), now) : was.x ?? (ofIt ? begins(now.her) : null);  // her last words and the end of the talk may come in one moment
  return { x: !on && (!(wrote || now.note) || was.at !== at) ? null : x, on, wrote, now, at, writing };
}

// The root follows a talk, once, and Home, a place and the talk on the glass read the same. turned: he has turned to the page, or has had time to read, and what stands of a talk that is over
// goes; while one goes on it does nothing
export function useExchange(now: Now, at: Where, writing: boolean): { exchange: Exchange | null; turned: () => void } {
  const last = useRef(NOTHING), [, again] = useReducer((n: number) => n + 1, 0);
  last.current = next(last.current, now, at, writing);
  const { x: exchange, on } = last.current, stays = !on && says(exchange), noted = now.note !== '' && !now.late && !now.news;
  const turned = useCallback(() => { if (last.current.on || !last.current.x) return; last.current = { ...last.current, x: null }; again(); }, []);
  useEffect(() => {
    if (!stays || noted) return;
    const t = setTimeout(turned, talked.quietMs);
    return () => clearTimeout(t);
  }, [stays, noted, turned]);
  return { exchange, turned };
}

// what she says as sentences, for a long answer that stands on Home with its first one. The number that begins a line of a list ends none
export const sentences = (text: string) => text.split(/(?<=[.?!][”’)]*)(?<!(?:^|[.?!:])\s*\d+\.)\s+/m).filter(Boolean);
