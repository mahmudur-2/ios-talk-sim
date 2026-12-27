// The talk as Home and a place show it: his last line, her answer to it, and the answers before that. Pure, so a test can run it. `now` says only
// what stands at her side; an answer that is over leaves there the moment she listens again, and here it stays until his next line.
import { useEffect, useReducer, useRef } from 'react';
import { talked } from '../../look/measures.ts';
import type { Now } from '../her.ts';
import { useGlass, useHer } from '../here.ts';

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

// A talk that ends takes its words with it, unless it ended with a note (then what was said stays above it until his next touch). What he wrote, and
// her answer, stay for a while after the keyboard is gone: he closed it to read. So long, and no longer, does a note keep them where she has something for him
export function useExchange(): Exchange | null {
  const { now } = useHer(), { at, writing } = useGlass(), on = now.open || writing || now.state !== 'idle';
  const last = useRef<{ x: Exchange | null; wrote: boolean; at: string; on: boolean }>({ x: null, wrote: false, at, on: false }), [, again] = useReducer((n: number) => n + 1, 0);
  const { x: before, wrote, at: there, on: was } = last.current, takes = on || was;                        // her last words and the end of the talk may come in one moment
  last.current = { x: takes ? follows(before ?? begins(now.her), now) : before, wrote: on ? !now.open : wrote, at, on };
  if (!on && (!(wrote || now.note) || there !== at)) last.current.x = null;
  const x = last.current.x, stays = !on && says(x), noted = now.note !== '' && !now.late && !now.news;
  useEffect(() => {
    if (!stays || noted) return;
    const t = setTimeout(() => { last.current.x = null; again(); }, talked.quietMs);
    return () => clearTimeout(t);
  }, [stays, noted]);
  return x;
}

// what she says as sentences, for a long answer that stands on Home with its first one. The number that begins a line of a list ends none
export const sentences = (text: string) => text.split(/(?<=[.?!][”’)]*)(?<!(?:^|[.?!:])\s*\d+\.)\s+/m).filter(Boolean);
