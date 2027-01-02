// When a line of his becomes a thing, its point gathers from his words and travels into her light; and as soon as the four names stand on the bar, a
// small copy of it falls onto the place where that thing will live, and the sign there answers. It is the only teaching the places get.
import { useEffect, useRef, useState } from 'react';
import type { Thing } from '../contract/things.ts';
import { fly as size } from '../look/measures.ts';
import type { PlaceId } from '../look/places.ts';
import type { Fly, Spot } from './Fly.tsx';

const LIT: readonly Thing['stands'][] = ['now', 'waiting', 'ready', 'yes'];
// said: his words stand on the glass, at the spot `his`; names: the bar shows its names; shut: the places that are not open yet, onto which nothing falls; home: she is on the page and not in her seat. It gives back the
// things whose point is still on its way
export function useBorn(things: readonly Thing[], o: { said: boolean; his: Spot; names: boolean; shut: readonly PlaceId[]; home: boolean; fly: Fly; answers: (id: PlaceId) => void }): readonly string[] {
  const [known, setKnown] = useState<ReadonlySet<string>>(() => new Set(things.map((x) => x.id))), begun = useRef(new Set<string>()), [falls, setFalls] = useState<readonly Thing[]>([]), now = useRef(o);
  now.current = o;
  const fresh = things.filter((x) => !known.has(x.id)), born = fresh.filter((x) => begun.current.has(x.id) || (o.said && x.string && LIT.includes(x.stands) && (x.came.how === 'said' || x.came.how === 'wrote')));
  useEffect(() => {
    const knows = (ids: readonly string[]) => setKnown((all) => new Set([...all, ...ids]));
    if (fresh.length > born.length) knows(fresh.filter((x) => !born.includes(x)).map((x) => x.id));
    for (const x of born) if (!begun.current.has(x.id)) {
      begun.current.add(x.id);
      void now.current.fly(now.current.his, now.current.home ? x.string! : 'home', x.tint, { gathers: true }).then(() => { knows([x.id]); if (x.lives && !now.current.shut.includes(x.lives)) setFalls((all) => [...all, x]); });
    }
  });
  useEffect(() => {
    if (!o.names || !falls.length) return;
    const drop = (x: Thing) => { const { fly, home } = now.current; void fly(home ? x.string! : 'home', x.lives!, x.tint, { size: [size.copy, size.copy] }).then(() => now.current.answers(x.lives!)); };
    const t = setTimeout(() => { setFalls([]); falls.forEach((x, i) => setTimeout(drop, i * size.apartMs, x)); }, size.waitsMs);
    return () => clearTimeout(t);
  }, [o.names, falls]);
  return born.map((x) => x.id);
}
