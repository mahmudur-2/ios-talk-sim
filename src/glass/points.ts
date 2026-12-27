// What she holds, as the points in her light: one for each string, the most important first, never more than five. What rests or is done is not
// drawn; what is open has left her light; what he kept or let go melts there. While what she holds lies open, each point stands at its line.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Thing } from '../contract/things.ts';
import { light } from '../look/measures.ts';
import type { Over } from './here.ts';
import type { Point } from './light/Light.tsx';

const NONE: readonly Thing[] = [];
const RANK = { yes: 0, ready: 1, now: 2, waiting: 3 } as const, drawn = (s: Thing['stands']): s is keyof typeof RANK => s in RANK;
export function pointsOf(things: readonly Thing[], news: boolean, open: string | null): Point[] {
  const out: Point[] = news ? [{ id: 'news', string: 1, tint: 1, kind: 'ready' }] : [];
  const mine = things.flatMap((x) => (x.string && drawn(x.stands) && x.id !== open ? [{ id: x.id, string: x.string, tint: x.tint, kind: x.stands }] : [])).sort((a, b) => RANK[a.kind] - RANK[b.kind]);
  for (const p of mine) if (!out.some((o) => o.string === p.string) && !(p.kind === 'now' && out.some((o) => o.kind === 'now'))) out.push(p);
  return out;
}
// over: what lies there, or still falls away; flying: the things whose point is on its way into her light
export function usePoints(things: readonly Thing[], news: boolean, over: Over, flying: readonly string[]): readonly Point[] {
  const lies = over === 'holds', open = over !== null && typeof over === 'object' ? over.thing : null, away = flying.join(' ');
  const points = useMemo(() => pointsOf(lies ? NONE : things.filter((x) => !away.split(' ').includes(x.id)), news && !lies, open), [things, news, open, lies, away]);
  const last = useRef(points), [melting, setMelting] = useState<readonly Point[]>([]);
  useEffect(() => {
    const gone = lies ? [] : last.current.filter((p) => p.id !== open && !away.split(' ').includes(p.id) && !points.some((q) => q.id === p.id) && !points.some((q) => q.string === p.string));
    last.current = points;
    if (!gone.length) return;
    setMelting(gone.map((p) => ({ ...p, melts: true })));
    const t = setTimeout(() => setMelting([]), light.meltMs + 40);
    return () => clearTimeout(t);
  }, [points, open, lies, away]);
  return useMemo(() => [...points, ...melting.filter((m) => !points.some((p) => p.id === m.id || p.string === m.string))], [points, melting]);
}
