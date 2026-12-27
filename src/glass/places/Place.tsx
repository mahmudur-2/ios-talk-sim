// Which place stands on the glass: its own screen, or, while her side does not open it, the closed page.
import { closedTo } from '../../look/places.ts';
import type { PlaceId } from '../../look/places.ts';
import { useHer } from '../here.ts';
import { Closed } from './Closed.tsx';
import { Make } from './Make.tsx';
import { See } from './See.tsx';
import { Teach } from './Teach.tsx';
import { Think } from './Think.tsx';

const SCREENS = { think: Think, see: See, make: Make, teach: Teach };
export function Place({ id }: { id: PlaceId }) {
  const { now } = useHer(), Screen = SCREENS[id];
  return id === 'teach' || !closedTo(now.can).includes(id) ? <Screen /> : <Closed id={id} />;
}
