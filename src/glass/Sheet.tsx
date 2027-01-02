// The one sheet: it rises from below over a page and can be left from wherever a thumb lies. It follows a finger down at its head, at its foot and at her small
// light over it, and closes past 120 px or on a flick; a pull in its middle closes it as long as what it holds stands at its top. A swipe from the left edge,
// the way back that every iPhone has, closes it too. The small grip at its head says so, as on every sheet of an iPhone.
// It is solid, like the bar: an iPhone's frosted glass is Apple's, and behind it there is only page colour.
import { useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { page, sheet } from '../look/measures.ts';
import type { Edge } from './edge.ts';
import { useFoot, useGlass } from './here.ts';
import { thin } from './light/paint.ts';
import { Scroll } from './Scroll.tsx';
import { useLook } from './look.tsx';
import { appear, run } from './move.ts';

// head, foot: what stays while the middle scrolls; he can drag the sheet by them. from: how far below the screen's top it begins; bare: the page's own ground.
// stands: it takes the place of a sheet that is up already, so it does not rise, and only what it holds fades in. onPast: where a
// pull in its middle leads somewhere else first. under: another sheet, or a page she made, lies over it, so no finger is for it (one that comes beside that sheet takes that one down,
// Glass.tsx), and VoiceOver reads what lies over it: of two that both say "only I" the phone read the lower one. turn, follow: see Scroll
type Props = { children: ReactNode; head?: ReactNode; foot?: ReactNode; from?: number; bare?: boolean; stands?: boolean; under?: boolean; follow?: boolean; turn?: string | null; onPast?: (edge: Edge) => void; testID?: string };
export function Sheet({ children, head, foot, from = sheet.from, bare, stands, under, follow, turn, onPast, testID }: Props) {
  const l = useLook(), { size, over, lay, pull } = useGlass(), high = size.height - from, y = useSharedValue(stands ? 0 : high), open = over !== null, { enter, move } = l.t.motion, fades = stands ? appear(page.comesMs) : null;
  useEffect(() => { y.value = open ? withDelay(l.still ? 0 : sheet.late, run(0, enter, high, l.still)) : run(high, move, high, l.still); }, [open, high, enter, move, l.still, y]);
  const close = useCallback(() => lay(null), [lay]), pulled = (edge: Edge) => { if (edge === 'end') return; if (size.keys) Keyboard.dismiss(); else close(); };       // while he types, the first pull puts the keyboard away
  const drag = () => Gesture.Pan().activeOffsetY(8).onUpdate((e) => { y.value = Math.max(0, e.translationY); }).onEnd((e) => {
    if (e.translationY > sheet.letGo || e.velocityY > sheet.flick) scheduleOnRN(close); else y.value = run(0, move, high, l.still);
  });                                                                      // made anew for each part he can drag it by: one gesture serves one part only
  const swipe = Gesture.Pan().activeOffsetX(12).failOffsetY([-24, 24]).onEnd((e) => { if (e.translationX > page.pull || e.velocityX > sheet.flick) scheduleOnRN(close); });
  const slides = useAnimatedStyle(() => ({ transform: [{ translateY: y.value + pull.value }] }));
  const edge = l.d.edge[l.mode] ?? l.d.rim[l.mode], ground = bare ? l.c.page : l.ground, r = from ? l.shape.sheet : 0;                  // to the full height it has no edge
  const room = useFoot();                                                  // what stands at its foot stands over the bar while a talk goes on over it
  return (
    <Animated.View testID={testID} pointerEvents={under ? 'none' : 'auto'} accessibilityViewIsModal={!under} accessibilityElementsHidden={!!under} importantForAccessibility={under ? 'no-hide-descendants' : 'auto'} onAccessibilityEscape={close} style={[styles.sheet, { top: from, borderTopLeftRadius: r, borderTopRightRadius: r, backgroundColor: ground, borderTopWidth: from ? 1 : 0, borderTopColor: edge }, l.d.shadow[l.mode] ? ({ boxShadow: l.d.shadow[l.mode] } as ViewStyle) : null, slides]}>
      <GestureDetector gesture={drag()}><Animated.View style={[styles.head, { paddingTop: sheet.pad }, fades]}>{from ? <View pointerEvents="none" style={[styles.grip, { backgroundColor: thin(l.c.ink, 0.2) }]} /> : null}{head ?? <View style={{ height: 8 }} />}</Animated.View></GestureDetector>
      <Scroll ground={ground} follow={follow} turn={turn} onPast={onPast ?? pulled} inner={{ paddingHorizontal: sheet.side, paddingBottom: foot ? sheet.pad : room }}><Animated.View style={fades}>{children}</Animated.View></Scroll>
      {foot ? <GestureDetector gesture={drag()}><Animated.View style={[styles.head, { paddingTop: 12, paddingBottom: room, transitionProperty: 'paddingBottom', transitionDuration: page.comesMs }, fades]}>{foot}</Animated.View></GestureDetector> : null}
      <GestureDetector gesture={swipe}><View accessible={false} style={styles.edge} /></GestureDetector>
    </Animated.View>
  );
}
const styles = StyleSheet.create({ sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' }, head: { paddingHorizontal: sheet.side }, grip: { position: 'absolute', alignSelf: 'center', top: sheet.grip[2], width: sheet.grip[0], height: sheet.grip[1], borderRadius: sheet.grip[1] / 2 }, edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: sheet.side - 4 } });
