// What unfolds under a line and folds again: its height goes with the look's movement, and what lies under it follows. While it folds it still
// shows what it held.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useLook } from '../look.tsx';
import { run } from '../move.ts';

// arrives: something new comes with it, so it opens with the look's `enter`
export function Fold({ open, children, onFolded, arrives }: { open: boolean; children: ReactNode; onFolded?: () => void; arrives?: boolean }) {
  const l = useLook(), move = l.t.motion[arrives && open ? 'enter' : 'move'], still = l.still, kept = useRef(children), [laid, setLaid] = useState(open), was = useRef(open), part = useSharedValue(open ? 1 : 0), high = useSharedValue(0), folded = useRef(onFolded);
  if (open) kept.current = children;
  folded.current = onFolded;
  useEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (open) setLaid(true);
    const done = () => { if (!was.current) { setLaid(false); folded.current?.(); } };
    part.value = run(open ? 1 : 0, move, 0, still, (all) => { 'worklet'; if (all && !open) scheduleOnRN(done); });
  }, [open, move, still, part]);
  const folds = useAnimatedStyle(() => { const p = Math.max(0, part.value); return p === 1 ? { height: 'auto', opacity: 1, overflow: 'visible' } : { height: Math.min(1.05, p) * high.value, opacity: Math.min(1, p), overflow: 'hidden' }; });
  if (!laid && !open) return null;
  return <Animated.View pointerEvents={open ? 'auto' : 'none'} style={folds}><View onLayout={(e) => { high.value = e.nativeEvent.layout.height; }}>{kept.current}</View></Animated.View>;
}
