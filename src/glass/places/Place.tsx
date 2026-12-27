// Which place stands on the glass: its own screen, or, while her side does not open it, the closed page.
import Animated from 'react-native-reanimated';
import { list, page } from '../../look/measures.ts';
import { closedTo } from '../../look/places.ts';
import type { PlaceId } from '../../look/places.ts';
import { useHer } from '../here.ts';
import { appear } from '../move.ts';
import { Closed } from './Closed.tsx';
import { Make } from './Make.tsx';
import { See } from './See.tsx';
import { Teach } from './Teach.tsx';
import { Think } from './Think.tsx';

const SCREENS = { think: Think, see: See, make: Make, teach: Teach };
export function Place({ id }: { id: PlaceId }) {
  const { now } = useHer(), Screen = SCREENS[id];
  if (id === 'teach' || !closedTo(now.can).includes(id)) return <Screen />;
  if (now.home === 'closed' && !now.away && !now.can.length) return null;  // before the line has opened nobody knows
  return <Animated.View style={[{ flex: 1 }, now.can.length ? null : appear(page.comesMs, list.hello)]}><Closed id={id} /></Animated.View>;   // it is open, and her hello comes a moment later
}
