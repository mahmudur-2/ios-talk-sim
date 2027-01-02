// A place that is not open yet: what she cannot do, and what opens it. Nothing here can be touched or taken for a button. It is said only once she cannot
// name the place in a moment any more (her.ts, unsure), and it comes with the page, or in a fade of its own where he waits there. As long as home is
// silent nothing of it is known, and his things may stand here as soon as it answers.
import { useState } from 'react';
import Animated from 'react-native-reanimated';
import { page } from '../../look/measures.ts';
import { opensBy } from '../../look/places.ts';
import { CLOSED } from '../../look/words.ts';
import { silent } from '../her.ts';
import { useHer } from '../here.ts';
import { appear } from '../move.ts';
import { Page } from './Page.tsx';

export function Closed({ id }: { id: keyof typeof CLOSED }) {
  const { now } = useHer(), { unsure } = now, waits = opensBy(id).some((a) => unsure.includes(a)), word = silent(now);
  const [first, second] = word ? [word, null] : CLOSED[id], [was] = useState(waits ? null : first);
  return waits ? null : <Animated.View key={first} style={[{ flex: 1 }, first === was ? null : appear(page.comesMs)]}><Page id={`${id}-closed`} first={first} second={second} /></Animated.View>;
}
