// What changes its seat in a list travels there with the look's movement. First everything learns that it may travel; in the next frame the
// list changes; and when all of it has arrived nothing travels any more, so that a line that unfolds is not chased.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Easing, LinearTransition } from 'react-native-reanimated';
import { line } from '../../look/measures.ts';
import type { Motion } from '../../look/themes.ts';
import { useLook } from '../look.tsx';

const EASE = [0.2, 0.8, 0.2, 1] as const;
export const way = (m: Motion) => (m.type === 'timing' ? LinearTransition.duration(m.duration).easing(Easing.bezier(...m.bezier))
  : Platform.OS === 'web' ? LinearTransition.duration(line.travels).easing(Easing.bezier(...EASE))                        // a browser has no spring for this
    : LinearTransition.springify().mass(m.mass).stiffness(m.stiffness).damping(Math.max(m.damping, 2 * Math.sqrt(m.stiffness * m.mass))));

export function useTravel(): [layout: ReturnType<typeof way> | undefined, go: (change: () => void, after?: number) => void] {
  const l = useLook(), { move } = l.t.motion, [on, setOn] = useState(false), waits = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => waits.current.forEach(clearTimeout), []);
  const go = useCallback((change: () => void, after = 0) => {
    waits.current.forEach(clearTimeout); setOn(true);
    waits.current = [setTimeout(change, Math.max(after, 20)), setTimeout(() => setOn(false), Math.max(after, 20) + 3 * line.travels)];
  }, []);
  return [on && !l.still ? way(move) : undefined, go];
}
