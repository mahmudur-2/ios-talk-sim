// The one sheet: it rises from below over a page, follows a finger down at its head or its foot, and closes past 120 px or on a flick.
// It is solid, like the bar: an iPhone's frosted glass is Apple's, and behind it there is only page colour.
import { useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { page, sheet } from '../look/measures.ts';
import { useGlass } from './here.ts';
import { Scroll } from './Scroll.tsx';
import { useLook } from './look.tsx';
import { appear, run } from './move.ts';

// head, foot: what stays while the middle scrolls; he can drag the sheet by them. from: how far below the screen's top it begins; bare: the page's own ground.
// stands: it takes the place of a sheet that is up already, so it does not rise, and only what it holds fades in. onPast, turn, follow: see Scroll
type Props = { children: ReactNode; head?: ReactNode; foot?: ReactNode; from?: number; bare?: boolean; stands?: boolean; follow?: boolean; turn?: string | null; onPast?: (edge: 'start' | 'end') => void; testID?: string };
export function Sheet({ children, head, foot, from = sheet.from, bare, stands, follow, turn, onPast, testID }: Props) {
  const l = useLook(), { size, over, lay } = useGlass(), high = size.height - from, y = useSharedValue(stands ? 0 : high), open = over !== null, { enter, move } = l.t.motion, fades = stands ? appear(page.comesMs) : null;
  useEffect(() => { y.value = open ? withDelay(l.still ? 0 : sheet.late, run(0, enter, high, l.still)) : run(high, move, high, l.still); }, [open, high, enter, move, l.still, y]);
  const close = useCallback(() => lay(null), [lay]);
  const drag = () => Gesture.Pan().activeOffsetY(8).onUpdate((e) => { y.value = Math.max(0, e.translationY); }).onEnd((e) => {
    if (e.translationY > sheet.letGo || e.velocityY > sheet.flick) scheduleOnRN(close); else y.value = run(0, move, high, l.still);
  });                                                                      // made anew for each part he can drag it by: one gesture serves one part only
  const slides = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const edge = l.d.edge[l.mode] ?? l.d.rim[l.mode], ground = bare ? l.c.page : l.ground, r = from ? l.shape.sheet : 0;                  // to the full height it has no edge
  return (
    <Animated.View testID={testID} accessibilityViewIsModal onAccessibilityEscape={close} style={[styles.sheet, { top: from, borderTopLeftRadius: r, borderTopRightRadius: r, backgroundColor: ground, borderTopWidth: from ? 1 : 0, borderTopColor: edge }, l.d.shadow[l.mode] ? ({ boxShadow: l.d.shadow[l.mode] } as ViewStyle) : null, slides]}>
      <GestureDetector gesture={drag()}><Animated.View style={[styles.head, { paddingTop: sheet.pad }, fades]}>{head ?? <View style={{ height: 8 }} />}</Animated.View></GestureDetector>
      <Scroll ground={ground} follow={follow} turn={turn} onPast={onPast} inner={{ paddingHorizontal: sheet.side, paddingBottom: foot ? sheet.pad : sheet.foot }}><Animated.View style={fades}>{children}</Animated.View></Scroll>
      {foot ? <GestureDetector gesture={drag()}><Animated.View style={[styles.head, { paddingTop: 12, paddingBottom: sheet.foot }, fades]}>{foot}</Animated.View></GestureDetector> : null}
    </Animated.View>
  );
}
const styles = StyleSheet.create({ sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' }, head: { paddingHorizontal: sheet.side } });
