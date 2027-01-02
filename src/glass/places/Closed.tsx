// A place that is not open yet: what she cannot do, and what opens it. Nothing here can be touched or taken for a button. It is said only once she cannot
// name the place in a moment any more (her.ts, unsure), and it comes with the page, or in a fade of its own where he waits there.
import { useState } from 'react';
import Animated from 'react-native-reanimated';
import { page } from '../../look/measures.ts';
import { CLOSED, MAKE_MEANWHILE, SEE_MEANWHILE } from '../../look/words.ts';
import { useHer } from '../here.ts';
import { appear } from '../move.ts';
import { Page } from './Page.tsx';

export function Closed({ id }: { id: keyof typeof CLOSED }) {
  const { can, unsure } = useHer().now, waits = unsure.includes(id), [waited] = useState(waits), [first, second] = id === 'see' && can.includes('toss') ? SEE_MEANWHILE : id === 'make' && can.includes('holds') ? MAKE_MEANWHILE : CLOSED[id];
  return waits ? null : <Animated.View style={[{ flex: 1 }, waited ? appear(page.comesMs) : null]}><Page id={`${id}-closed`} first={first} second={second} /></Animated.View>;
}
