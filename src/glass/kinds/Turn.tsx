// What gives way to something else in the same place: the old one fades where it stood while the new one arrives, and what lies under them follows
// to the new height with the look's `move`. by: what stands there now; from: px that the new one comes from (below: more than 0) and the old one goes to.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { page } from '../../look/measures.ts';
import { useLook } from '../look.tsx';
import { rise, run, vanish } from '../move.ts';

export function Turn({ by, from = 0, children }: { by: string; from?: number; children: ReactNode }) {
  const l = useLook(), { move } = l.t.motion, still = l.still, last = useRef({ by, node: children }), gone = useRef<{ by: string; node: ReactNode } | null>(null), turned = useRef(false), high = useRef(0), goes = useRef(false), [, again] = useState(0);
  const h = useSharedValue(0), on = useSharedValue(false);
  if (last.current.by !== by) { gone.current = last.current; turned.current = true; }
  last.current = { by, node: children };
  useLayoutEffect(() => { if (!turned.current || still) return; goes.current = true; h.value = high.current; on.value = true; }, [by, still, h, on]);
  useEffect(() => { if (!gone.current) return; const t = setTimeout(() => { gone.current = null; again((n) => n + 1); }, page.leavesMs + 20); return () => clearTimeout(t); }, [by]);
  const ends = useCallback(() => { goes.current = false; }, []);
  const sized = (to: number) => { if (goes.current) h.value = run(to, move, Math.abs(to - high.current), false, (all) => { 'worklet'; if (all) { on.value = false; scheduleOnRN(ends); } }); high.current = to; };
  const holds = useAnimatedStyle(() => ({ height: on.value ? h.value : 'auto' }));
  const old = gone.current;
  return (
    <Animated.View style={holds}>
      {old && old.by !== by ? <Animated.View key={old.by} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, vanish(page.leavesMs)]}>{old.node}</Animated.View> : null}
      <Animated.View key={by} onLayout={(e) => sized(e.nativeEvent.layout.height)} style={turned.current ? rise(still ? 0 : from, page.comesMs) : null}>{children}</Animated.View>
    </Animated.View>
  );
}
